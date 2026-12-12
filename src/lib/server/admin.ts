import 'server-only';
import {auth,db} from './services';
import {ownerAllowed} from '../core/admin-owner-policy';
import {resolveAccountModerationState} from '../core/account-moderation';

/** Requires a verified session at the calling boundary. Checks current provider state. */
export async function isAdmin(uid:string):Promise<boolean>{
 const ownerUid=process.env.ADMIN_OWNER_UID?.trim();
 const ownerEmail=process.env.ADMIN_OWNER_EMAIL?.trim();
 if(!uid||!ownerUid||uid!==ownerUid||!ownerEmail)return false;
 try{
  const [user,profile]=await Promise.all([auth().getUser(uid),db().collection('users').doc(uid).get()]);
  const identity={
   uid:user.uid,
   ...(typeof user.email==='string'?{email:user.email}:{}),
   emailVerified:user.emailVerified,
   disabled:user.disabled,
   admin:user.customClaims?.admin
  };
  return profile.exists&&resolveAccountModerationState(profile.data()!,Date.now()).status==='active'&&ownerAllowed(identity,{uid:ownerUid,email:ownerEmail});
 }catch{return false}
}
