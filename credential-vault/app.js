// app.js -- Main application logic, routing, and UI

const App = (function () {
  let state = Object.freeze({
    user: null,
    credentials: [],
    searchQuery: '',
    editingId: null,
  });

  function updateState(property, value) {
    state = Object.freeze({ ...state, [property]: value });
  }

  // --- Router ---

  const routes = {
    '#login': { title: 'Sign In', templateId: 'login', init: initLoginView },
    '#vault': { title: 'Credential Vault', templateId: 'vault', init: initVaultView },
  };

  function navigate(hash) {
    window.location.hash = hash;
  }

  function updateRoute() {
    const hash = window.location.hash || '#login';
    const route = routes[hash];
    if (!route) {
      navigate('#login');
      return;
    }

    const app = document.getElementById('app');
    const template = document.getElementById(route.templateId);
    app.innerHTML = '';
    app.appendChild(template.content.cloneNode(true));
    document.title = route.title + ' | Company Vault';

    if (route.init) route.init();
  }

  // --- Login View ---

  function initLoginView() {
    const signInBtn = document.getElementById('btn-sign-in');
    const demoBtn = document.getElementById('btn-demo-mode');
    const configWarning = document.getElementById('config-warning');

    if (!Auth.isConfigured()) {
      configWarning.style.display = 'block';
    }

    signInBtn.addEventListener('click', async () => {
      if (!Auth.isConfigured()) {
        alert('Please configure your Azure AD Client ID in auth.js first.');
        return;
      }
      try {
        signInBtn.disabled = true;
        signInBtn.textContent = 'Signing in...';
        const account = await Auth.signIn();
        if (account) {
          await onAuthenticated(account.localAccountId, account.name || account.username, account.username);
        }
      } catch (error) {
        console.error('Sign in failed:', error);
        signInBtn.disabled = false;
        signInBtn.innerHTML = '<svg class="ms-icon" viewBox="0 0 21 21"><rect x="1" y="1" width="9" height="9" fill="#f25022"/><rect x="11" y="1" width="9" height="9" fill="#7fba00"/><rect x="1" y="11" width="9" height="9" fill="#00a4ef"/><rect x="11" y="11" width="9" height="9" fill="#ffb900"/></svg> Sign in with Microsoft';
      }
    });

    demoBtn.addEventListener('click', async () => {
      await onAuthenticated('demo-user-id', 'Demo User', 'demo@company.com');
    });
  }

  async function onAuthenticated(userId, displayName, email) {
    await CryptoModule.initEncryption(userId);
    updateState('user', { id: userId, name: displayName, email: email });
    const credentials = await Store.loadCredentials();
    updateState('credentials', credentials);
    navigate('#vault');
  }

  // --- Vault View ---

  function initVaultView() {
    if (!state.user) {
      navigate('#login');
      return;
    }

    document.getElementById('user-display-name').textContent = state.user.name;
    document.getElementById('user-email').textContent = state.user.email;

    document.getElementById('btn-add-credential').addEventListener('click', () => showCredentialDialog());
    document.getElementById('btn-logout').addEventListener('click', handleLogout);
    document.getElementById('search-input').addEventListener('input', (e) => {
      updateState('searchQuery', e.target.value.toLowerCase());
      renderCredentials();
    });
    document.getElementById('btn-export').addEventListener('click', handleExport);
    document.getElementById('btn-import').addEventListener('click', () => {
      document.getElementById('import-file-input').click();
    });
    document.getElementById('import-file-input').addEventListener('change', handleImport);

    renderCredentials();
  }

  function renderCredentials() {
    const container = document.getElementById('credentials-list');
    const emptyState = document.getElementById('empty-state');
    const template = document.getElementById('credential-card');
    container.innerHTML = '';

    let filtered = state.credentials;
    if (state.searchQuery) {
      filtered = filtered.filter(
        (c) =>
          c.platform.toLowerCase().includes(state.searchQuery) ||
          c.username.toLowerCase().includes(state.searchQuery) ||
          (c.url && c.url.toLowerCase().includes(state.searchQuery)) ||
          (c.notes && c.notes.toLowerCase().includes(state.searchQuery))
      );
    }

    if (filtered.length === 0) {
      emptyState.style.display = 'block';
      emptyState.querySelector('p').textContent = state.searchQuery
        ? 'No credentials match your search.'
        : 'No credentials stored yet. Click "Add Credential" to get started.';
      return;
    }

    emptyState.style.display = 'none';

    filtered
      .sort((a, b) => a.platform.localeCompare(b.platform))
      .forEach((cred) => {
        const card = template.content.cloneNode(true);
        const cardEl = card.querySelector('.credential-card');

        card.querySelector('.card-platform').textContent = cred.platform;
        card.querySelector('.card-username').textContent = cred.username;
        card.querySelector('.card-password').textContent = '\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022';
        card.querySelector('.card-password').dataset.revealed = 'false';
        card.querySelector('.card-password').dataset.password = cred.password;

        const urlEl = card.querySelector('.card-url');
        if (cred.url) {
          urlEl.href = cred.url.startsWith('http') ? cred.url : 'https://' + cred.url;
          urlEl.textContent = cred.url;
        } else {
          urlEl.style.display = 'none';
        }

        const notesEl = card.querySelector('.card-notes');
        if (cred.notes) {
          notesEl.textContent = cred.notes;
        } else {
          notesEl.style.display = 'none';
        }

        card.querySelector('.card-updated').textContent =
          'Updated ' + new Date(cred.updatedAt).toLocaleDateString();

        // Platform initial/icon
        card.querySelector('.card-icon').textContent = cred.platform.charAt(0).toUpperCase();

        // Event listeners
        card.querySelector('.btn-toggle-password').addEventListener('click', function () {
          const pwEl = cardEl.querySelector('.card-password');
          if (pwEl.dataset.revealed === 'false') {
            pwEl.textContent = pwEl.dataset.password;
            pwEl.dataset.revealed = 'true';
            this.textContent = 'Hide';
            this.setAttribute('aria-label', 'Hide password');
          } else {
            pwEl.textContent = '\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022';
            pwEl.dataset.revealed = 'false';
            this.textContent = 'Show';
            this.setAttribute('aria-label', 'Show password');
          }
        });

        card.querySelector('.btn-copy-password').addEventListener('click', function () {
          copyToClipboard(cred.password, this);
        });

        card.querySelector('.btn-copy-username').addEventListener('click', function () {
          copyToClipboard(cred.username, this);
        });

        card.querySelector('.btn-edit').addEventListener('click', () => showCredentialDialog(cred));
        card.querySelector('.btn-delete').addEventListener('click', () => showDeleteConfirm(cred));

        container.appendChild(card);
      });
  }

  // --- Credential Dialog ---

  function showCredentialDialog(credential) {
    const overlay = document.getElementById('dialog-overlay');
    const dialog = document.getElementById('credential-dialog');
    const title = document.getElementById('dialog-title');
    const form = document.getElementById('credential-form');

    title.textContent = credential ? 'Edit Credential' : 'Add Credential';
    overlay.classList.add('active');
    dialog.classList.add('active');

    if (credential) {
      updateState('editingId', credential.id);
      form.elements['platform'].value = credential.platform;
      form.elements['username'].value = credential.username;
      form.elements['password'].value = credential.password;
      form.elements['url'].value = credential.url || '';
      form.elements['notes'].value = credential.notes || '';
    } else {
      updateState('editingId', null);
      form.reset();
    }

    form.onsubmit = async (e) => {
      e.preventDefault();
      await saveCredentialFromForm(form);
    };

    document.getElementById('btn-generate-password').onclick = () => {
      form.elements['password'].value = CryptoModule.generatePassword(20);
      form.elements['password'].type = 'text';
      setTimeout(() => {
        form.elements['password'].type = 'password';
      }, 2000);
    };

    document.getElementById('btn-cancel-dialog').onclick = () => closeDialog();
  }

  function closeDialog() {
    document.getElementById('dialog-overlay').classList.remove('active');
    document.getElementById('credential-dialog').classList.remove('active');
    document.getElementById('confirm-dialog').classList.remove('active');
  }

  async function saveCredentialFromForm(form) {
    const credential = {
      id: state.editingId || undefined,
      platform: form.elements['platform'].value.trim(),
      username: form.elements['username'].value.trim(),
      password: form.elements['password'].value,
      url: form.elements['url'].value.trim(),
      notes: form.elements['notes'].value.trim(),
    };

    if (!credential.platform || !credential.username || !credential.password) {
      alert('Platform, username, and password are required.');
      return;
    }

    await Store.saveCredential(credential);
    const credentials = await Store.loadCredentials();
    updateState('credentials', credentials);
    closeDialog();
    renderCredentials();
  }

  // --- Delete Confirmation ---

  function showDeleteConfirm(credential) {
    const overlay = document.getElementById('dialog-overlay');
    const dialog = document.getElementById('confirm-dialog');
    overlay.classList.add('active');
    dialog.classList.add('active');

    document.getElementById('confirm-message').textContent =
      `Delete credentials for "${credential.platform}"? This cannot be undone.`;

    document.getElementById('btn-confirm-delete').onclick = async () => {
      await Store.deleteCredential(credential.id);
      const credentials = await Store.loadCredentials();
      updateState('credentials', credentials);
      closeDialog();
      renderCredentials();
    };

    document.getElementById('btn-cancel-delete').onclick = () => closeDialog();
  }

  // --- Clipboard ---

  async function copyToClipboard(text, buttonEl) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback for non-HTTPS
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    const original = buttonEl.textContent;
    buttonEl.textContent = 'Copied!';
    buttonEl.classList.add('copied');
    setTimeout(() => {
      buttonEl.textContent = original;
      buttonEl.classList.remove('copied');
    }, 1500);
  }

  // --- Export / Import ---

  function handleExport() {
    const blob = new Blob([Store.exportVault()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'vault-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleImport(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        Store.importVault(event.target.result);
        const credentials = await Store.loadCredentials();
        updateState('credentials', credentials);
        renderCredentials();
        alert('Vault imported successfully.');
      } catch (err) {
        alert('Failed to import vault: ' + err.message);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  // --- Logout ---

  async function handleLogout() {
    CryptoModule.clearKey();
    Store.clearVault;
    updateState('user', null);
    updateState('credentials', []);
    updateState('searchQuery', '');

    if (Auth.isConfigured() && Auth.isAuthenticated()) {
      try {
        await Auth.signOut();
      } catch {
        // Ignore sign-out errors
      }
    }
    navigate('#login');
  }

  // --- Init ---

  async function init() {
    window.addEventListener('hashchange', updateRoute);

    // Close dialog on overlay click
    document.getElementById('dialog-overlay').addEventListener('click', (e) => {
      if (e.target === e.currentTarget) closeDialog();
    });

    // Keyboard shortcut: Escape to close dialogs
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeDialog();
    });

    // Try MSAL auto-login
    if (Auth.isConfigured()) {
      try {
        const account = await Auth.initAuth();
        if (account) {
          await onAuthenticated(account.localAccountId, account.name || account.username, account.username);
          return;
        }
      } catch (e) {
        console.warn('MSAL init failed:', e);
      }
    }

    updateRoute();
  }

  return { init };
})();

document.addEventListener('DOMContentLoaded', () => App.init());
