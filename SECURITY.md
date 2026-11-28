# Security notes

- Never publish Firebase Admin SDK service-account keys or private API keys in this repository.
- Firebase web config is designed to be public; security comes from Authentication, Firestore Rules, App Check and backend validation.
- Admin and teacher roles must be assigned in a trusted environment, not through a client form.
- Rules must be tested with Firebase Emulator Suite before real records are stored.
- The starter's rules are a baseline and require review for your actual school policy, teacher-class assignments, parent-child links, retention, consent and local law.
- Public admission writes are rate-limited only by external protections; configure App Check and server-side abuse controls before public launch.
- Fee payment state must be confirmed by a trusted server webhook, never by a client-side success message.
- Do not collect sensitive identity or medical information through the starter forms.
