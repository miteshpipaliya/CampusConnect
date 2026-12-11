import {NextRequest,NextResponse} from 'next/server';
import {guard} from '@/lib/server/guard';
import {safeHeaders} from '@/lib/server/session';
export async function GET(req:NextRequest){
 const checked=await guard(req,{admin:true,rateLimit:{key:'admin-settings:{uid}',limit:60,windowSec:60}});if(!checked.ok)return checked.response;
 return NextResponse.json({registrationEnabled:process.env.OPEN_REGISTRATION_ENABLED==='true',ownerVerified:true,directStreamTokensEnabled:process.env.STREAM_CLIENT_TOKENS_ENABLED==='true',environment:process.env.VERCEL_ENV||process.env.NODE_ENV,version:process.env.VERCEL_GIT_COMMIT_SHA||null,defaultSuspensionHours:24},{headers:safeHeaders});
}
