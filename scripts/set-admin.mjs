// Owner-only local command. Never commit credentials or a populated .env.local.
import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const args = process.argv.slice(2);
const mode = args[0];
if (args.length !== 1 || !['--dry-run', '--apply'].includes(mode)) {
  throw new Error('Usage: node --env-file=.env.local scripts/set-admin.mjs --dry-run|--apply');
}

const email = process.env.ADMIN_OWNER_EMAIL?.trim().toLowerCase();
const uid = process.env.ADMIN_OWNER_UID?.trim();
const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

if (!email || !uid) throw new Error('Missing ADMIN_OWNER_EMAIL or ADMIN_OWNER_UID.');
if (!projectId || !clientEmail || !privateKey) {
  throw new Error('Missing Firebase Admin credentials (FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY).');
}

if (!getApps().length) {
  initializeApp({ credential: cert({ projectId, clientEmail, privateKey }), projectId });
}

const auth = getAuth();
const person = await auth.getUser(uid);
if (
  person.uid !== uid ||
  person.email?.trim().toLowerCase() !== email ||
  !person.emailVerified ||
  person.disabled
) {
  throw new Error('Owner identity mismatch: UID/email must match a verified, enabled Firebase Auth user.');
}

if (mode === '--dry-run') {
  console.log(`Verified owner identity for ${email} in Firebase project ${projectId}. No claims changed.`);
  process.exit(0);
}

const claims = { ...(person.customClaims || {}), admin: true };
await auth.setCustomUserClaims(person.uid, claims);
console.log(`Admin claim granted to ${email}. Sign out and sign in again to refresh the ID token/session.`);
