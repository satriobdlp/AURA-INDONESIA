import { initializeApp, getApps } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { getAuth } from "firebase/auth";

export const firebaseConfig = {
  apiKey: "AIzaSyDPNy_VtVemwW0HNNIHWA9RNHer40YP8Rk",
  authDomain: "aura-indonesia.firebaseapp.com",
  projectId: "aura-indonesia",
  storageBucket: "aura-indonesia.firebasestorage.app",
  messagingSenderId: "994714201071",
  appId: "1:994714201071:web:a96f710d0619231086e41a",
  measurementId: "G-1928K2L2CG"
};

// Initialize primary Firebase app
export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const storage = getStorage(app);
export const auth = getAuth(app);

// Secondary app instance used strictly by Dispatchers to provision new Driver
// Firebase Auth accounts without signing out the active Dispatcher session.
export const getSecondaryAuth = () => {
  const existing = getApps().find((a) => a.name === "driver-provisioning");
  const secondaryApp = existing || initializeApp(firebaseConfig, "driver-provisioning");
  return getAuth(secondaryApp);
};
