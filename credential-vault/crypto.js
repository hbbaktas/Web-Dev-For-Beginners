// crypto.js -- Client-side encryption using Web Crypto API

const CryptoModule = (function () {
  let _cryptoKey = null;

  const SALT_KEY = 'vault_salt';
  const PBKDF2_ITERATIONS = 100000;

  async function _getSalt() {
    let saltB64 = localStorage.getItem(SALT_KEY);
    if (!saltB64) {
      const salt = crypto.getRandomValues(new Uint8Array(16));
      saltB64 = _arrayBufferToBase64(salt);
      localStorage.setItem(SALT_KEY, saltB64);
    }
    return _base64ToArrayBuffer(saltB64);
  }

  function _arrayBufferToBase64(buffer) {
    const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  function _base64ToArrayBuffer(base64) {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  }

  async function initEncryption(userId) {
    const salt = await _getSalt();
    const encoder = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      encoder.encode(userId),
      'PBKDF2',
      false,
      ['deriveKey']
    );
    _cryptoKey = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
      keyMaterial,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  async function encrypt(plaintext) {
    if (!_cryptoKey) throw new Error('Encryption not initialized');
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encoder = new TextEncoder();
    const encrypted = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: iv },
      _cryptoKey,
      encoder.encode(plaintext)
    );
    return JSON.stringify({
      iv: _arrayBufferToBase64(iv),
      data: _arrayBufferToBase64(encrypted),
    });
  }

  async function decrypt(cipherString) {
    if (!_cryptoKey) throw new Error('Encryption not initialized');
    const { iv, data } = JSON.parse(cipherString);
    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: _base64ToArrayBuffer(iv) },
      _cryptoKey,
      _base64ToArrayBuffer(data)
    );
    return new TextDecoder().decode(decrypted);
  }

  function generatePassword(length = 16, options = {}) {
    const upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const lower = 'abcdefghijklmnopqrstuvwxyz';
    const digits = '0123456789';
    const symbols = '!@#$%^&*()_+-=[]{}|;:,.<>?';

    let charset = '';
    if (options.uppercase !== false) charset += upper;
    if (options.lowercase !== false) charset += lower;
    if (options.digits !== false) charset += digits;
    if (options.symbols !== false) charset += symbols;

    const array = crypto.getRandomValues(new Uint8Array(length));
    let password = '';
    for (let i = 0; i < length; i++) {
      password += charset[array[i] % charset.length];
    }
    return password;
  }

  function clearKey() {
    _cryptoKey = null;
  }

  function isInitialized() {
    return _cryptoKey !== null;
  }

  return { initEncryption, encrypt, decrypt, generatePassword, clearKey, isInitialized };
})();
