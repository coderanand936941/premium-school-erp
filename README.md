# Premium School ERP

A responsive CBSE-style school website and starter ERP built with HTML, CSS, JavaScript ES modules, Firebase Authentication, and Cloud Firestore.

## Included
- Premium public website: home, about, academics, admissions, facilities, faculty, gallery, events, contact
- Login and password recovery pages
- Student, teacher, and admin portal starter pages
- Shared responsive UI and dashboard styling
- Firebase modular SDK setup placeholder
- Firestore security rules and index configuration
- Role-aware navigation and real Firestore reads/writes where implemented

## Important setup notes
1. Create a Firebase project at https://console.firebase.google.com/.
2. Enable **Authentication → Email/Password**.
3. Create a **Cloud Firestore** database.
4. Copy your Firebase web app config into `js/firebase.js`. Do not paste private service-account credentials into browser code.
5. Create Auth users and assign roles from a trusted local environment using `scripts/provision-user-role.js` (see `FIREBASE_SETUP.md`). Never allow users to choose their own role from a public form.
6. Review `firestore.rules` and test with the Firebase Emulator before using real student data.
7. Install Firebase CLI, then run from this folder:
   ```bash
   firebase login
   firebase use --add
   firebase emulators:start
   ```
   To deploy Hosting and Firestore rules:
   ```bash
   firebase deploy
   ```

## Run locally
Because the project uses ES modules, serve the folder through a local web server rather than opening HTML files directly. For example, in VS Code use Live Server, or run:
```bash
npx serve .
```

## Current implementation boundaries
This is a functional starter, not a certified production school ERP. Authentication, public admission submission, role-based page gating, dashboard queries, attendance entry, homework creation, marks entry, and admin CRUD starters are implemented. Fee payments, email/SMS delivery, document uploads, live bus tracking, and production-grade audit logging require additional trusted backend and provider setup. No fake sample student data is inserted.

## Data model overview
- `users/{uid}`: profile and trusted role (`admin`, `teacher`, `student`, `parent`)
- `admissions/{applicationId}`: public admission applications (status controlled by admin)
- `notices/{noticeId}`: school notices
- `attendance/{recordId}`: class attendance records
- `homework/{homeworkId}`: homework items
- `results/{resultId}`: marks/results
- `fees/{feeId}`: fee records, writable only by trusted admin workflows
- `schoolSettings/{documentId}`: public school content/settings

## Security
Firestore rules are deliberately restrictive. Role assignment must be performed through a trusted Admin SDK workflow. The browser UI does not grant privileges by itself. Never use `allow read, write: if true` in production.
