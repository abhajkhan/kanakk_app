import { state } from '../state.js';

import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import {
  getFirestore,
  collection,
  doc,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  getDocsFromServer,
  writeBatch,
  runTransaction,
  onSnapshot,
  enableIndexedDbPersistence,
  waitForPendingWrites
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

// =========================================================================
// FIREBASE INITIALIZATION
// =========================================================================
const appId = typeof __app_id !== 'undefined' ? __app_id : 'expense-tracker-pwa';
const firebaseConfig = typeof __firebase_config !== 'undefined'
  ? JSON.parse(__firebase_config)
  : {
      apiKey: "AIzaSyD_Ermh9d0AKSq1na4MWVjQG3Le3t1U4fY",
      authDomain: "my-expense-tracker-6bb84.firebaseapp.com",
      projectId: "my-expense-tracker-6bb84",
      storageBucket: "my-expense-tracker-6bb84.firebasestorage.app",
      messagingSenderId: "974107350602",
      appId: "1:974107350602:web:756d974f5c375172fb78b3"
    };

const firebaseApp = initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);
const db = getFirestore(firebaseApp);

// Enable offline persistence for instant loads
enableIndexedDbPersistence(db).catch(() => {
  // Ignored if multiple tabs open or unsupported browser context
});
// Strict private path helper
function userCol(name) {
  return collection(db, 'artifacts', appId, 'users', state.currentUser.uid, name);
}

function userDoc(name, id) {
  return doc(db, 'artifacts', appId, 'users', state.currentUser.uid, name, id);
}

export { auth, db, GoogleAuthProvider, signInWithPopup, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, onAuthStateChanged, addDoc, setDoc, updateDoc, deleteDoc, query, where, getDocsFromServer, writeBatch, runTransaction, onSnapshot, waitForPendingWrites, userCol, userDoc };
