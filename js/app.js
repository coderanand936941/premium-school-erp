const menuButton = document.querySelector(".menu-toggle");
const nav = document.querySelector(".main-nav");
if (menuButton && nav) {
  menuButton.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    menuButton.setAttribute("aria-expanded", String(open));
    menuButton.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  });
  nav.querySelectorAll("a").forEach(a => a.addEventListener("click", () => {
    nav.classList.remove("open"); menuButton.setAttribute("aria-expanded", "false");
  }));
}
document.querySelectorAll("[data-year]").forEach(el => el.textContent = new Date().getFullYear());
function showToast(message, bad=false) {
  const el = document.createElement("div"); el.className = "toast" + (bad ? " bad" : "");
  el.textContent = message; el.setAttribute("role","status"); document.body.append(el);
  setTimeout(() => el.remove(), 4200);
}
document.querySelectorAll("[data-contact-form]").forEach(form => form.addEventListener("submit", e => {
  e.preventDefault();
  const result = form.querySelector(".form-result");
  result.textContent = "The design is ready, but the contact-message Firestore workflow is not enabled in this starter. Configure a secure submission function before accepting live enquiries.";
  result.classList.remove("hidden"); showToast("Demo form: backend setup required.");
}));
