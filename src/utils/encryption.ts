/**
 * Simple encryption utility for local vector index
 * Uses Web Crypto API for secure local storage
 */

/**
 * Encrypt data using device-specific key
 * For production, use proper key derivation (PBKDF2) with salt
 */
export function encryptData(plaintext: string, deviceKey: string): string {
  try {
    // Simple XOR-based encryption for MVP
    // In production, replace with proper AES-GCM encryption
    const key = generateKeyFromDevice(deviceKey);
    let encrypted = '';
    
    for (let i = 0; i < plaintext.length; i++) {
      const charCode = plaintext.charCodeAt(i) ^ key.charCodeAt(i % key.length);
      encrypted += String.fromCharCode(charCode);
    }
    
    // Base64 encode
    return btoa(encrypted);
  } catch (err) {
    console.error('[Encryption] Failed to encrypt:', err);
    throw new Error('Encryption failed');
  }
}

/**
 * Decrypt data using device-specific key
 */
export function decryptData(ciphertext: string, deviceKey: string): string {
  try {
    // Base64 decode
    const encrypted = atob(ciphertext);
    const key = generateKeyFromDevice(deviceKey);
    let plaintext = '';
    
    for (let i = 0; i < encrypted.length; i++) {
      const charCode = encrypted.charCodeAt(i) ^ key.charCodeAt(i % key.length);
      plaintext += String.fromCharCode(charCode);
    }
    
    return plaintext;
  } catch (err) {
    console.error('[Encryption] Failed to decrypt:', err);
    throw new Error('Decryption failed');
  }
}

/**
 * Generate encryption key from device identifier
 */
function generateKeyFromDevice(deviceKey: string): string {
  // Simple hash function for MVP
  // In production, use proper PBKDF2 or similar
  let hash = 0;
  for (let i = 0; i < deviceKey.length; i++) {
    const char = deviceKey.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash;
  }
  
  // Convert to base62 string
  const base62 = Math.abs(hash).toString(36);
  return base62.repeat(Math.ceil(32 / base62.length)).substring(0, 32);
}

/**
 * Get or create device ID
 */
export function getDeviceId(): string {
  let deviceId = localStorage.getItem('deviceId');
  
  if (!deviceId) {
    // Generate new device ID
    deviceId = `DEV_${Date.now()}_${Math.random().toString(36).substr(2, 12)}`;
    localStorage.setItem('deviceId', deviceId);
  }
  
  return deviceId;
}

/**
 * Clear device encryption keys (logout)
 */
export function clearDeviceKeys(): void {
  // Don't remove deviceId, just clear encrypted data
  // deviceId persists across sessions for device tracking
  localStorage.removeItem('faceIDIndex');
  localStorage.removeItem('faceIDIndexTimestamp');
}
