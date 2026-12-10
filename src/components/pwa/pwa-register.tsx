'use client';
import {UpdateToast} from './update-toast';
import {useEffect,useRef,useState} from 'react';
function mediaOrDialogBusy(){
 return Array.from(document.querySelectorAll('audio,video')).some(el=>el instanceof HTMLMediaElement&&!el.paused&&!el.ended)||Array.from(document.querySelectorAll<HTMLInputElement>('input[type=file]')).some(el=>Boolean(el.files?.length))||Boolean(document.querySelector('dialog[open],[aria-modal=true]'));
}
export function PwaRegister({version}:{version:string}){
 const [latest,setLatest]=useState<string|null>(null);
 const [later,setLater]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const registration=useRef<ServiceWorkerRegistration|null>(null);
 useEffect(()=>{
  if(process.env.NODE_ENV!=='production')return;
  let live=true,lastCheck=0,checking=false;
  const sw='serviceWorker'in navigator?navigator.serviceWorker:null;
  async function check(force=false){
   if(!live||checking||!navigator.onLine||document.visibilityState!=='visible'||(!force&&Date.now()-lastCheck<60000))return;
   checking=true;lastCheck=Date.now();
   try{
    const response=await fetch('/api/version',{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(8000)});
    if(response.ok){const data:unknown=await response.json();if(live&&data&&typeof data==='object'&&'version'in data&&typeof data.version==='string'&&data.version)setLatest(data.version===version?null:data.version)}
   }catch{/* Retry at the next foreground check. */}
   finally{checking=false}
   // Worker lifecycle is independent of the version of the page being displayed.
   try{await registration.current?.update()}catch{}
  }
  const foreground=()=>{void check()};
  const start=async()=>{
   // Do not let slow or blocked worker registration delay the page-version check.
   void check(true);
   if(sw)try{const reg=await sw.register('/sw.js',{scope:'/',updateViaCache:'none'});if(live)registration.current=reg}catch{/* Optional PWA; page updates still work. */}
  };
  if(document.readyState==='complete')void start();else window.addEventListener('load',start,{once:true});
  document.addEventListener('visibilitychange',foreground);window.addEventListener('online',foreground);window.addEventListener('pageshow',foreground);
  const interval=window.setInterval(foreground,15*60*1000);
  return()=>{live=false;registration.current=null;clearInterval(interval);window.removeEventListener('load',start);document.removeEventListener('visibilitychange',foreground);window.removeEventListener('online',foreground);window.removeEventListener('pageshow',foreground)};
 },[version]);
 const update=()=>{
  // Only an explicit confirmation can reload this page; never reload other clients.
  if(busy)return;
  if(mediaOrDialogBusy()){setMessage('Finish your media, upload or open dialog before updating.');return}
  if(!navigator.onLine){setMessage('You are offline. Reconnect to update CampusConnect.');return}
  setBusy(true);setMessage('Refreshing CampusConnect…');
  // The worker may safely defer activation when other windows are open.
  // Navigation is network-first even under the previous worker, so do not wait
  // for controllerchange, worker replies, or other tabs before refreshing.
  try{const worker=registration.current?.waiting;if(worker?.state==='installed')worker.postMessage({type:'SKIP_WAITING'})}catch{/* Best effort only. */}
  location.reload();
 };
 // A waiting worker alone is not evidence of an outdated page. Once the page
 // matches /api/version, do not show the same update again.
 if(later||!latest)return null;
 return <UpdateToast onRefresh={update} onLater={()=>setLater(true)} busy={busy} message={message}/>;
}
