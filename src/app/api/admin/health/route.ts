import {NextRequest,NextResponse} from 'next/server';
import {guard} from '@/lib/server/guard';
import {auth,db,storage} from '@/lib/server/services';
import {ListObjectsV2Command} from '@aws-sdk/client-s3';
import {safeHeaders} from '@/lib/server/session';
export const runtime='nodejs';
type Probe={service:string;status:string;latencyMs:number|null};
let cached:{at:number;items:Probe[]}|null=null,inflight:Promise<Probe[]>|null=null;
async function check(service:string,task:()=>Promise<unknown>):Promise<Probe>{
 const start=Date.now();let timer:ReturnType<typeof setTimeout>|undefined;
 try{await Promise.race([Promise.resolve().then(task),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('timeout')),5000)})]);return {service,status:'Healthy',latencyMs:Date.now()-start}}
 catch{return {service,status:'Unavailable',latencyMs:Date.now()-start}}finally{if(timer)clearTimeout(timer)}
}
async function probe(){return Promise.all([check('Firebase Authentication',()=>auth().getUser('health-probe').catch(e=>{if(e.code!=='auth/user-not-found')throw e})),check('Firestore',()=>db().collection('_health').limit(1).get()),check('Cloudflare R2',async()=>{const {client,Bucket}=storage();await client.send(new ListObjectsV2Command({Bucket,MaxKeys:1}),{abortSignal:AbortSignal.timeout(5000)})}),...['Stream Chat','Resend','Firebase Cloud Messaging','Cron'].map(service=>Promise.resolve({service,status:'Not verified',latencyMs:null}))])}
export async function GET(req:NextRequest){
 const checked=await guard(req,{admin:true,rateLimit:{key:'admin-health:{uid}',limit:30,windowSec:60}});if(!checked.ok)return checked.response;
 if(!cached||Date.now()-cached.at>=30000){if(!inflight)inflight=probe().then(items=>{cached={at:Date.now(),items};return items}).finally(()=>{inflight=null});await inflight}
 return NextResponse.json({items:cached?.items||[],checkedAt:cached?.at||null},{headers:safeHeaders});
}
