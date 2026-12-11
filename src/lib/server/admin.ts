import 'server-only';
import {auth,db} from './services';
import {ownerAllowed} from '../core/admin-owner-policy';
import {resolveAccountModerationState} from '../core/account-moderation';
/** Requires a verified session at the calling boundary. Checks current provider state. */
export async function isAdmin(uid:string):Promise<boolean>{
 if(!uid||uid!==process.env.ADMIN_OWNER_UID?.trim()||!process.env.ADMIN_OWNER_EMAIL?.trim())return false;
 try{
  const [user,profile]=await Promise.all([auth().getUser(uid),db().collection('users').doc(uid).get()]);
  return profile.exists&&resolveAccountModerationState(profile.data()!,Date.now()).status==='active'&&ownerAllowed({uid:user.uid,email:user.email,emailVerified:user.emailVerified,disabled:user.disabled,admin:user.customClaims?.admin},{uid:process.env.ADMIN_OWNER_UID,email:process.env.ADMIN_OWNER_EMAIL});
 }catch{return false}
}
