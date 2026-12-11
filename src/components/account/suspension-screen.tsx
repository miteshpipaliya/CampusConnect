'use client';
import {ShieldAlert} from 'lucide-react';
import {remainingHours} from '@/lib/core/account-moderation';
export function SuspensionScreen({suspensionEndsAt,serverNow,publicReason,onLogout,error}:{suspensionEndsAt:number;serverNow:number;publicReason:string;onLogout:()=>void;error:string}){
 const hours=remainingHours(suspensionEndsAt,serverNow);
 return <main style={{minHeight:'100dvh',display:'grid',placeItems:'center',padding:24,background:'#0d0d14',color:'#f8f8fa'}}><section aria-labelledby="restriction-heading" style={{width:'min(100%,480px)',border:'1px solid #383340',borderRadius:18,padding:28,background:'#191925'}}><ShieldAlert color="#e3b66b" size={36}/><h1 id="restriction-heading">Your account has been temporarily suspended</h1><p>Access will be restored automatically when your suspension ends, after the server confirms your account is active.</p><p>Reason: {publicReason||'Community guideline violation'}</p><div aria-live="polite"><small>Time remaining</small><h2>{hours?hours+' '+(hours===1?'Hour':'Hours'):'Checking account status'}</h2></div><button type="button" onClick={onLogout}>Sign out</button>{error&&<p role="alert">{error}</p>}</section></main>
}
