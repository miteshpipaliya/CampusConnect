// Owner-only local command. Set FIREBASE_PROJECT_ID / FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY.
import {initializeApp,cert,getApps} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
const email=process.env.ADMIN_OWNER_EMAIL?.trim().toLowerCase(),uid=process.env.ADMIN_OWNER_UID?.trim();
const args=process.argv.slice(2);if(args.some(a=>a!=='--dry-run'))throw Error('Only --dry-run is supported; configure owner through environment');
if(!email||!uid)throw Error('Missing configured owner email or UID');
const projectId=process.env.FIREBASE_PROJECT_ID,clientEmail=process.env.FIREBASE_CLIENT_EMAIL,privateKey=process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g,'\n');
if(!projectId||!clientEmail||!privateKey)throw Error('Missing Firebase Admin credentials');
if(!getApps().length)initializeApp({credential:cert({projectId,clientEmail,privateKey})});
const auth=getAuth(),person=await auth.getUserByEmail(email);
if(person.uid!==uid||!person.emailVerified||person.disabled||person.email?.trim().toLowerCase()!==email)throw Error('Owner identity mismatch or inactive account');
if(args.includes('--dry-run')){console.log('Configured owner identity verified; no changes made.');process.exit(0)}
await auth.setCustomUserClaims(person.uid,{...(person.customClaims||{}),admin:true});
console.log('Admin claim updated. Existing sessions must sign in again.');
