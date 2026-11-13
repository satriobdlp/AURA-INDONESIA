import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyDPNy_VtVemwW0HNNIHWA9RNHer40YP8Rk",
  authDomain: "aura-indonesia.firebaseapp.com",
  projectId: "aura-indonesia",
  storageBucket: "aura-indonesia.firebasestorage.app",
  messagingSenderId: "994714201071",
  appId: "1:994714201071:web:a96f710d0619231086e41a",
  measurementId: "G-1928K2L2CG"
};

// Initialize Firebase
export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const storage = getStorage(app);
