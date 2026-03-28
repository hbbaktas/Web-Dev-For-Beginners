# Company Credential Vault

A client-side web application for securely storing and managing company login credentials, with Microsoft Work account (Azure AD / Microsoft Entra ID) authentication.

## Features

- **Microsoft SSO** -- Sign in with your company Microsoft Work account
- **Client-side encryption** -- All credentials are encrypted using AES-256-GCM before being stored in the browser
- **Add / Edit / Delete** credentials for any platform
- **Search and filter** stored credentials
- **Copy to clipboard** -- One-click copy for usernames and passwords
- **Password generator** -- Generate strong random passwords
- **Export / Import** -- Backup and restore your encrypted vault
- **Demo mode** -- Try the app without Azure AD setup

## Setup

### 1. Register an Azure AD Application

1. Go to the [Azure Portal](https://portal.azure.com) > **Microsoft Entra ID** > **App registrations**
2. Click **New registration**
3. Enter a name (e.g., "Company Credential Vault")
4. Under **Supported account types**, select **Accounts in this organizational directory only** (single tenant) or **Accounts in any organizational directory** (multi-tenant)
5. Under **Redirect URI**, select **Single-page application (SPA)** and enter the URL where you'll host the app (e.g., `http://localhost:5500/credential-vault/`)
6. Click **Register**
7. Copy the **Application (client) ID** from the overview page

### 2. Configure the App

Open `auth.js` and replace the placeholder client ID:

```javascript
const CLIENT_ID = 'YOUR_CLIENT_ID_HERE';  // Replace with your Application (client) ID
```

### 3. Serve the App

The app requires an HTTP server (for MSAL.js and the Clipboard API). Use any static server:

```bash
# Using Python
python -m http.server 5500

# Using Node.js (npx)
npx serve -p 5500

# Using VS Code Live Server extension
# Right-click index.html > "Open with Live Server"
```

Then open `http://localhost:5500/credential-vault/` in your browser.

## How It Works

### Authentication
The app uses [MSAL.js](https://github.com/AzureAD/microsoft-authentication-library-for-js) to authenticate users via Microsoft Entra ID. Only authenticated users can access the vault.

### Encryption
- A unique encryption key is derived from the user's Azure AD Object ID using **PBKDF2** (100,000 iterations, SHA-256)
- A random salt is generated on first use and stored in localStorage
- Each credential is individually encrypted with **AES-256-GCM** using a unique IV
- Encrypted data is stored in localStorage

### Storage
- All data is stored in the browser's localStorage
- Each credential entry is encrypted separately, so a single corrupt entry won't destroy the entire vault
- Use the Export feature to create backups

## Security Notes

- This app is designed for convenience, not as a replacement for enterprise-grade secret management solutions
- Credentials are encrypted client-side; the encryption key never leaves the browser
- localStorage is accessible to any JavaScript running on the same origin -- ensure you trust the hosting environment
- If browser data is cleared, the encryption salt is lost and stored credentials cannot be recovered. **Use the Export feature regularly**
- The app requires HTTPS in production for both MSAL.js and the Clipboard API

## File Structure

```
credential-vault/
  index.html    -- Single HTML file with templates
  styles.css    -- Styles (Microsoft Fluent-inspired)
  app.js        -- Router, state management, UI
  auth.js       -- MSAL.js authentication
  crypto.js     -- Web Crypto API encryption
  store.js      -- localStorage CRUD operations
  README.md     -- This file
```
