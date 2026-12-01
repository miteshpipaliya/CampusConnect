'use client';
import {UpdateToast} from './update-toast';
import {useEffect,useRef,useState} from 'react';
export function PwaRegister({version}:{version:string}){
 const [waiting,setWaiting]=useState<ServiceWorker|null>(null),[latest,setLatest]=useState<string|null>(null);
 const [later,setLater]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const accepted=useRef(false),refreshing=useRef(false),timeout=useRef<ReturnType<typeof setTimeout>|null>(null);
 useEffect(()=>{
  if(process.env.NODE_ENV!=='production')return;
  let live=true,registration:ServiceWorkerRegistration|undefined,lastCheck=0,checking=false;
  let observed:ServiceWorker|null=null;
  const sw='serviceWorker'in navigator?navigator.serviceWorker:null;
  const reload=()=>{if(accepted.current&&!refreshing.current){refreshing.current=true;location.reload()}};
  const inspect=()=>{if(live&&registration?.waiting&&sw?.controller)setWaiting(registration.waiting)};
  const found=()=>{observed?.removeEventListener('statechange',inspect);observed=registration?.installing??null;observed?.addEventListener('statechange',inspect);inspect()};
  const workerMessage=(event:MessageEvent)=>{if(event.data?.type==='CC_UPDATE_DEFERRED'&&accepted.current){accepted.current=false;if(timeout.current)clearTimeout(timeout.current);setBusy(false);setMessage('Close other CampusConnect windows, finish your work, then try again.')}};
  async function check(force=false){
   if(!live||checking||!navigator.onLine||document.visibilityState!=='visible'||(!force&&Date.now()-lastCheck<60000))return;
   checking=true;lastCheck=Date.now();
   try{
    const response=await fetch('/api/version',{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(8000)});
    if(response.ok){const data:unknown=await response.json();if(live&&data&&typeof data==='object'&&'version'in data&&typeof data.version==='string')setLatest(data.version===version?null:data.version)}
   }catch{/* Offline or unavailable; retry at the next foreground check. */}
   try{await registration?.update();inspect()}catch{}
   checking=false;
  }
  const foreground=()=>{void check()};
  const start=async()=>{
   if(sw)try{registration=await sw.register('/sw.js',{scope:'/',updateViaCache:'none'});if(!live)return;registration.addEventListener('updatefound',found);found()}catch{/* Optional PWA; version checking still works. */}
   if(live)void check(true);
  };
  sw?.addEventListener('controllerchange',reload);sw?.addEventListener('message',workerMessage);
  if(document.readyState==='complete')void start();else window.addEventListener('load',start,{once:true});
  document.addEventListener('visibilitychange',foreground);window.addEventListener('online',foreground);window.addEventListener('pageshow',foreground);
  const interval=window.setInterval(foreground,15*60*1000);
  return()=>{live=false;clearInterval(interval);if(timeout.current)clearTimeout(timeout.current);window.removeEventListener('load',start);document.removeEventListener('visibilitychange',foreground);window.removeEventListener('online',foreground);window.removeEventListener('pageshow',foreground);sw?.removeEventListener('controllerchange',reload);sw?.removeEventListener('message',workerMessage);registration?.removeEventListener('updatefound',found);observed?.removeEventListener('statechange',inspect)};
 },[version]);
 const update=()=>{
  // Never reload on a timer, background event or another tab's activation.
  if(Array.from(document.querySelectorAll('audio,video')).some(el=>el instanceof HTMLMediaElement&&!el.paused&&!el.ended)||Array.from(document.querySelectorAll<HTMLInputElement>('input[type=file]')).some(el=>Boolean(el.files?.length))||document.querySelector('dialog[open],[aria-modal=true]')){setMessage('Finish your media, upload or open dialog before updating.');return}
  if(!window.confirm('Update CampusConnect now? Finish and save any messages, uploads or unsaved changes first.'))return;
  if(!waiting||waiting.state!=='installed'){location.reload();return}
  setBusy(true);setMessage('Preparing update…');accepted.current=true;
  timeout.current=setTimeout(()=>{accepted.current=false;setBusy(false);setMessage('The update is still waiting. Close other CampusConnect windows and reopen, or try again.')},12000);
  try{waiting.postMessage({type:'SKIP_WAITING'})}catch{accepted.current=false;clearTimeout(timeout.current);setBusy(false);setMessage('Close and reopen CampusConnect to update.')}
 };
 if(later||(!waiting&&!latest))return null;
 return <UpdateToast onRefresh={update} onLater={()=>setLater(true)} busy={busy} message={message}/>;
}
