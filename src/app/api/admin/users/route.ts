import {NextRequest,NextResponse} from 'next/server';
import {FieldPath} from 'firebase-admin/firestore';
import {guard} from '@/lib/server/guard';
import {auth,db} from '@/lib/server/services';
import {errorResponse,safeHeaders} from '@/lib/server/session';
import {resolveAccountModerationState,timestampMillis} from '@/lib/core/account-moderation';
export const runtime='nodejs';
export async function GET(req:NextRequest){
 const checked=await guard(req,{admin:true,rateLimit:{key:'admin-users:{uid}',limit:120,windowSec:60}});if(!checked.ok)return checked.response;
 const q=req.nextUrl.searchParams.get('q')?.trim()||'',cursor=req.nextUrl.searchParams.get('cursor');
 if(q.length>254||cursor&&(cursor.length>128||cursor.includes('/')))return errorResponse(400,'Invalid search');
 try{
  const ref=db().collection('users');let docs:FirebaseFirestore.DocumentSnapshot[];
  if(q){
   let uid=q;
   if(q.includes('@')){const user=await auth().getUserByEmail(q.toLowerCase()).catch(e=>{if(e.code==='auth/user-not-found')return null;throw e});uid=user?.uid||''}
   else if(!q.includes('/')){const handle=await db().collection('handles').doc(q.toLowerCase()).get();if(handle.exists)uid=String(handle.data()?.uid||'')}
   docs=uid&&!uid.includes('/')?[await ref.doc(uid).get()]:[];
  }else{let query=ref.orderBy(FieldPath.documentId());if(cursor)query=query.startAfter(cursor);docs=(await query.limit(25).get()).docs}
  const items=docs.filter(d=>d.exists).map(d=>{const p=d.data()!;return {uid:d.id,name:String(p.name||''),handle:String(p.handle||''),email:String(p.email||''),createdAt:timestampMillis(p.createdAt),status:resolveAccountModerationState(p,Date.now()).status,protected:d.id===process.env.ADMIN_OWNER_UID}});
  return NextResponse.json({items,nextCursor:!q&&docs.length===25?docs.at(-1)?.id:null},{headers:safeHeaders});
 }catch{return errorResponse(503,'User directory unavailable')}
}
