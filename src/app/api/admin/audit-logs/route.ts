import {NextRequest,NextResponse} from 'next/server';
import {guard} from '@/lib/server/guard';
import {db} from '@/lib/server/services';
import {errorResponse,safeHeaders} from '@/lib/server/session';
import {timestampMillis} from '@/lib/core/account-moderation';
export const runtime='nodejs';
export async function GET(req:NextRequest){
 const checked=await guard(req,{admin:true,rateLimit:{key:'admin-logs:{uid}',limit:60,windowSec:60}});if(!checked.ok)return checked.response;
 try{const ref=db().collection('adminLog'),cursor=req.nextUrl.searchParams.get('cursor');let q=ref.orderBy('createdAt','desc');if(cursor){if(cursor.length>128||cursor.includes('/'))return errorResponse(400,'Invalid cursor');const d=await ref.doc(cursor).get();if(!d.exists)return errorResponse(400,'Invalid cursor');q=q.startAfter(d)}
 const snap=await q.limit(25).get();return NextResponse.json({items:snap.docs.map(d=>{const p=d.data();return {id:d.id,action:String(p.action||''),targetId:String(p.targetId||''),createdAt:timestampMillis(p.createdAt)}}),nextCursor:snap.size===25?snap.docs.at(-1)?.id:null},{headers:safeHeaders})}catch{return errorResponse(503,'Audit logs unavailable')}
}
