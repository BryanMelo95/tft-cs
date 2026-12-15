// Conexão com o Firebase (projeto tft-cs), usada só pela página Admin.
// Esta configuração é pública por natureza; quem protege os dados são as regras em firestore.rules
// (leitura pública, escrita só da conta cadastrada em admins/{uid}).
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import {
  getFirestore, collection, getDocs, doc, getDoc, setDoc, updateDoc, deleteDoc, writeBatch, runTransaction
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';

export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyCxVPw2HdXgZ6tNOv9EEvyMhbkpSThgR3I',
  authDomain: 'tft-cs.firebaseapp.com',
  projectId: 'tft-cs',
  storageBucket: 'tft-cs.firebasestorage.app',
  messagingSenderId: '981722685273',
  appId: '1:981722685273:web:38a8c63e5eaae6e4157648'
};

const app = initializeApp(FIREBASE_CONFIG);

export const db = getFirestore(app);
export const auth = getAuth(app);

export const fb = {
  collection, getDocs, doc, getDoc, setDoc, updateDoc, deleteDoc, writeBatch, runTransaction,
  signIn: () => signInWithPopup(auth, new GoogleAuthProvider()),
  signOut: () => signOut(auth),
  onAuth: cb => onAuthStateChanged(auth, cb)
};

// Todos os documentos de uma coleção, com o id junto.
export const readAll = async name => (await getDocs(collection(db, name))).docs.map(d => ({ id: d.id, ...d.data() }));
