'use client';
import {notifySessionChange} from '@/lib/client/live-updates';
import {clearPwaDevice} from '@/lib/client/pwa-device';
import {useQueryClient} from '@tanstack/react-query';
import {useState} from 'react';
export function SessionActions(){
 const queryClient=useQueryClient();
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function logout(mode:'device'|'everywhere'){
  setBusy(true);setError('');
  try{
   const r=await fetch(mode==='everywhere'?'/api/account/sessions':'/api/auth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(mode==='everywhere'?{}:{action:'logout'}),cache:'no-store'});
   const d=await r.json();if(!r.ok)throw Error(d.error||'Sign-out failed');
   notifySessionChange();queryClient.clear();await clearPwaDevice();
   window.location.assign('/login');
  }catch(e){setError(e instanceof Error?e.message:'Sign-out failed');setBusy(false)}
 }
 return <section style={{padding:20,display:'grid',gap:12}}><h2>Sign out</h2><button type="button" disabled={busy} onClick={()=>void logout('device')}>Sign out of this device</button><button type="button" disabled={busy} onClick={()=>void logout('everywhere')}>Sign out of all devices</button>
 {error&&<p role="alert">{error}</p>}</section>;
}
