// auth.js -- Microsoft Entra ID (Azure AD) authentication via MSAL.js

const Auth = (function () {
  // Replace with your Azure AD App Registration client ID
  const CLIENT_ID = 'YOUR_CLIENT_ID_HERE';

  const msalConfig = {
    auth: {
      clientId: CLIENT_ID,
      authority: 'https://login.microsoftonline.com/common',
      redirectUri: window.location.origin + window.location.pathname,
    },
    cache: {
      cacheLocation: 'sessionStorage',
      storeAuthStateInCookie: false,
    },
  };

  const loginRequest = {
    scopes: ['User.Read'],
  };

  let msalInstance = null;

  async function initAuth() {
    msalInstance = new msal.PublicClientApplication(msalConfig);
    await msalInstance.initialize();

    // Handle redirect response
    const response = await msalInstance.handleRedirectPromise();
    if (response) {
      msalInstance.setActiveAccount(response.account);
      return response.account;
    }

    // Check for existing session
    const accounts = msalInstance.getAllAccounts();
    if (accounts.length > 0) {
      msalInstance.setActiveAccount(accounts[0]);
      return accounts[0];
    }

    return null;
  }

  async function signIn() {
    try {
      const response = await msalInstance.loginPopup(loginRequest);
      msalInstance.setActiveAccount(response.account);
      return response.account;
    } catch (error) {
      if (error.message && error.message.includes('popup_window_error')) {
        // Fallback to redirect if popup blocked
        await msalInstance.loginRedirect(loginRequest);
      }
      throw error;
    }
  }

  async function signOut() {
    CryptoModule.clearKey();
    try {
      await msalInstance.logoutPopup();
    } catch {
      await msalInstance.logoutRedirect();
    }
  }

  function getUser() {
    if (!msalInstance) return null;
    const account = msalInstance.getActiveAccount();
    if (!account) return null;
    return {
      id: account.localAccountId,
      name: account.name || account.username,
      email: account.username,
    };
  }

  function isAuthenticated() {
    return getUser() !== null;
  }

  function isConfigured() {
    return CLIENT_ID !== 'YOUR_CLIENT_ID_HERE';
  }

  return { initAuth, signIn, signOut, getUser, isAuthenticated, isConfigured };
})();
