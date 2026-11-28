// Firebase modular SDK setup. Replace the placeholder config with your own Firebase Web App config.
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.1.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/12.1.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/12.1.0/firebase-firestore.js";

// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyBk1jZw3AqMvF5vinKmPNTHW3_d39XuiDw",
  authDomain: "anand-59a5f.firebaseapp.com",
  projectId: "anand-59a5f",
  storageBucket: "anand-59a5f.firebasestorage.app",
  messagingSenderId: "672237679196",
  appId: "1:672237679196:web:12ec0b932f5f9e70faec99",
  measurementId: "G-ZJF949LFEG"
};


export const firebaseConfigured = !Object.values(firebaseConfig).some(v => String(v).startsWith("YOUR_"));
export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
