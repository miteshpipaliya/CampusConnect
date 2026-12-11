import {NextRequest,NextResponse} from 'next/server';
import {verifiedSession,errorResponse,safeHeaders} from '@/lib/server/session';
export const runtime='nodejs';
export async function GET(req:NextRequest){
 const identity=await verifiedSession(req.cookies.get('cc_session')?.value);
 if(!identity)return errorResponse(401,'Sign in required');
 const state=identity.moderation;
 return NextResponse.json({status:state.status,serverNow:Date.now(),suspensionEndsAt:state.status==='temporarily_suspended'?state.endsAt:null,publicReason:state.status==='temporarily_suspended'?state.publicReason:null},{headers:safeHeaders});
}
