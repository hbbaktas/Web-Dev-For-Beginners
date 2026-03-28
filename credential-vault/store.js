// store.js -- Encrypted credential storage using localStorage

const Store = (function () {
  const STORAGE_KEY = 'vault_credentials';

  async function loadCredentials() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];

    const entries = JSON.parse(raw);
    const credentials = [];
    for (const entry of entries) {
      try {
        const decrypted = await CryptoModule.decrypt(entry);
        credentials.push(JSON.parse(decrypted));
      } catch (e) {
        console.warn('Failed to decrypt credential entry, skipping:', e);
      }
    }
    return credentials;
  }

  async function saveCredential(credential) {
    const all = await _loadRaw();
    const decryptedAll = await loadCredentials();

    if (credential.id) {
      // Update existing
      const index = decryptedAll.findIndex((c) => c.id === credential.id);
      credential.updatedAt = new Date().toISOString();
      if (index !== -1) {
        const encrypted = await CryptoModule.encrypt(JSON.stringify(credential));
        all[index] = encrypted;
      }
    } else {
      // New entry
      credential.id = crypto.randomUUID();
      credential.createdAt = new Date().toISOString();
      credential.updatedAt = credential.createdAt;
      const encrypted = await CryptoModule.encrypt(JSON.stringify(credential));
      all.push(encrypted);
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
    return credential;
  }

  async function deleteCredential(id) {
    const all = await _loadRaw();
    const decryptedAll = await loadCredentials();
    const index = decryptedAll.findIndex((c) => c.id === id);
    if (index !== -1) {
      all.splice(index, 1);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
    }
  }

  function _loadRaw() {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  }

  function exportVault() {
    return JSON.stringify({
      credentials: localStorage.getItem(STORAGE_KEY) || '[]',
      salt: localStorage.getItem('vault_salt') || '',
    });
  }

  function importVault(blob) {
    const data = JSON.parse(blob);
    if (data.credentials) localStorage.setItem(STORAGE_KEY, data.credentials);
    if (data.salt) localStorage.setItem('vault_salt', data.salt);
  }

  function clearVault() {
    localStorage.removeItem(STORAGE_KEY);
  }

  return { loadCredentials, saveCredential, deleteCredential, exportVault, importVault, clearVault };
})();
