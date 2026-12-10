'use client';
import {clearPwaDevice} from '@/lib/client/pwa-device';
import {useQueryClient} from '@tanstack/react-query';
import {useState} from 'react';
export function SessionActions(){
 const queryClient=useQueryClient();
 const [error,setError]=useState(''),[busy,setBusy]=useState(false),[confirmReplay,setConfirmReplay]=useState(false);
 async function logout(mode:'device'|'everywhere'|'replay'){
  setBusy(true);setError('');
  try{
   const r=await fetch(mode==='everywhere'?'/api/account/sessions':'/api/auth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(mode==='everywhere'?{}:{action:mode==='replay'?'replayOnboarding':'logout'}),cache:'no-store'});
   const d=await r.json();if(!r.ok)throw Error(d.error||'Sign-out failed');
   queryClient.clear();await clearPwaDevice();
   window.location.assign(mode==='replay'?'/':'/login');
  }catch(e){setError(e instanceof Error?e.message:'Sign-out failed');setBusy(false)}
 }
 return <section style={{padding:20,display:'grid',gap:12}}><h2>Sign out</h2><button type="button" disabled={busy} onClick={()=>void logout('device')}>Sign out of this device</button><button type="button" disabled={busy} onClick={()=>void logout('everywhere')}>Sign out of all devices</button>
 <h3>Replay campus onboarding</h3><p>Reset your welcome, rules and referral audio progress and sign out of this device. Your account, posts, Reels, messages and referral rewards are kept. After the welcome audio, use email verification to sign in again.</p>
 {confirmReplay?<div style={{display:'grid',gap:8}}><p>Replay all recordings from the beginning?</p><button type="button" disabled={busy} onClick={()=>void logout('replay')}>Confirm replay and sign out</button><button type="button" disabled={busy} onClick={()=>setConfirmReplay(false)}>Cancel</button></div>:<button type="button" disabled={busy} onClick={()=>setConfirmReplay(true)}>Replay onboarding</button>}
 {error&&<p role="alert">{error}</p>}</section>;
}
