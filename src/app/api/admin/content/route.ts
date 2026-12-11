import {NextRequest,NextResponse} from 'next/server';
import {guard} from '@/lib/server/guard';
import {db} from '@/lib/server/services';
import {errorResponse,safeHeaders} from '@/lib/server/session';
import {timestampMillis} from '@/lib/core/account-moderation';
export const runtime='nodejs';
export async function GET(req:NextRequest){
 const checked=await guard(req,{admin:true,rateLimit:{key:'admin-content:{uid}',limit:60,windowSec:60}});if(!checked.ok)return checked.response;
 const kind=req.nextUrl.searchParams.get('kind')||'posts',cursor=req.nextUrl.searchParams.get('cursor');
 if(!['posts','stories'].includes(kind)||cursor&&(cursor.length>128||cursor.includes('/')))return errorResponse(400,'Invalid query');
 try{const ref=db().collection(kind);let q=ref.orderBy('createdAt','desc');if(cursor){const d=await ref.doc(cursor).get();if(!d.exists)return errorResponse(400,'Invalid cursor');q=q.startAfter(d)}
 const snap=await q.limit(25).get();return NextResponse.json({items:snap.docs.map(d=>{const p=d.data();return {id:d.id,authorUid:String(p.authorUid||''),type:kind==='stories'?'story':p.type==='reel'?'reel':'post',createdAt:timestampMillis(p.createdAt),removed:Boolean(p.deletedAt)}}),nextCursor:snap.size===25?snap.docs.at(-1)?.id:null},{headers:safeHeaders})}catch{return errorResponse(503,'Content index unavailable')}
}
