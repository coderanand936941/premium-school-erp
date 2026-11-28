import { auth, db, firebaseConfigured } from "./firebase.js";
import { signInWithEmailAndPassword, sendPasswordResetEmail, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.1.0/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/12.1.0/firebase-firestore.js";

const message = document.getElementById("authMessage");
function setMessage(text, bad=false) {
  if (!message) return; message.textContent = text; message.classList.remove("hidden","error");
  if (bad) message.classList.add("error");
}
function explainError(error) {
  const map = {"auth/invalid-credential":"Email or password is incorrect.","auth/user-not-found":"Email or password is incorrect.","auth/wrong-password":"Email or password is incorrect.","auth/too-many-requests":"Too many attempts. Please wait and try again.","auth/network-request-failed":"Network error. Check your connection.","auth/invalid-email":"Enter a valid email address."};
  return map[error.code] || "The request could not be completed. Check Firebase setup and try again.";
}
if (!firebaseConfigured) setMessage("Setup required: add your Firebase Web App config in js/firebase.js before signing in.", true);

const loginForm = document.getElementById("loginForm");
if (loginForm) loginForm.addEventListener("submit", async e => {
  e.preventDefault();
  if (!firebaseConfigured) return setMessage("Add your Firebase config in js/firebase.js first.", true);
  const button = loginForm.querySelector("button[type=submit]"); button.disabled = true; button.textContent = "Signing in…";
  try {
    const credential = await signInWithEmailAndPassword(auth, document.getElementById("email").value.trim(), document.getElementById("password").value);
    const profile = await getDoc(doc(db, "users", credential.user.uid));
    if (!profile.exists()) { await auth.signOut(); throw {code:"profile/missing"}; }
    const role = profile.data().role;
    if (profile.data().status && profile.data().status !== "active") { await auth.signOut(); throw {code:"profile/inactive"}; }
    const destinations = {student:"../student/dashboard.html",teacher:"../teacher/dashboard.html",admin:"../admin/dashboard.html",parent:"../student/dashboard.html"};
    if (!destinations[role]) { await auth.signOut(); throw {code:"profile/role"}; }
    location.href = destinations[role];
  } catch (error) {
    setMessage(error.code === "profile/missing" ? "Your account profile is not provisioned. Contact the school administrator." : error.code === "profile/role" ? "Your account has no supported portal role. Contact the school." : error.code === "profile/inactive" ? "Your school account is not active. Contact the administrator." : explainError(error), true);
  } finally { button.disabled = false; button.textContent = "Sign in securely ↗"; }
});
const resetForm = document.getElementById("resetForm");
if (resetForm) resetForm.addEventListener("submit", async e => {
  e.preventDefault();
  if (!firebaseConfigured) return setMessage("Add your Firebase config in js/firebase.js first.", true);
  const button = resetForm.querySelector("button[type=submit]"); button.disabled = true;
  try { await sendPasswordResetEmail(auth, document.getElementById("email").value.trim()); setMessage("If an account exists for that email, a password reset email has been requested."); }
  catch(error) { setMessage(explainError(error), true); }
  finally { button.disabled = false; }
});
