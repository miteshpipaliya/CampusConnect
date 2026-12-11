import 'server-only';
import {createHash} from 'node:crypto';
import {Timestamp} from 'firebase-admin/firestore';
import {NextRequest,NextResponse} from 'next/server';
import {auth,db} from './services';
import {isRevoked} from '../core/session-denylist';
import {isAdmin} from './admin';
import {resolveAccountModerationState} from '../core/account-moderation';
import {isAllowedEmail} from '../student-email';
export const safeHeaders={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
export const errorResponse=(status:number,message:string)=>NextResponse.json({error:message},{status,headers:safeHeaders});
export function sameOrigin(request:NextRequest){const origin=request.headers.get('origin');return Boolean(origin&&origin===request.nextUrl.origin)}
const digest=(cookie:string)=>createHash('sha256').update(cookie).digest('hex');
export async function sessionRevoked(cookie:string){const doc=await db().collection('revokedSessions').doc(digest(cookie)).get();return isRevoked(doc.exists,doc.data()?.expiresAt?.toMillis?.(),Date.now())}
export async function revokeSession(cookie:string){
 // The five-day upper bound covers every session cookie this application issues.
 await db().collection('revokedSessions').doc(digest(cookie)).set({expiresAt:Timestamp.fromMillis(Date.now()+5*86400000)});
}
export async function verifiedSession(cookie:string|undefined){
 if(!cookie)return null;
 try{
  const verified=await auth().verifySessionCookie(cookie,true);
  // One-time release cutoff: existing signed Firebase sessions must reauthenticate.
  if(verified.auth_time<Math.floor(Date.parse('2026-11-26T15:40:00Z')/1000))return null;
  if(!verified.email_verified||!verified.email||!isAllowedEmail(verified.email))return null;
  const [profile,revoked]=await Promise.all([db().collection('users').doc(verified.uid).get(),sessionRevoked(cookie)]);
  if(revoked||!profile.exists)return null;
  const moderation=resolveAccountModerationState(profile.data()!,Date.now());
  return {uid:verified.uid,email:verified.email,authTime:verified.auth_time,moderation};
 }catch{return null}
}
export async function session(request:NextRequest){
 const identity=await verifiedSession(request.cookies.get('cc_session')?.value);
 if(!identity||identity.moderation.status!=='active')return null;
 return {uid:identity.uid,email:identity.email,authTime:identity.authTime,admin:await isAdmin(identity.uid)};
}
export function setSession(response:NextResponse,value:string){response.cookies.set('cc_session',value,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',maxAge:60*60*24*5,path:'/'})}
export function clearSession(response:NextResponse){response.cookies.set('cc_session','',{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',expires:new Date(0),path:'/'})}
