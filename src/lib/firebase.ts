// Conexão com o Firebase (projeto tft-cs), carregada só quando alguém vai gravar.
// A configuração é pública por natureza; quem protege os dados são as regras em firestore.rules
// (leitura pública, escrita só da conta cadastrada em admins/{uid}).
import { initializeApp, getApps } from "firebase/app";
import { getFirestore, collection, doc, getDoc, setDoc, updateDoc, deleteDoc } from "firebase/firestore";
import { getAuth, GoogleAuthProvider, signInWithPopup, onAuthStateChanged, type User } from "firebase/auth";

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
export { collection, doc, getDoc, setDoc, updateDoc, deleteDoc };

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
  if (!ok) throw new Error("Só o admin salva ou exclui táticas.");
  return u;
}
