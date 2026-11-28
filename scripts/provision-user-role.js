/**
 * Trusted local-only account provisioning utility.
 * Run only on a trusted computer with a Firebase service-account credential.
 * Never deploy this script to Hosting or commit credential files.
 * Usage: node scripts/provision-user-role.js <email> <role> <full-name>
 * Roles: admin | teacher | student | parent
 */
import admin from 'firebase-admin';

const [emailArg, roleArg, ...nameParts] = process.argv.slice(2);
const email = (emailArg || '').trim().toLowerCase();
const role = (roleArg || '').trim().toLowerCase();
const name = nameParts.join(' ').trim();
const allowedRoles = new Set(['admin', 'teacher', 'student', 'parent']);

if (!email || !allowedRoles.has(role) || !name) {
  console.error('Usage: node scripts/provision-user-role.js <email> <admin|teacher|student|parent> <full-name>');
  process.exit(1);
}
if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  console.error('Set GOOGLE_APPLICATION_CREDENTIALS to your private Firebase service-account JSON path first.');
  process.exit(1);
}

admin.initializeApp({ credential: admin.credential.applicationDefault() });
const db = admin.firestore();
try {
  const user = await admin.auth().getUserByEmail(email);
  const ref = db.collection('users').doc(user.uid);
  const existing = await ref.get();
  const now = admin.firestore.FieldValue.serverTimestamp();
  await ref.set({
    uid: user.uid,
    name,
    email: user.email,
    phone: existing.exists ? (existing.data().phone || '') : '',
    photoURL: user.photoURL || (existing.exists ? (existing.data().photoURL || '') : ''),
    role,
    status: 'active',
    createdAt: existing.exists ? (existing.data().createdAt || now) : now,
    updatedAt: now
  }, { merge: true });
  console.log(`Provisioned ${email} as ${role}. UID: ${user.uid}`);
  console.log('The user can now sign in through the website. Keep service-account credentials private.');
} catch (error) {
  console.error('Provisioning failed:', error.message);
  process.exitCode = 1;
}
