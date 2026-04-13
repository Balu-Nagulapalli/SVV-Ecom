import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyD1nC7DdMvBXi7lTS4IbL9ZtAxcmabOz08",
  authDomain: "svv-fancy-stores.firebaseapp.com",
  projectId: "svv-fancy-stores",
  storageBucket: "svv-fancy-stores.firebasestorage.app",
  messagingSenderId: "895994476292",
  appId: "1:895994476292:web:518ca2f0ee670cd6244251"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);