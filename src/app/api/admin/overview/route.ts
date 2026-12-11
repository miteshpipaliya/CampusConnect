import {NextRequest,NextResponse} from 'next/server';
import {Timestamp} from 'firebase-admin/firestore';
import {guard} from '@/lib/server/guard';
import {db} from '@/lib/server/services';
import {safeHeaders} from '@/lib/server/session';
export const runtime='nodejs';
export async function GET(req:NextRequest){
 const checked=await guard(req,{admin:true,rateLimit:{key:'admin-overview:{uid}',limit:60,windowSec:60}});if(!checked.ok)return checked.response;
 const store=db(),now=Date.now(),start=Timestamp.fromMillis(Math.floor((now+19800000)/86400000)*86400000-19800000);
 const queries={profiles:store.collection('users'),registrationsToday:store.collection('users').where('createdAt','>=',start),contentRecords:store.collection('posts'),reels:store.collection('posts').where('type','==','reel'),openReports:store.collection('reports').where('status','==','open'),temporaryRestrictions:store.collection('users').where('moderation.status','==','temporary').where('moderation.endsAt','>',Timestamp.fromMillis(now))};
 const metrics=Object.fromEntries(await Promise.all(Object.entries(queries).map(async([key,q])=>[key,await q.count().get().then(x=>x.data().count).catch(()=>null)])));
 return NextResponse.json({metrics,timezone:'Asia/Kolkata',refreshedAt:now},{headers:safeHeaders});
}
