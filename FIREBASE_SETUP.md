# Firebase setup (beginner-friendly)

## 1. Create a Firebase project
1. Open https://console.firebase.google.com/ and create a project.
2. In Project settings, add a Web app and copy its Firebase configuration.
3. Paste the values into `js/firebase.js`, replacing `YOUR_FIREBASE_API_KEY`, `YOUR_PROJECT_ID`, and `YOUR_FIREBASE_APP_ID`.
4. In **Authentication → Sign-in method**, enable **Email/Password**.
5. In **Firestore Database**, create a database. Choose a location suitable for your school.

## 2. Publish the security rules
From the project folder, install Firebase CLI if needed (`npm install -g firebase-tools`), then run:

```powershell
firebase login
firebase use --add
firebase deploy --only firestore:rules,firestore:indexes
```

Choose your actual Firebase project when asked. Do not use public `allow read, write: if true` rules.

## 3. Create accounts
For the first setup, use Firebase Console → Authentication → Add user to create the account. Repeat for each teacher/student. The email and password are the login credentials.

## 4. Assign secure roles (required)
A new Auth account is **not** automatically an admin, teacher, or student. The role must be assigned from a trusted local environment with the Firebase Admin SDK. Do not add a public role selector to the login page.

1. In Firebase Console → Project settings → Service accounts, generate a private service-account key only on a computer you control. Store the JSON outside this project folder; never commit or upload it.
2. From PowerShell, change directory to this project folder and run:

```powershell
npm install
$env:GOOGLE_APPLICATION_CREDENTIALS="C:\path\to\your-private-service-account.json"
node scripts/provision-user-role.js "your-admin-email@example.com" admin "School Administrator"
```

Replace the example email/name and the JSON path with your real values. Keep the PowerShell window and JSON private. To provision another account, run the same command with role `teacher` or `student` and that person's email/name. Roles supported: `admin`, `teacher`, `student`, `parent`.

**First admin:** create the admin email in Firebase Authentication first, then run the command above for that exact email. Only do this for an account you control.

## 5. Run the website locally
Use VS Code Live Server on `index.html`. Login page: `auth/login.html`. After sign-in, the account's Firestore `users/{uid}` role determines the portal destination. If Firebase config or role is missing, login will not work.

## Notes
- `js/firebase.js` contains public web-app configuration only; Firebase web config is not a service-account secret. Firestore Rules protect data.
- Never put the service-account JSON inside the public website folder or commit it to GitHub.
- Use a test project first. Check Firestore Rules and Authentication before adding real student data.
- This is a starter school ERP. Test every workflow and review privacy/legal obligations before using real student records.
