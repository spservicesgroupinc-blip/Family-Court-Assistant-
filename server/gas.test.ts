import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createGasMirrorStore,
  gasHandler,
  sanitizeSheetCell,
  validateAppsScriptUrl,
} from './gas';

test('validateAppsScriptUrl allows official deployed script.google.com URLs and rejects SSRF targets', () => {
  const ok = validateAppsScriptUrl('https://script.google.com/macros/s/AKfycbx1234567890_abc-DEF/exec');
  assert.equal(ok.hostname, 'script.google.com');

  const blocked = [
    'http://script.google.com/macros/s/abc/exec',
    'https://127.0.0.1/macros/s/abc/exec',
    'http://169.254.169.254/latest/meta-data/',
    'https://evil.example.com/macros/s/abc/exec',
    'https://script.google.com/arbitrary/path',
    'javascript:alert(1)',
  ];
  for (const url of blocked) {
    assert.throws(() => validateAppsScriptUrl(url), `Expected ${url} to be rejected`);
  }
});

test('sanitizeSheetCell neutralizes spreadsheet formula injection prefixes', () => {
  assert.equal(sanitizeSheetCell('=HYPERLINK("http://evil")'), "'=HYPERLINK(\"http://evil\")");
  assert.equal(sanitizeSheetCell('+1234'), "'+1234");
  assert.equal(sanitizeSheetCell('-SUM(A1:A5)'), "'-SUM(A1:A5)");
  assert.equal(sanitizeSheetCell('@cmd'), "'@cmd");
  assert.equal(sanitizeSheetCell('Normal Name'), 'Normal Name');
});

test('gasHandler full auth, case sync, document upload, isolation, and logout lifecycle', async () => {
  const mirror = await createGasMirrorStore(':memory:');
  const handle = gasHandler({ mirror });

  const post = (body: Record<string, unknown>, token?: string) =>
    handle(
      new Request('http://localhost:3000/api/gas', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(body),
      }),
    );

  try {
    // 1. Status check
    const statusRes = await handle(new Request('http://localhost:3000/api/gas', { method: 'GET' }));
    assert.equal(statusRes.status, 200);
    const statusJson = await statusRes.json();
    assert.equal(statusJson.mode, 'preview');

    // 2. Reject invalid email and short password
    const badReg = await post({ action: 'register', email: 'not-an-email', username: 'ab', password: '123' });
    assert.equal(badReg.status, 400);

    // 3. Register User A
    const regA = await post({
      action: 'register',
      email: 'alice@example.com',
      username: 'alice_in',
      displayName: 'Alice Morgan',
      password: 'StrongPassword123!',
    });
    assert.equal(regA.status, 200);
    const dataA = await regA.json();
    assert.equal(dataA.ok, true);
    assert.ok(dataA.token);
    assert.equal(dataA.user.email, 'alice@example.com');
    const tokenA = dataA.token as string;

    // 4. Reject duplicate email
    const dupRes = await post({
      action: 'register',
      email: 'ALICE@example.com',
      username: 'alice_two',
      password: 'StrongPassword123!',
    });
    assert.equal(dupRes.status, 400);

    // 5. Reject wrong password on login
    const badLogin = await post({ action: 'login', email: 'alice@example.com', password: 'WrongPassword!' });
    assert.equal(badLogin.status, 401);

    // 6. Save a case as User A
    const casePayload = {
      id: 'case-101',
      name: 'Marion County Plan',
      situation: 'divorcing',
      revision: 1,
      profile: {
        fullName: 'Alice Morgan',
        opponentName: 'Jordan Morgan',
        county: 'Marion',
        causeNumber: '49D01-2601-DC-001',
        children: 'E.M. (2019)',
        role: 'Petitioner',
      },
      notes: [],
      messages: [],
      files: [],
    };
    const saveRes = await post({ action: 'saveCase', workspace: casePayload }, tokenA);
    assert.equal(saveRes.status, 200);

    // 7. Upload document as User A
    const docRes = await post(
      {
        action: 'uploadDocument',
        caseId: 'case-101',
        document: {
          id: 'doc-1',
          name: 'Parenting_Schedule.txt',
          type: 'Proposal',
          content: 'Alternating weekends starting Friday at 5 PM.',
          dateAdded: Date.now(),
          mimeType: 'text/plain',
        },
      },
      tokenA,
    );
    assert.equal(docRes.status, 200);
    const docJson = await docRes.json();
    assert.ok(docJson.document.driveFileId);

    // 8. Register User B and verify User B cannot read or overwrite User A's case
    const regB = await post({
      action: 'register',
      email: 'bob@example.com',
      username: 'bob_in',
      password: 'AnotherPassword123!',
    });
    const tokenB = (await regB.json()).token as string;

    const casesB = await (await post({ action: 'getCases' }, tokenB)).json();
    assert.equal(casesB.cases.length, 0);
    assert.equal(casesB.documents.length, 0);

    const hijackRes = await post({ action: 'saveCase', workspace: casePayload }, tokenB);
    assert.equal(hijackRes.status, 400);

    // 9. User A reads back saved case and document
    const casesA = await (await post({ action: 'getCases' }, tokenA)).json();
    assert.equal(casesA.cases.length, 1);
    assert.equal(casesA.cases[0].name, 'Marion County Plan');
    assert.equal(casesA.documents.length, 1);

    // 10. Delete document as User A
    const delDoc = await post({ action: 'deleteDocument', docId: 'doc-1' }, tokenA);
    assert.equal(delDoc.status, 200);
    const afterDel = await (await post({ action: 'getCases' }, tokenA)).json();
    assert.equal(afterDel.documents.length, 0);

    // 11. Logout revokes session token
    await post({ action: 'logout' }, tokenA);
    const afterLogout = await post({ action: 'me' }, tokenA);
    assert.equal(afterLogout.status, 401);
  } finally {
    mirror.close();
  }
});
