// Conexão com o Firebase (projeto tft-cs), carregada só quando alguém vai gravar.
// A configuração é pública por natureza; quem protege os dados são as regras em firestore.rules
// (leitura pública, escrita só da conta cadastrada em admins/{uid}).
import { initializeApp, getApps } from "firebase/app";
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  runTransaction,
} from "firebase/firestore";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged, type User } from "firebase/auth";

const config = {
  apiKey: "AIzaSyCxVPw2HdXgZ6tNOv9EEvyMhbkpSThgR3I",
  authDomain: "tft-cs.firebaseapp.com",
  projectId: "tft-cs",
  storageBucket: "tft-cs.firebasestorage.app",
  messagingSenderId: "981722685273",
  appId: "1:981722685273:web:38a8c63e5eaae6e4157648",
};

const app = getApps()[0] || initializeApp(config);
export const db = getFirestore(app);
export const auth = getAuth(app);
export { collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, writeBatch, runTransaction };
export { GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged };

// Todos os documentos de uma coleção, com o id junto (leitura com o login, sempre a versão atual).
export const readAll = async <T = Record<string, unknown>>(name: string) =>
  (await getDocs(collection(db, name))).docs.map((d) => ({ id: d.id, ...d.data() }) as T & { id: string });

// Sessão do admin: espera o Firebase recuperar o login salvo; sem login, abre a janela do Google.
// Só segue se a conta estiver em admins/{uid}.
export async function adminSession() {
  let u = await new Promise<User | null>((ok) => {
    const off = onAuthStateChanged(auth, (x) => {
      off();
      ok(x);
    });
  });
  if (!u) u = (await signInWithPopup(auth, new GoogleAuthProvider())).user;
  const ok = (await getDoc(doc(db, "admins", u.uid))).exists();
  if (!ok) throw new Error("Você não tem permissão para salvar ou excluir táticas.");
  return u;
}
