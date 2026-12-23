import {RULES_VERSION,rulesStatus} from '@/lib/core/rules-onboarding';
import {INTRO_COOKIE,persistIntroduction} from '@/lib/server/introduction';
import {resolveAccountModerationState} from '@/lib/core/account-moderation';
import {PUSH_COOKIE,revokePush} from '@/lib/server/push-delivery';
import { NextRequest, NextResponse } from 'next/server';
import { randomBytes, randomInt, createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { FieldValue } from 'firebase-admin/firestore';
import { auth, db, identityKey } from '@/lib/server/services';
import {REFERRAL_COOKIE} from '@/lib/core/referral-policy';
import {captureVisit,visitDoc,registrationFields,ensureReferralCode,settleReferral} from '@/lib/server/referrals';
import {campusFields,campusSchema} from '@/lib/server/campus-profile';
import {isAllowedEmail,bvmMailbox,initialCampusDetails,validateCourses} from '@/lib/student-email';
import {brand} from '@/config/brand';
import {authThrottle} from '@/lib/server/auth-throttle';
import {ownProfileView} from '@/lib/core/own-profile';
import {isReservedHandle} from '@/lib/core/phase2-rules';
import { revokeSession, session, setSession, clearSession, sameOrigin, errorResponse, safeHeaders } from '@/lib/server/session';

export const runtime='nodejs';
const emailSchema=z.string().trim().toLowerCase().email().max(254);
const allowedEmail=(email:string)=>isAllowedEmail(email);
const passwordSchema=z.string().min(12).max(128);
const profileSchema=z.object({campus:campusSchema.optional(),name:z.string().trim().min(2).max(70),handle:z.string().trim().toLowerCase().regex(/^[a-z][a-z0-9._]{2,29}$/),acceptTerms:z.literal(true),acknowledgePrivacy:z.literal(true)});
const secret=()=>{const s=process.env.OTP_SIGNING_SECRET;if(!s||s.length<32)throw Error('OTP signing secret missing');return s};
const digest=(s:string)=>createHmac('sha256',secret()).update(s).digest('hex');
async function prepareInvites(uid:string){
 // Referral service problems must never lock an active account out of the app.
 // Each transaction writes the same profile, so settle the invite before reserving the code.
 await settleReferral(uid,'bootstrap').catch(()=>console.error('Referral attribution deferred to leaderboard'));
 await ensureReferralCode(uid).catch(()=>console.error('Referral reservation deferred to leaderboard'));
}
const otpCookie='cc_otp';
const challengeRef=(email:string)=>db().collection('emailOtpChallenges').doc(digest(email));
const cookieOptions={httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax' as const,path:'/',maxAge:600};
async function signIn(uid:string,response:NextResponse){
 const token=await auth().createCustomToken(uid);
 const r=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key='+encodeURIComponent(identityKey()),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,returnSecureToken:true}),cache:'no-store'});
 const result=await r.json() as {idToken?:string};
 if(!r.ok||!result.idToken)throw Error('Unable to establish Firebase session');
 const cookie=await auth().createSessionCookie(result.idToken,{expiresIn:5*24*60*60*1000});
 setSession(response,cookie);
}
export async function GET(request:NextRequest){
 const user=await session(request);if(!user)return errorResponse(401,'Sign in required');
 try{const doc=await db().collection('users').doc(user.uid).get();return NextResponse.json({user:{uid:user.uid,email:user.email,admin:user.admin,profile:ownProfileView(doc.data()),rulesOnboarding:rulesStatus(doc.data())}},{headers:safeHeaders})}
 catch{return errorResponse(503,'Account service unavailable')}
}
export async function POST(request:NextRequest){
 if(!sameOrigin(request))return errorResponse(403,'Untrusted request origin');
 if(!request.headers.get('content-type')?.includes('application/json')||Number(request.headers.get('content-length')||0)>8192)return errorResponse(400,'Invalid request');
 let raw:unknown;try{const reader=request.body?.getReader();if(!reader)return errorResponse(400,'Invalid JSON');const chunks:Uint8Array[]=[];let size=0;try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>8192){await reader.cancel();return errorResponse(400,'Invalid request')}chunks.push(value)}}finally{reader.releaseLock()}raw=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{return errorResponse(400,'Invalid JSON')}
 const action=(raw as {action?:string})?.action;
 if(action==='logout'){
  const cookie=request.cookies.get('cc_session')?.value,binding=request.cookies.get(PUSH_COOKIE)?.value;
  if(cookie){try{
   // Never allocate denylist entries for arbitrary unsigned cookie values.
   const identity=await auth().verifySessionCookie(cookie).catch(error=>{if(['auth/argument-error','auth/invalid-session-cookie','auth/session-cookie-expired'].includes((error as {code?:string}).code||''))return null;throw error});
   if(identity){if(binding)await revokePush(identity.uid,binding).catch(()=>console.error('Push logout cleanup failed'));await revokeSession(cookie)}
  }catch{return errorResponse(503,'Sign-out unavailable. Please retry')}}
  const r=NextResponse.json({ok:true},{headers:safeHeaders});clearSession(r);r.cookies.delete(otpCookie);r.cookies.delete(PUSH_COOKIE);r.cookies.delete(INTRO_COOKIE);r.cookies.delete('cc_intro_v4');r.cookies.delete('cc_referral');return r
 }
 if(action==='loginPassword'){
  const parsed=z.object({email:emailSchema,password:z.string().min(1).max(128)}).safeParse(raw);
  const limited=await authThrottle(request,'loginPassword',parsed.success?parsed.data.email:undefined);if(limited)return limited;
  if(!parsed.success||!allowedEmail(parsed.data.email))return errorResponse(401,'Invalid email or password');
  try{
   const response=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+encodeURIComponent(identityKey()),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:parsed.data.email,password:parsed.data.password,returnSecureToken:true}),cache:'no-store'});
   const result=await response.json() as {idToken?:string};
   if(!response.ok||!result.idToken)return errorResponse(401,'Invalid email or password');
   const decoded=await auth().verifyIdToken(result.idToken);
   const profile=await db().collection('users').doc(decoded.uid).get();
   if(!decoded.email_verified||!profile.exists||!['active','temporarily_suspended'].includes(resolveAccountModerationState(profile.data()!,Date.now()).status))return errorResponse(403,'Account unavailable or email not verified');
   const cookie=await auth().createSessionCookie(result.idToken,{expiresIn:5*24*60*60*1000});
   const reply=NextResponse.json({ok:true},{headers:safeHeaders});setSession(reply,cookie);reply.cookies.delete(REFERRAL_COOKIE);
   await persistIntroduction(decoded.uid,request.cookies.get(INTRO_COOKIE)?.value).catch(()=>console.warn('Intro progress unavailable'));
   if(!profile.data()?.referralCode||profile.data()?.referralLinkPending)await prepareInvites(decoded.uid);
   return reply;
  }catch{return errorResponse(503,'Sign-in unavailable')}
 }
 if(action==='requestOtp'){
  const limited=await authThrottle(request,'requestOtp');if(limited)return limited;
  const parsed=emailSchema.safeParse((raw as {email?:unknown}).email);
  if(!parsed.success||!allowedEmail(parsed.data))return errorResponse(400,'Enter a valid email address');
  const email=parsed.data;
  const purpose=(raw as {purpose?:unknown}).purpose??'register';
  if(purpose!=='register'&&purpose!=='reset')return errorResponse(400,'Invalid verification request');
  if(purpose==='register'&&process.env.OPEN_REGISTRATION_ENABLED!=='true')return errorResponse(403,'New account registration is not enabled on this deployment');
  try{
   const apiKey=process.env.RESEND_API_KEY, sender=process.env.RESEND_FROM_EMAIL;
   if(!apiKey||!sender)return errorResponse(503,'Email verification is not configured yet');
   const ref=challengeRef(email),now=Date.now(),code=String(randomInt(0,1000000)).padStart(6,'0'),nonce=randomBytes(20).toString('hex');
   const visit=purpose==='register'?captureVisit(request.cookies.get(REFERRAL_COOKIE)?.value):null;
   await db().runTransaction(async tx=>{
    const old=await tx.get(ref),data=old.data();
    if(data&&typeof data.lastSent==='number'&&now-data.lastSent<60000)throw Error('COOLDOWN');
    if(data&&typeof data.windowStart==='number'&&now-data.windowStart<3600000&&data.sends>=5)throw Error('LIMIT');
    if(visit)tx.set(visitDoc(visit),{registrationStartedAt:FieldValue.serverTimestamp()},{merge:true});
    tx.set(ref,{email,purpose,visit,codeHash:digest(email+':'+nonce+':'+code),nonce,expires:now+600000,lastSent:now,windowStart:data&&now-data.windowStart<3600000?data.windowStart:now,sends:data&&now-data.windowStart<3600000?data.sends+1:1,attempts:0,verified:false,used:false});
   });
   const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+apiKey},body:JSON.stringify({from:sender.includes('<')?sender:`${brand.name} <${sender}>`,to:[email],subject:'Your '+brand.name+' verification code',text:'Your '+brand.name+' verification code is '+code+'. It expires in 10 minutes. Do not share it.'}),cache:'no-store'});
   if(!r.ok){
    const failure=await r.json().catch(()=>null) as {name?:unknown;statusCode?:unknown}|null;
    const providerCode=typeof failure?.name==='string'?failure.name:'unknown';
    console.error('Resend OTP delivery rejected',{status:r.status,providerCode});
    // Do not erase a newer send or reset the email rate limit on provider errors.
    await db().runTransaction(async tx=>{
     if((await tx.get(ref)).data()?.nonce===nonce)tx.update(ref,{used:true,codeHash:FieldValue.delete()});
    });
    if(r.status===401||r.status===403)return errorResponse(502,'Email delivery is temporarily unavailable. Please try again later.');
    if(r.status===422)return errorResponse(502,'Email delivery could not be completed. Check your address and try again.');
    if(r.status===429)return errorResponse(503,'Email provider rate limit reached. Please try again later.');
    return errorResponse(502,'Email delivery failed. Please try again later.');
   }
   return NextResponse.json({ok:true,message:'A six-digit verification code was sent to your email.'},{headers:safeHeaders});
  }catch(e){if(e instanceof Error&&e.message==='COOLDOWN')return errorResponse(429,'Wait 60 seconds before requesting another code');if(e instanceof Error&&e.message==='LIMIT')return errorResponse(429,'Too many codes requested. Try again in one hour');return errorResponse(503,'Unable to send verification code')}
 }
 if(action==='verifyOtp'){
  const limited=await authThrottle(request,'verifyOtp');if(limited)return limited;
  const parsed=z.object({email:emailSchema,code:z.string().regex(/^\d{6}$/)}).safeParse(raw);
  if(!parsed.success||!allowedEmail(parsed.data.email))return errorResponse(400,'Enter your six-digit code');
  try{
   const email=parsed.data.email,ref=challengeRef(email),proof=randomBytes(32).toString('hex');
   const challenge=await db().runTransaction(async tx=>{
    const doc=await tx.get(ref),data=doc.data(),now=Date.now();
    if(!data||data.used||data.verified||data.expires<=now||data.attempts>=5)throw Error('INVALID');
    const expected=Buffer.from(data.codeHash,'hex'),actual=Buffer.from(digest(email+':'+data.nonce+':'+parsed.data.code),'hex');
    if(expected.length!==actual.length||!timingSafeEqual(expected,actual)){tx.update(ref,{attempts:FieldValue.increment(1)});return null}
    if(data.visit)tx.set(visitDoc(data.visit),{emailVerifiedAt:FieldValue.serverTimestamp()},{merge:true});
    tx.update(ref,{verified:true,codeHash:FieldValue.delete(),proofHash:digest(proof),proofExpires:now+600000});return {purpose:data.purpose};
   });
   if(!challenge)return errorResponse(400,'Incorrect code. Please try again');
   const existing=await auth().getUserByEmail(email).catch(e=>{if((e as {code?:string}).code==='auth/user-not-found')return null;throw e});
   const profile=existing?await db().collection('users').doc(existing.uid).get():null;
   const needsProfile=!existing||!profile?.exists;
   // Only disclose the next step after the caller demonstrates mailbox control.
   if(challenge.purpose==='register'&&!needsProfile)return errorResponse(409,'Email verified. This account already exists. Sign in or reset your password.');
   if(challenge.purpose==='reset'&&needsProfile)return errorResponse(400,'Email verified. Create an account before resetting a password.');
   const response=NextResponse.json({ok:true,needsProfile,email,bvmEmail:Boolean(bvmMailbox(email))},{headers:safeHeaders});
   response.cookies.set(otpCookie,proof,cookieOptions);
   return response;
  }catch(error){return error instanceof Error&&error.message==='INVALID'?errorResponse(400,'Code expired or already used, or attempt limit reached. Request a new code.'):errorResponse(503,'Verification unavailable. Please request a new code.')}
 }
 if(action==='finishOtp'){
  const limited=await authThrottle(request,'finishOtp');if(limited)return limited;
  const parsed=z.object({email:emailSchema,password:passwordSchema,profile:profileSchema.optional()}).safeParse(raw);
  if(!parsed.success)return errorResponse(400,'Please complete all required details');
  const details=parsed.data.profile?.campus;
  if(details&&!validateCourses(details,parsed.data.email))return errorResponse(400,'Choose a valid programme and entry year for this email.');
  if(parsed.data.profile&&isReservedHandle(parsed.data.profile.handle))return errorResponse(409,'Username not available');
  const email=parsed.data.email,proof=request.cookies.get(otpCookie)?.value;
  if(!proof||!allowedEmail(email))return errorResponse(403,'Verify your email first');
  try{
   const ref=challengeRef(email);
   const claimed=await db().runTransaction(async tx=>{const data=(await tx.get(ref)).data();if(!data||!data.verified||data.used||data.proofExpires<=Date.now()||data.proofHash!==digest(proof))return 'expired' as const;
    if((data.purpose==='register'&&!parsed.data.profile)||(data.purpose==='reset'&&parsed.data.profile))return 'invalid' as const;
    if(parsed.data.profile&&(await tx.get(db().collection('handles').doc(parsed.data.profile.handle))).exists)return 'taken' as const;
    tx.update(ref,{used:true,proofHash:FieldValue.delete()});return {visit:data.visit??null}});
   if(claimed==='taken')return errorResponse(409,'Username already taken. Choose another');
   if(typeof claimed==='string')return errorResponse(403,'Verification expired. Request a new code');
   let user=await auth().getUserByEmail(email).catch(e=>{if((e as {code?:string}).code==='auth/user-not-found')return null;throw e});
   const existingProfile=user?await db().collection('users').doc(user.uid).get():null;
   if(user?.disabled||(existingProfile?.exists&&!['active','temporarily_suspended'].includes(resolveAccountModerationState(existingProfile.data()!,Date.now()).status)))return errorResponse(403,'Account unavailable');
   if(existingProfile?.exists&&parsed.data.profile)return errorResponse(409,'Account already exists. Sign in');
   if(!existingProfile?.exists){
    // Explicitly activate public registration only on an isolated or approved deployment.
    if(process.env.OPEN_REGISTRATION_ENABLED!=='true')return errorResponse(403,'New account registration is not enabled on this deployment');
    if(!parsed.data.profile)return errorResponse(400,'Complete your profile first');
    const p=parsed.data.profile,mailbox=bvmMailbox(email);
    const fresh=!user;
    if(!user)user=await auth().createUser({email,emailVerified:true,disabled:false,password:parsed.data.password});
    else await auth().updateUser(user.uid,{emailVerified:true,password:parsed.data.password});
    try{
     await db().runTransaction(async tx=>{
      const handle=db().collection('handles').doc(p.handle),profile=db().collection('users').doc(user!.uid);
      if((await tx.get(handle)).exists)throw Error('HANDLE_TAKEN');
      if((await tx.get(profile)).exists)throw Error('PROFILE_EXISTS');
      const referral=await registrationFields(tx,email,fresh,claimed.visit);
      tx.create(handle,{uid:user!.uid});
      tx.create(profile,{...referral,rulesOnboarding:{version:RULES_VERSION,next:0},emailVerifiedAt:FieldValue.serverTimestamp(),uid:user!.uid,email,handle:p.handle,name:p.name,...campusFields(details??initialCampusDetails(email),email),enrollmentNumber:mailbox?email.split('@')[0]:'',privacy:'campus',bio:'',emailYear:mailbox?.year??null,emailBranchCode:mailbox?.code??null,verifiedInstitutionalEmail:Boolean(mailbox),acceptTerms:true,acknowledgePrivacy:true,consentAt:FieldValue.serverTimestamp(),createdAt:FieldValue.serverTimestamp()});
     });
    }catch(e){if(e instanceof Error&&e.message==='HANDLE_TAKEN')return errorResponse(409,'Username was just taken. Restart email verification and choose another');if(e instanceof Error&&e.message==='PROFILE_EXISTS')return errorResponse(409,'Account already exists. Sign in');throw e}
   }else if(user)await auth().updateUser(user.uid,{emailVerified:true,password:parsed.data.password});
   if(!user)throw Error('User creation failed');
   await auth().revokeRefreshTokens(user.uid);
   const response=NextResponse.json({ok:true,registered:!existingProfile?.exists},{headers:safeHeaders});
   await signIn(user.uid,response);
   response.cookies.delete(otpCookie);
   response.cookies.delete(REFERRAL_COOKIE);
   await persistIntroduction(user.uid,request.cookies.get(INTRO_COOKIE)?.value).catch(()=>console.warn('Intro progress unavailable'));
   if(!existingProfile?.exists||existingProfile.data()?.referralLinkPending)await prepareInvites(user.uid);
   return response;
  }catch{return errorResponse(503,'Unable to complete sign-in. Please retry')}
 }
 return errorResponse(400,'Unsupported action');
}
