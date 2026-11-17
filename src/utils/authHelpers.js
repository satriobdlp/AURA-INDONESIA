// Authentication helpers for Phone + 6-Digit PIN/Password on Firebase Auth

export const ADMIN_BOOTSTRAP_EMAIL = 'satriodwi490@gmail.com';
export const MIN_PIN_LENGTH = 6;

/**
 * Normalize Indonesian phone numbers to a consistent 08... digit string.
 * Examples:
 *  "+62 812-3456-7890" -> "081234567890"
 *  "6281234567890"     -> "081234567890"
 *  "0812 3456 7890"    -> "081234567890"
 */
export const normalizePhone = (raw = '') => {
  const digits = String(raw).replace(/\D/g, '');
  if (digits.startsWith('62') && digits.length >= 10) {
    return '0' + digits.slice(2);
  }
  if (digits.startsWith('8') && digits.length >= 9) {
    return '0' + digits;
  }
  return digits;
};

/**
 * Convert a phone number (or direct email) into the Firebase Auth email identifier.
 * - Direct email (contains '@') is returned lowercased as-is (e.g. satriodwi490@gmail.com).
 * - Driver phone -> drv.<normalizedDigits>@driver.auratour.id
 * - Dispatcher phone -> disp.<normalizedDigits>@dispatcher.auratour.id
 */
export const identifierToAuthEmail = (identifier, role = 'driver') => {
  const trimmed = String(identifier || '').trim();
  if (!trimmed) {
    throw new Error('Nomor HP atau email wajib diisi.');
  }

  if (trimmed.includes('@')) {
    return trimmed.toLowerCase();
  }

  const normalized = normalizePhone(trimmed);
  if (normalized.length < 8) {
    throw new Error('Format nomor HP tidak valid (minimal 8 digit angka).');
  }

  if (role === 'dispatcher') {
    return `disp.${normalized}@dispatcher.auratour.id`;
  }
  return `drv.${normalized}@driver.auratour.id`;
};

/**
 * Validate 6-digit PIN / Password (minimum 6 chars required by Firebase Auth).
 */
export const validatePinOrPassword = (value = '') => {
  const trimmed = String(value).trim();
  if (trimmed.length < MIN_PIN_LENGTH) {
    return {
      valid: false,
      error: `PIN / Password minimal harus ${MIN_PIN_LENGTH} karakter atau 6 digit angka.`
    };
  }
  return { valid: true };
};

/**
 * Map Firebase Auth error codes to user-friendly Indonesian messages.
 */
export const mapFirebaseAuthError = (err) => {
  const code = err?.code || '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Nomor HP / Email atau PIN 6-digit salah. Silakan periksa kembali.';
    case 'auth/invalid-email':
      return 'Format Nomor HP atau Email tidak valid.';
    case 'auth/too-many-requests':
      return 'Terlalu banyak percobaan gagal. Akun dikunci sementara, coba lagi beberapa menit lagi.';
    case 'auth/email-already-in-use':
      return 'Nomor HP / akun ini sudah terdaftar di sistem autentikasi.';
    case 'auth/weak-password':
      return 'PIN / Password terlalu lemah. Gunakan minimal 6 digit/karakter.';
    case 'auth/network-request-failed':
      return 'Koneksi internet bermasalah. Periksa jaringan Anda dan coba lagi.';
    case 'auth/operation-not-allowed':
      return 'Provider Email/Password belum diaktifkan di Firebase Console (Authentication → Sign-in method).';
    case 'auth/requires-recent-login':
      return 'Sesi terlalu lama. Silakan keluar dan login ulang terlebih dahulu.';
    default:
      return err?.message || 'Gagal melakukan autentikasi. Silakan coba lagi.';
  }
};
