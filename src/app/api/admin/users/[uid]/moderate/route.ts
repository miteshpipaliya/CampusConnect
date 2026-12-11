import {NextRequest,NextResponse} from 'next/server';
import {Timestamp} from 'firebase-admin/firestore';
import {z} from 'zod';
import {guard,parsedInput} from '@/lib/server/guard';
import {db} from '@/lib/server/services';
import {errorResponse,safeHeaders} from '@/lib/server/session';
import {resolveAccountModerationState} from '@/lib/core/account-moderation';
export const runtime='nodejs';
const schema=z.object({action:z.enum(['suspend','extend','unsuspend','ban','unban']),reason:z.string().trim().min(3).max(500),hours:z.number().int().min(1).max(720).optional(),requestId:z.string().uuid(),confirm:z.literal(true)}).strict();
export async function POST(req:NextRequest,{params}:{params:Promise<{uid:string}>}){
 const checked=await guard(req,{admin:true,write:true,schema,rateLimit:{key:'admin-user-moderation:{uid}',limit:30,windowSec:3600}});if(!checked.ok)return checked.response;
 const {uid}=await params;
 if(!uid||uid.length>128||uid.includes('/'))return errorResponse(400,'Invalid account');
 if(uid===checked.user.uid||uid===process.env.ADMIN_OWNER_UID)return errorResponse(403,'Protected owner account');
 if(Date.now()/1000-checked.user.authTime>900)return errorResponse(403,'Sign in again before moderating accounts');
 // Do not activate new restrictions while independently usable direct chat tokens are enabled.
 if(process.env.STREAM_CLIENT_TOKENS_ENABLED==='true')return errorResponse(409,'Disable direct Stream tokens and verify existing token expiry before moderation');
 const input=parsedInput<z.infer<typeof schema>>(checked);
 const store=db(),ref=store.collection('users').doc(uid),log=store.collection('moderationActions').doc(input.requestId);
 try{
 const result=await store.runTransaction(async tx=>{
  const [user,prior]=await Promise.all([tx.get(ref),tx.get(log)]);
  if(prior.exists)return prior.data()?.targetUid===uid&&prior.data()?.actorUid===checked.user.uid&&prior.data()?.actionType===input.action?'duplicate':'conflict';
  if(!user.exists)return 'missing';
  const profile=user.data()!,now=Date.now(),state=resolveAccountModerationState(profile,now);
  if(profile.deletedAt||profile.suspendedAt||state.status==='unavailable')return 'conflict';
  const temporary=input.action==='suspend'||input.action==='extend';
  if(temporary&&!input.hours)return 'invalid';
  if(input.action==='suspend'&&state.status!=='active'||input.action==='extend'&&state.status!=='temporarily_suspended'||input.action==='unsuspend'&&state.status!=='temporarily_suspended'||input.action==='ban'&&state.status!=='active'||input.action==='unban'&&state.status!=='permanently_banned')return 'conflict';
  const status=temporary?'temporary':input.action==='ban'?'permanent':'none';
  const end=temporary?Timestamp.fromMillis((input.action==='extend'&&state.status==='temporarily_suspended'?state.endsAt:now)+input.hours!*3600000):null;
  const createdAt=Timestamp.fromMillis(now);
  const record={targetUid:uid,actorUid:checked.user.uid,actionType:input.action,publicReason:input.reason,createdAt,endsAt:end,previousStatus:state.status,resultingStatus:status,providerSyncStatus:'not-verified'};
  tx.update(ref,{moderation:{status,actionId:input.requestId,startedAt:createdAt,endsAt:end,publicReason:input.reason,updatedAt:createdAt,version:1}});
  tx.create(log,record);
  tx.create(store.collection('adminLog').doc(input.requestId),{actorUid:checked.user.uid,targetId:uid,targetType:'user',action:input.action,reason:input.reason,createdAt,providerSyncStatus:'not-verified'});
  return 'ok';
 });
 if(result==='missing')return errorResponse(404,'Account not found');
 if(result==='invalid')return errorResponse(400,'Duration required');
 if(result==='conflict')return errorResponse(409,'Account state or request conflicts');
 return NextResponse.json({ok:true,duplicate:result==='duplicate',providerSyncStatus:'not-verified'},{headers:safeHeaders});
 }catch{return errorResponse(503,'Moderation unavailable')}
}
