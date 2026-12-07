import { getAnalytics } from "firebase/analytics";
import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyBsqKppIuNi8ZN4qNxBR-IqSnPbo-HNGWM",
  authDomain: "paradox-5f202.firebaseapp.com",
  projectId: "paradox-5f202",
  storageBucket: "paradox-5f202.firebasestorage.app",
  messagingSenderId: "697532988999",
  appId: "1:697532988999:web:a367e29308450b69d7bb62",
  measurementId: "G-D1GR58P063",
};

export const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const firebaseAuth = getAuth(firebaseApp);
export const firebaseDb = getFirestore(firebaseApp);
export const googleProvider = new GoogleAuthProvider();

export const firebaseAnalytics = typeof window !== "undefined" ? (() => {
  try {
    return getAnalytics(firebaseApp);
  } catch {
    return undefined;
  }
})() : undefined;
