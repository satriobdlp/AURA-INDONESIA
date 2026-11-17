// Shared fleet configuration constants.
// NOTE: All hardcoded credentials and plaintext PINs have been removed (SEC-03).
// Authentication and fleet accounts are managed strictly via Firebase Auth + Firestore.

export const VEHICLE_TIERS = [
  'Avanza / Calya (4-Seater)',
  'Innova Reborn (7-Seater)',
  'Innova Zenix (7-Seater)',
  'Alphard VIP (6-Seater)',
  'HiAce Minibus (12-Seater)',
  'HiAce Commuter (14-Seater)'
];

export const AIRPORT_HUBS = [
  'Juanda SUB',
  'Ngurah Rai DPS',
  'Soekarno-Hatta CGK',
  'Yogyakarta YIA'
];
