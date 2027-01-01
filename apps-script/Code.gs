/**
 * Grown Ups Divorce — Google Apps Script Auth & User Storage Backend (Code.gs)
 *
 * Uses Google Sheets to link user accounts, sessions, cases, and document indexes,
 * and Google Drive to store each user's isolated folder containing all submitted
 * case data (JSON), profile snapshots, and uploaded documents.
 *
 * SETUP:
 * 1. Open https://script.google.com and create a new Apps Script project (or open
 *    Extensions > Apps Script from an existing Google Sheet).
 * 2. Paste this entire file into Code.gs and save.
 * 3. Optional: In Project Settings > Script Properties, set:
 *      - SPREADSHEET_ID  (if standalone; otherwise auto-created on first run)
 *      - ROOT_FOLDER_ID  (optional existing Drive folder ID; otherwise auto-created)
 *      - APP_SECRET      (shared secret matching APPS_SCRIPT_SECRET on your web server)
 * 4. Run `setupDatabase()` once from the Apps Script editor to authorize Sheets & Drive
 *    and create the required tabs and Drive root folder.
 * 5. Click Deploy > New deployment > Web app:
 *      - Execute as: Me
 *      - Who has access: Anyone
 * 6. Copy the Web App URL (https://script.google.com/macros/s/.../exec) and set
 *    APPS_SCRIPT_URL (and APPS_SCRIPT_SECRET if used) in your web app environment.
 */

var CONFIG = {
  ROOT_FOLDER_NAME: 'Grown Ups Divorce - User Data',
  SPREADSHEET_NAME: 'Grown Ups Divorce - Account Database',
  SESSION_TTL_MS: 7 * 24 * 60 * 60 * 1000, // 7 days
  HASH_ITERATIONS: 5000,
  MAX_DOCUMENT_BYTES: 10 * 1024 * 1024, // 10 MB per upload
  MAX_CASES_PER_USER: 50,
  SHEETS: {
    USERS: 'Users',
    SESSIONS: 'Sessions',
    CASES: 'Cases',
    DOCUMENTS: 'Documents',
    AUDIT: 'AuditLog',
  },
};

var HEADERS = {
  Users: [
    'userId',
    'email',
    'username',
    'displayName',
    'passwordHash',
    'salt',
    'driveFolderId',
    'createdAt',
    'lastLoginAt',
    'status',
  ],
  Sessions: ['tokenHash', 'userId', 'email', 'expiresAt', 'createdAt'],
  Cases: [
    'caseId',
    'userId',
    'name',
    'situation',
    'revision',
    'driveJsonFileId',
    'updatedAt',
    'profileSummary',
  ],
  Documents: [
    'docId',
    'userId',
    'caseId',
    'name',
    'docType',
    'driveFileId',
    'driveUrl',
    'mimeType',
    'sizeBytes',
    'wordCount',
    'dateAdded',
    'warning',
    'origin',
  ],
  AuditLog: ['timestamp', 'userId', 'action', 'details'],
};

// ============================================================================
// HTTP ENTRY POINTS
// ============================================================================

/**
 * Lightweight health check for the Apps Script Web App.
 */
function doGet() {
  try {
    var props = PropertiesService.getScriptProperties();
    var hasSheet = Boolean(getSpreadsheetIdOrNull(props));
    var hasFolder = Boolean(props.getProperty('ROOT_FOLDER_ID'));
    return jsonResponse({
      ok: true,
      service: 'Grown Ups Divorce Apps Script Backend',
      initialized: hasSheet && hasFolder,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: formatError(err) });
  }
}

/**
 * Main JSON RPC handler. All authentication and user data operations route here.
 * Expected JSON body: { action: string, token?: string, secret?: string, ...payload }
 */
function doPost(e) {
  try {
    var raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    var body = JSON.parse(raw);
    if (!body || typeof body !== 'object') {
      return jsonResponse({ ok: false, error: 'Invalid JSON request payload.' });
    }

    // Verify optional server-to-script shared secret
    var expectedSecret = (PropertiesService.getScriptProperties().getProperty('APP_SECRET') || '').trim();
    if (expectedSecret) {
      var providedSecret = typeof body.secret === 'string' ? body.secret.trim() : '';
      if (!constantTimeEqual(expectedSecret, providedSecret)) {
        return jsonResponse({ ok: false, error: 'Unauthorized backend request.' });
      }
    }

    var action = String(body.action || '').trim();
    switch (action) {
      case 'ping':
        return jsonResponse(handlePing());
      case 'register':
        return jsonResponse(withLock(function () { return handleRegister(body); }));
      case 'login':
        return jsonResponse(withLock(function () { return handleLogin(body); }));
      case 'logout':
        return jsonResponse(withLock(function () { return handleLogout(body); }));
      case 'me':
        return jsonResponse(handleMe(body));
      case 'getCases':
        return jsonResponse(handleGetCases(body));
      case 'saveCase':
        return jsonResponse(withLock(function () { return handleSaveCase(body); }));
      case 'deleteCase':
        return jsonResponse(withLock(function () { return handleDeleteCase(body); }));
      case 'uploadDocument':
        return jsonResponse(withLock(function () { return handleUploadDocument(body); }));
      case 'deleteDocument':
        return jsonResponse(withLock(function () { return handleDeleteDocument(body); }));
      case 'saveProfile':
        return jsonResponse(withLock(function () { return handleSaveProfile(body); }));
      default:
        return jsonResponse({ ok: false, error: 'Unsupported action: ' + action });
    }
  } catch (err) {
    return jsonResponse({ ok: false, error: formatError(err) });
  }
}

// ============================================================================
// DATABASE & DRIVE BOOTSTRAP
// ============================================================================

/**
 * Run this once in the Apps Script editor to authorize Sheets & Drive
 * and initialize all tabs and the root storage folder.
 */
function setupDatabase() {
  var ss = getOrCreateSpreadsheet();
  var root = getOrCreateRootFolder();
  ensureAllSheets(ss);
  Logger.log('Spreadsheet ready: %s (%s)', ss.getName(), ss.getId());
  Logger.log('Drive root folder ready: %s (%s)', root.getName(), root.getId());
  return {
    spreadsheetId: ss.getId(),
    spreadsheetUrl: ss.getUrl(),
    rootFolderId: root.getId(),
    rootFolderUrl: root.getUrl(),
  };
}

function handlePing() {
  var ss = getOrCreateSpreadsheet();
  var root = getOrCreateRootFolder();
  ensureAllSheets(ss);
  return {
    ok: true,
    mode: 'google-apps-script',
    spreadsheetName: ss.getName(),
    rootFolderName: root.getName(),
  };
}

function getSpreadsheetIdOrNull(props) {
  var propId = (props.getProperty('SPREADSHEET_ID') || '').trim();
  if (propId) return propId;
  try {
    var active = SpreadsheetApp.getActiveSpreadsheet();
    if (active) return active.getId();
  } catch (_) {
    // Standalone script has no active spreadsheet
  }
  return null;
}

function getOrCreateSpreadsheet() {
  var props = PropertiesService.getScriptProperties();
  var existingId = getSpreadsheetIdOrNull(props);
  if (existingId) {
    var ss = SpreadsheetApp.openById(existingId);
    if (!props.getProperty('SPREADSHEET_ID')) {
      props.setProperty('SPREADSHEET_ID', ss.getId());
    }
    return ss;
  }
  var created = SpreadsheetApp.create(CONFIG.SPREADSHEET_NAME);
  props.setProperty('SPREADSHEET_ID', created.getId());
  return created;
}

function getOrCreateRootFolder() {
  var props = PropertiesService.getScriptProperties();
  var folderId = (props.getProperty('ROOT_FOLDER_ID') || '').trim();
  if (folderId) {
    try {
      return DriveApp.getFolderById(folderId);
    } catch (_) {
      // Fall through to locate or recreate
    }
  }
  var existing = DriveApp.getFoldersByName(CONFIG.ROOT_FOLDER_NAME);
  var folder = existing.hasNext() ? existing.next() : DriveApp.createFolder(CONFIG.ROOT_FOLDER_NAME);
  props.setProperty('ROOT_FOLDER_ID', folder.getId());
  return folder;
}

function ensureAllSheets(ss) {
  Object.keys(HEADERS).forEach(function (name) {
    getOrCreateSheet(ss, name, HEADERS[name]);
  });
}

function getOrCreateSheet(ss, name, headerRow) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.appendRow(headerRow);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, headerRow.length).setFontWeight('bold');
  } else if (sheet.getLastRow() === 0) {
    sheet.appendRow(headerRow);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function getOrCreateSubfolder(parent, name) {
  var iter = parent.getFoldersByName(name);
  return iter.hasNext() ? iter.next() : parent.createFolder(name);
}

function ensureUserDriveFolders(user) {
  var root = getOrCreateRootFolder();
  var userFolder;
  if (user.driveFolderId) {
    try {
      userFolder = DriveApp.getFolderById(user.driveFolderId);
    } catch (_) {
      userFolder = null;
    }
  }
  if (!userFolder) {
    var folderLabel = sanitizeFileName(user.username || user.email) + '_' + String(user.userId).slice(0, 8);
    userFolder = getOrCreateSubfolder(root, folderLabel);
  }
  var casesFolder = getOrCreateSubfolder(userFolder, 'Cases');
  var docsFolder = getOrCreateSubfolder(userFolder, 'Documents');
  return {
    userFolder: userFolder,
    casesFolder: casesFolder,
    docsFolder: docsFolder,
  };
}

// ============================================================================
// AUTHENTICATION HANDLERS
// ============================================================================

function handleRegister(body) {
  var email = normalizeEmail(body.email);
  var username = normalizeUsername(body.username || (email ? email.split('@')[0] : ''));
  var displayName = String(body.displayName || username).trim().slice(0, 80);
  var password = String(body.password || '');

  validateEmail(email);
  validateUsername(username);
  validatePassword(password);

  var ss = getOrCreateSpreadsheet();
  ensureAllSheets(ss);
  var usersSheet = ss.getSheetByName(CONFIG.SHEETS.USERS);
  var rows = readSheetObjects(usersSheet, HEADERS.Users);

  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].email).toLowerCase() === email) {
      return { ok: false, error: 'An account with this email already exists. Try signing in instead.' };
    }
    if (String(rows[i].username).toLowerCase() === username) {
      return { ok: false, error: 'That username is already taken. Please choose another.' };
    }
  }

  var userId = Utilities.getUuid();
  var salt = generateSalt();
  var passwordHash = hashPassword(password, salt);
  var now = new Date().toISOString();

  var folders = ensureUserDriveFolders({ userId: userId, username: username, email: email });
  var driveFolderId = folders.userFolder.getId();

  usersSheet.appendRow([
    sanitizeCell(userId),
    sanitizeCell(email),
    sanitizeCell(username),
    sanitizeCell(displayName),
    sanitizeCell(passwordHash),
    sanitizeCell(salt),
    sanitizeCell(driveFolderId),
    now,
    now,
    'active',
  ]);

  // Write initial Profile.json in user's Drive folder
  writeJsonFile(folders.userFolder, 'Profile.json', {
    userId: userId,
    email: email,
    username: username,
    displayName: displayName,
    createdAt: now,
  });

  var session = createSession(ss, userId, email);
  appendAudit(ss, userId, 'register', 'Created account and Drive folder');

  // Optionally save an initial local case passed during signup
  if (body.initialCase && typeof body.initialCase === 'object') {
    saveCaseForUser(ss, {
      userId: userId,
      email: email,
      username: username,
      displayName: displayName,
      driveFolderId: driveFolderId,
    }, body.initialCase);
  }

  var userSummary = buildUserSummary(
    {
      userId: userId,
      email: email,
      username: username,
      displayName: displayName,
      driveFolderId: driveFolderId,
      createdAt: now,
      lastLoginAt: now,
    },
    folders.userFolder.getUrl()
  );

  return {
    ok: true,
    mode: 'google-apps-script',
    token: session.token,
    expiresAt: session.expiresAt,
    user: userSummary,
    cases: loadCasesForUser(ss, userSummary),
    documents: loadDocumentsForUser(ss, userId),
  };
}

function handleLogin(body) {
  var identifier = String(body.email || body.identifier || body.username || '').trim().toLowerCase();
  var password = String(body.password || '');

  if (!identifier || !password) {
    return { ok: false, error: 'Enter both your email (or username) and password.' };
  }

  var ss = getOrCreateSpreadsheet();
  ensureAllSheets(ss);
  var usersSheet = ss.getSheetByName(CONFIG.SHEETS.USERS);
  var rows = readSheetObjects(usersSheet, HEADERS.Users);

  var match = null;
  var matchRowIndex = -1;
  for (var i = 0; i < rows.length; i++) {
    var rowEmail = String(rows[i].email || '').toLowerCase();
    var rowUsername = String(rows[i].username || '').toLowerCase();
    if (rowEmail === identifier || rowUsername === identifier) {
      match = rows[i];
      matchRowIndex = i + 2; // 1-indexed header + row offset
      break;
    }
  }

  if (!match || String(match.status) === 'disabled') {
    return { ok: false, error: 'Invalid email/username or password.' };
  }

  var computed = hashPassword(password, String(match.salt || ''));
  if (!constantTimeEqual(computed, String(match.passwordHash || ''))) {
    return { ok: false, error: 'Invalid email/username or password.' };
  }

  var now = new Date().toISOString();
  usersSheet.getRange(matchRowIndex, 9).setValue(now); // lastLoginAt

  var folders = ensureUserDriveFolders(match);
  if (folders.userFolder.getId() !== match.driveFolderId) {
    match.driveFolderId = folders.userFolder.getId();
    usersSheet.getRange(matchRowIndex, 7).setValue(sanitizeCell(match.driveFolderId));
  }

  var session = createSession(ss, match.userId, match.email);
  appendAudit(ss, match.userId, 'login', 'Signed in');

  var userSummary = buildUserSummary(match, folders.userFolder.getUrl());
  userSummary.lastLoginAt = now;

  return {
    ok: true,
    mode: 'google-apps-script',
    token: session.token,
    expiresAt: session.expiresAt,
    user: userSummary,
    cases: loadCasesForUser(ss, userSummary),
    documents: loadDocumentsForUser(ss, match.userId),
  };
}

function handleLogout(body) {
  var token = String(body.token || '').trim();
  if (!token) return { ok: true };

  var ss = getOrCreateSpreadsheet();
  ensureAllSheets(ss);
  var sessionsSheet = ss.getSheetByName(CONFIG.SHEETS.SESSIONS);
  var targetHash = sha256Hex(token);
  var rows = readSheetObjects(sessionsSheet, HEADERS.Sessions);

  for (var i = rows.length - 1; i >= 0; i--) {
    if (constantTimeEqual(String(rows[i].tokenHash || ''), targetHash)) {
      var userId = rows[i].userId;
      sessionsSheet.deleteRow(i + 2);
      appendAudit(ss, userId, 'logout', 'Signed out');
      break;
    }
  }
  return { ok: true };
}

function handleMe(body) {
  var ss = getOrCreateSpreadsheet();
  ensureAllSheets(ss);
  var auth = requireSession(ss, body.token);
  var folders = ensureUserDriveFolders(auth.user);
  var userSummary = buildUserSummary(auth.user, folders.userFolder.getUrl());

  return {
    ok: true,
    mode: 'google-apps-script',
    user: userSummary,
    cases: loadCasesForUser(ss, userSummary),
    documents: loadDocumentsForUser(ss, auth.user.userId),
  };
}

// ============================================================================
// CASE & DOCUMENT STORAGE HANDLERS (GOOGLE SHEETS INDEX + DRIVE FILES)
// ============================================================================

function handleGetCases(body) {
  var ss = getOrCreateSpreadsheet();
  ensureAllSheets(ss);
  var auth = requireSession(ss, body.token);
  return {
    ok: true,
    mode: 'google-apps-script',
    cases: loadCasesForUser(ss, auth.user),
    documents: loadDocumentsForUser(ss, auth.user.userId),
  };
}

function handleSaveCase(body) {
  var ss = getOrCreateSpreadsheet();
  ensureAllSheets(ss);
  var auth = requireSession(ss, body.token);
  var workspace = body.workspace || body.caseData;
  if (!workspace || typeof workspace !== 'object' || !workspace.id) {
    return { ok: false, error: 'Missing case workspace payload.' };
  }

  var saved = saveCaseForUser(ss, auth.user, workspace);
  appendAudit(ss, auth.user.userId, 'saveCase', 'Saved case ' + String(workspace.name || workspace.id));

  return {
    ok: true,
    mode: 'google-apps-script',
    caseRecord: saved,
  };
}

function saveCaseForUser(ss, user, workspace) {
  var casesSheet = ss.getSheetByName(CONFIG.SHEETS.CASES);
  var rows = readSheetObjects(casesSheet, HEADERS.Cases);
  var caseId = String(workspace.id).trim();
  var now = new Date().toISOString();

  var existingIndex = -1;
  var existingRow = null;
  var userCaseCount = 0;

  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].userId) === String(user.userId)) {
      userCaseCount++;
      if (String(rows[i].caseId) === caseId) {
        existingIndex = i + 2;
        existingRow = rows[i];
      }
    } else if (String(rows[i].caseId) === caseId) {
      throw new Error('Case ID belongs to another account.');
    }
  }

  if (existingIndex === -1 && userCaseCount >= CONFIG.MAX_CASES_PER_USER) {
    throw new Error('Case limit reached for this account.');
  }

  var folders = ensureUserDriveFolders(user);
  var fileName = 'case_' + sanitizeFileName(caseId) + '.json';
  var payload = {
    id: caseId,
    name: String(workspace.name || 'My case').slice(0, 120),
    situation: workspace.situation || '',
    revision: Number(workspace.revision || 0),
    profile: workspace.profile || {},
    notes: Array.isArray(workspace.notes) ? workspace.notes : [],
    messages: Array.isArray(workspace.messages) ? workspace.messages : [],
    files: Array.isArray(workspace.files) ? workspace.files : [],
    updatedAt: now,
  };

  var driveFile = writeJsonFile(
    folders.casesFolder,
    fileName,
    payload,
    existingRow ? String(existingRow.driveJsonFileId || '') : ''
  );

  var profileSummary = [
    payload.profile.fullName || '',
    payload.profile.county ? payload.profile.county + ' County' : '',
    payload.profile.causeNumber || '',
  ]
    .filter(Boolean)
    .join(' · ');

  var rowValues = [
    sanitizeCell(caseId),
    sanitizeCell(user.userId),
    sanitizeCell(payload.name),
    sanitizeCell(String(payload.situation || '')),
    payload.revision,
    sanitizeCell(driveFile.getId()),
    now,
    sanitizeCell(profileSummary),
  ];

  if (existingIndex > 0) {
    casesSheet.getRange(existingIndex, 1, 1, rowValues.length).setValues([rowValues]);
  } else {
    casesSheet.appendRow(rowValues);
  }

  // Keep Profile.json synced in user's Drive root folder
  if (payload.profile && (payload.profile.fullName || payload.profile.county || payload.profile.causeNumber)) {
    writeJsonFile(folders.userFolder, 'Profile.json', {
      userId: user.userId,
      email: user.email,
      username: user.username,
      displayName: user.displayName,
      caseProfile: payload.profile,
      updatedAt: now,
    });
  }

  return {
    caseId: caseId,
    name: payload.name,
    revision: payload.revision,
    driveJsonFileId: driveFile.getId(),
    driveUrl: driveFile.getUrl(),
    updatedAt: now,
  };
}

function handleDeleteCase(body) {
  var ss = getOrCreateSpreadsheet();
  ensureAllSheets(ss);
  var auth = requireSession(ss, body.token);
  var caseId = String(body.caseId || '').trim();
  if (!caseId) return { ok: false, error: 'Missing caseId.' };

  var casesSheet = ss.getSheetByName(CONFIG.SHEETS.CASES);
  var rows = readSheetObjects(casesSheet, HEADERS.Cases);
  for (var i = rows.length - 1; i >= 0; i--) {
    if (String(rows[i].caseId) === caseId && String(rows[i].userId) === String(auth.user.userId)) {
      trashDriveFileQuietly(String(rows[i].driveJsonFileId || ''));
      casesSheet.deleteRow(i + 2);
      appendAudit(ss, auth.user.userId, 'deleteCase', 'Deleted case ' + caseId);
      return { ok: true };
    }
  }
  return { ok: false, error: 'Case not found.' };
}

function handleUploadDocument(body) {
  var ss = getOrCreateSpreadsheet();
  ensureAllSheets(ss);
  var auth = requireSession(ss, body.token);

  var doc = body.document;
  if (!doc || typeof doc !== 'object' || !doc.id || !doc.name) {
    return { ok: false, error: 'Missing document metadata.' };
  }

  var caseId = String(body.caseId || doc.caseId || '').trim();
  var docId = String(doc.id).trim();
  var safeName = sanitizeFileName(String(doc.name).slice(0, 140));
  var docType = String(doc.type || 'Evidence').slice(0, 60);
  var extractedText = String(doc.content || '');
  var mimeType = String(doc.mimeType || 'text/plain').slice(0, 120);
  var base64Data = typeof body.base64Data === 'string' ? body.base64Data : '';

  var folders = ensureUserDriveFolders(auth.user);
  var createdFile;
  var sizeBytes = extractedText.length;

  if (base64Data) {
    var decoded = Utilities.base64Decode(base64Data);
    if (decoded.length > CONFIG.MAX_DOCUMENT_BYTES) {
      return { ok: false, error: 'Document exceeds 10 MB Google Drive upload limit.' };
    }
    sizeBytes = decoded.length;
    var blob = Utilities.newBlob(decoded, mimeType, safeName);
    createdFile = folders.docsFolder.createFile(blob);

    // Also save extracted text companion file for instant search/reference in Drive
    if (extractedText.trim()) {
      folders.docsFolder.createFile(safeName + '.extracted.txt', extractedText, MimeType.PLAIN_TEXT);
    }
  } else {
    var txtName = safeName.endsWith('.txt') || safeName.endsWith('.md') ? safeName : safeName + '.txt';
    createdFile = folders.docsFolder.createFile(txtName, extractedText, MimeType.PLAIN_TEXT);
  }

  var docsSheet = ss.getSheetByName(CONFIG.SHEETS.DOCUMENTS);
  var existingRows = readSheetObjects(docsSheet, HEADERS.Documents);
  var existingRowIndex = -1;
  for (var i = 0; i < existingRows.length; i++) {
    if (String(existingRows[i].docId) === docId && String(existingRows[i].userId) === String(auth.user.userId)) {
      existingRowIndex = i + 2;
      trashDriveFileQuietly(String(existingRows[i].driveFileId || ''));
      break;
    }
  }

  var wordCount = extractedText.trim() ? extractedText.trim().split(/\s+/).length : 0;
  var dateAdded = Number(doc.dateAdded || Date.now());
  var rowValues = [
    sanitizeCell(docId),
    sanitizeCell(auth.user.userId),
    sanitizeCell(caseId),
    sanitizeCell(String(doc.name).slice(0, 140)),
    sanitizeCell(docType),
    sanitizeCell(createdFile.getId()),
    sanitizeCell(createdFile.getUrl()),
    sanitizeCell(mimeType),
    sizeBytes,
    wordCount,
    dateAdded,
    sanitizeCell(String(doc.warning || '')),
    sanitizeCell(String(doc.origin || 'upload')),
  ];

  if (existingRowIndex > 0) {
    docsSheet.getRange(existingRowIndex, 1, 1, rowValues.length).setValues([rowValues]);
  } else {
    docsSheet.appendRow(rowValues);
  }

  appendAudit(ss, auth.user.userId, 'uploadDocument', 'Stored ' + safeName + ' in Drive');

  return {
    ok: true,
    mode: 'google-apps-script',
    document: {
      docId: docId,
      caseId: caseId,
      name: String(doc.name).slice(0, 140),
      docType: docType,
      driveFileId: createdFile.getId(),
      driveUrl: createdFile.getUrl(),
      mimeType: mimeType,
      sizeBytes: sizeBytes,
      wordCount: wordCount,
      dateAdded: dateAdded,
    },
  };
}

function handleDeleteDocument(body) {
  var ss = getOrCreateSpreadsheet();
  ensureAllSheets(ss);
  var auth = requireSession(ss, body.token);
  var docId = String(body.docId || '').trim();
  if (!docId) return { ok: false, error: 'Missing docId.' };

  var docsSheet = ss.getSheetByName(CONFIG.SHEETS.DOCUMENTS);
  var rows = readSheetObjects(docsSheet, HEADERS.Documents);

  for (var i = rows.length - 1; i >= 0; i--) {
    if (String(rows[i].docId) === docId && String(rows[i].userId) === String(auth.user.userId)) {
      trashDriveFileQuietly(String(rows[i].driveFileId || ''));
      docsSheet.deleteRow(i + 2);
      appendAudit(ss, auth.user.userId, 'deleteDocument', 'Removed document ' + docId);
      return { ok: true };
    }
  }
  return { ok: true };
}

function handleSaveProfile(body) {
  var ss = getOrCreateSpreadsheet();
  ensureAllSheets(ss);
  var auth = requireSession(ss, body.token);
  var displayName = String(body.displayName || auth.user.displayName || '').trim().slice(0, 80);

  var usersSheet = ss.getSheetByName(CONFIG.SHEETS.USERS);
  var rows = readSheetObjects(usersSheet, HEADERS.Users);
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].userId) === String(auth.user.userId)) {
      usersSheet.getRange(i + 2, 4).setValue(sanitizeCell(displayName));
      break;
    }
  }

  var folders = ensureUserDriveFolders(auth.user);
  writeJsonFile(folders.userFolder, 'Profile.json', {
    userId: auth.user.userId,
    email: auth.user.email,
    username: auth.user.username,
    displayName: displayName,
    caseProfile: body.profile || {},
    updatedAt: new Date().toISOString(),
  });

  appendAudit(ss, auth.user.userId, 'saveProfile', 'Updated account profile');
  return { ok: true, displayName: displayName };
}

// ============================================================================
// READ HELPERS
// ============================================================================

function loadCasesForUser(ss, user) {
  var casesSheet = ss.getSheetByName(CONFIG.SHEETS.CASES);
  var rows = readSheetObjects(casesSheet, HEADERS.Cases);
  var results = [];

  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].userId) !== String(user.userId)) continue;
    var fileId = String(rows[i].driveJsonFileId || '').trim();
    if (!fileId) continue;
    try {
      var file = DriveApp.getFileById(fileId);
      var parsed = JSON.parse(file.getBlob().getDataAsString('UTF-8'));
      results.push(parsed);
    } catch (_) {
      // Skip if file was manually deleted in Drive
    }
  }
  return results;
}

function loadDocumentsForUser(ss, userId) {
  var docsSheet = ss.getSheetByName(CONFIG.SHEETS.DOCUMENTS);
  var rows = readSheetObjects(docsSheet, HEADERS.Documents);
  var docs = [];
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].userId) !== String(userId)) continue;
    docs.push({
      docId: String(rows[i].docId),
      caseId: String(rows[i].caseId || ''),
      name: String(rows[i].name || ''),
      docType: String(rows[i].docType || 'Evidence'),
      driveFileId: String(rows[i].driveFileId || ''),
      driveUrl: String(rows[i].driveUrl || ''),
      mimeType: String(rows[i].mimeType || 'text/plain'),
      sizeBytes: Number(rows[i].sizeBytes || 0),
      wordCount: Number(rows[i].wordCount || 0),
      dateAdded: Number(rows[i].dateAdded || 0),
      origin: String(rows[i].origin || 'upload'),
    });
  }
  return docs;
}

// ============================================================================
// SESSION & CRYPTO UTILITIES
// ============================================================================

function createSession(ss, userId, email) {
  var sessionsSheet = ss.getSheetByName(CONFIG.SHEETS.SESSIONS);
  var token = generateToken();
  var tokenHash = sha256Hex(token);
  var now = Date.now();
  var expiresAt = new Date(now + CONFIG.SESSION_TTL_MS).toISOString();

  sessionsSheet.appendRow([
    sanitizeCell(tokenHash),
    sanitizeCell(userId),
    sanitizeCell(email),
    expiresAt,
    new Date(now).toISOString(),
  ]);

  return { token: token, expiresAt: expiresAt };
}

function requireSession(ss, rawToken) {
  var token = String(rawToken || '').trim();
  if (!token) throw new Error('Sign in required.');

  var sessionsSheet = ss.getSheetByName(CONFIG.SHEETS.SESSIONS);
  var targetHash = sha256Hex(token);
  var sessions = readSheetObjects(sessionsSheet, HEADERS.Sessions);
  var now = Date.now();

  var activeSession = null;
  for (var i = sessions.length - 1; i >= 0; i--) {
    if (constantTimeEqual(String(sessions[i].tokenHash || ''), targetHash)) {
      var exp = Date.parse(String(sessions[i].expiresAt || ''));
      if (!exp || exp < now) {
        throw new Error('Session expired. Please sign in again.');
      }
      activeSession = sessions[i];
      break;
    }
  }

  if (!activeSession) {
    throw new Error('Invalid or expired session. Please sign in again.');
  }

  var usersSheet = ss.getSheetByName(CONFIG.SHEETS.USERS);
  var users = readSheetObjects(usersSheet, HEADERS.Users);
  for (var j = 0; j < users.length; j++) {
    if (String(users[j].userId) === String(activeSession.userId) && String(users[j].status) !== 'disabled') {
      return { session: activeSession, user: users[j] };
    }
  }
  throw new Error('Account not found.');
}

function generateSalt() {
  return sha256Hex(Utilities.getUuid() + ':' + Utilities.getUuid() + ':' + Date.now() + ':' + Math.random());
}

function generateToken() {
  return sha256Hex(
    Utilities.getUuid() +
      ':' +
      Utilities.getUuid() +
      ':' +
      Utilities.getUuid() +
      ':' +
      Date.now() +
      ':' +
      Math.random()
  );
}

function hashPassword(password, salt) {
  var digest = salt + ':' + password;
  for (var i = 0; i < CONFIG.HASH_ITERATIONS; i++) {
    digest = sha256Hex(digest + ':' + salt);
  }
  return digest;
}

function sha256Hex(input) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(input), Utilities.Charset.UTF_8);
  var hex = '';
  for (var i = 0; i < bytes.length; i++) {
    var b = (bytes[i] + 256) % 256;
    hex += (b < 16 ? '0' : '') + b.toString(16);
  }
  return hex;
}

function constantTimeEqual(a, b) {
  var strA = String(a || '');
  var strB = String(b || '');
  var diff = strA.length ^ strB.length;
  var len = Math.max(strA.length, strB.length);
  for (var i = 0; i < len; i++) {
    diff |= (strA.charCodeAt(i) || 0) ^ (strB.charCodeAt(i) || 0);
  }
  return diff === 0;
}

// ============================================================================
// SHEET, DRIVE & SANITIZATION HELPERS
// ============================================================================

function writeJsonFile(folder, fileName, data, existingFileId) {
  var content = JSON.stringify(data, null, 2);
  if (existingFileId) {
    try {
      var existing = DriveApp.getFileById(existingFileId);
      existing.setContent(content);
      return existing;
    } catch (_) {
      // Recreate if missing
    }
  }
  var iter = folder.getFilesByName(fileName);
  if (iter.hasNext()) {
    var file = iter.next();
    file.setContent(content);
    return file;
  }
  return folder.createFile(fileName, content, MimeType.PLAIN_TEXT);
}

function trashDriveFileQuietly(fileId) {
  if (!fileId) return;
  try {
    DriveApp.getFileById(fileId).setTrashed(true);
  } catch (_) {
    // Already trashed or removed
  }
}

function readSheetObjects(sheet, headers) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  var values = sheet.getRange(2, 1, lastRow - 1, headers.length).getValues();
  return values.map(function (row) {
    var obj = {};
    for (var i = 0; i < headers.length; i++) {
      var val = row[i];
      if (typeof val === 'string' && val.charAt(0) === "'") {
        val = val.slice(1);
      }
      obj[headers[i]] = val;
    }
    return obj;
  });
}

function appendAudit(ss, userId, action, details) {
  try {
    var sheet = ss.getSheetByName(CONFIG.SHEETS.AUDIT);
    if (!sheet) return;
    sheet.appendRow([new Date().toISOString(), sanitizeCell(userId), sanitizeCell(action), sanitizeCell(details)]);
  } catch (_) {
    // Never fail user operation on audit log error
  }
}

function buildUserSummary(user, driveFolderUrl) {
  return {
    userId: String(user.userId),
    email: String(user.email),
    username: String(user.username),
    displayName: String(user.displayName || user.username),
    driveFolderId: String(user.driveFolderId || ''),
    driveFolderUrl: driveFolderUrl || '',
    createdAt: String(user.createdAt || ''),
    lastLoginAt: String(user.lastLoginAt || ''),
  };
}

/**
 * Prevents Google Sheets / CSV formula injection by prefixing risky leading characters.
 */
function sanitizeCell(value) {
  var str = String(value == null ? '' : value);
  if (/^[=+\-@\t\r]/.test(str)) {
    return "'" + str;
  }
  return str;
}

function sanitizeFileName(name) {
  return String(name || 'file')
    .replace(/[^A-Za-z0-9._\- ]+/g, '_')
    .replace(/\s+/g, '_')
    .slice(0, 100);
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function normalizeUsername(username) {
  return String(username || '').trim().toLowerCase().replace(/[^a-z0-9_\-]/g, '');
}

function validateEmail(email) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 160) {
    throw new Error('Enter a valid email address.');
  }
}

function validateUsername(username) {
  if (!/^[a-z0-9_\-]{3,32}$/.test(username)) {
    throw new Error('Username must be 3–32 letters, numbers, underscores, or hyphens.');
  }
}

function validatePassword(password) {
  if (password.length < 8 || password.length > 128) {
    throw new Error('Password must be between 8 and 128 characters.');
  }
}

function withLock(fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    return { ok: false, error: 'Storage is busy with another request. Please try again in a moment.' };
  }
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

function jsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(ContentService.MimeType.JSON);
}

function formatError(err) {
  if (err && err.message) return String(err.message);
  return 'Unexpected Google Apps Script error.';
}
