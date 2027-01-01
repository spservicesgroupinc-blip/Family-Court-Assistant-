# Google Apps Script Auth & Storage Setup

This folder contains the `Code.gs` backend that powers user login, account linking via **Google Sheets**, and per-user document & case storage via **Google Drive**.

## What It Creates Automatically

1. **Google Sheet (`Grown Ups Divorce - Account Database`)** with five tabs:
   - `Users` — links `userId`, `email`, `username`, `displayName`, salted password hash, and `driveFolderId`.
   - `Sessions` — stores SHA-256 hashes of active session tokens with 7-day expiration.
   - `Cases` — indexes each user's cases and links to their JSON file in Google Drive.
   - `Documents` — indexes every uploaded document and links directly to its Google Drive file URL.
   - `AuditLog` — records account and storage activity.
2. **Google Drive Folder (`Grown Ups Divorce - User Data`)**:
   - Creates an isolated folder per user (`<username>_<userId>/`) containing:
     - `Cases/` — full case JSON backups (court caption profile, notes, chats, drafts).
     - `Documents/` — uploaded documents and extracted text companions.
     - `Profile.json` — latest account and legal caption snapshot.

## Deployment Steps

1. Go to [script.google.com](https://script.google.com) and click **New project** (or open **Extensions → Apps Script** inside a Google Sheet).
2. Replace the default code in `Code.gs` with the full contents of `apps-script/Code.gs` and save.
3. *(Recommended)* Open **Project Settings → Script Properties** and add:
   - `APP_SECRET`: a strong random string (must match `APPS_SCRIPT_SECRET` in your app's environment variables).
   - *(Optional)* `SPREADSHEET_ID` and `ROOT_FOLDER_ID` if you want to bind to an existing Sheet or Drive folder instead of auto-creating them.
4. Select `setupDatabase` in the toolbar and click **Run** once to grant Google Sheets and Google Drive permissions.
5. Click **Deploy → New deployment → Web app**:
   - **Execute as**: `Me`
   - **Who has access**: `Anyone`
6. Copy the generated Web App URL (`https://script.google.com/macros/s/.../exec`) and set `APPS_SCRIPT_URL` (and `APPS_SCRIPT_SECRET`) in your server environment.
