'use client';
import {useEffect,useRef,useState} from 'react';
import {Download,Share2,MonitorSmartphone,X,Copy} from 'lucide-react';
import {isStandalone} from '@/lib/client/pwa-device';
import {installPlatform,installSteps,type InstallPlatform} from '@/lib/client/pwa-install-device';
type InstallEvent=Event&{prompt:()=>Promise<void>;userChoice:Promise<{outcome:'accepted'|'dismissed'}>};
let deferred:InstallEvent|null=null;
let installedThisSession=false;
const changed=()=>window.dispatchEvent(new Event('cc-install-ready'));
export function InstallCapture(){
 useEffect(()=>{
  const capture=(event:Event)=>{event.preventDefault();deferred=event as InstallEvent;installedThisSession=false;changed()};
  const installed=()=>{deferred=null;installedThisSession=true;changed()};
  window.addEventListener('beforeinstallprompt',capture);
  window.addEventListener('appinstalled',installed);
  return()=>{window.removeEventListener('beforeinstallprompt',capture);window.removeEventListener('appinstalled',installed)};
 },[]);
 return null;
}
export function InstallPrompt({row=false,variant='default'}:{row?:boolean;variant?:'default'|'sidebar'|'icon'}){
 const persistent=row||variant!=='default';
 const [ready,setReady]=useState(false),[native,setNative]=useState(false),[standalone,setStandalone]=useState(false);
 const [platform,setPlatform]=useState<InstallPlatform>('desktop'),[dismissed,setDismissed]=useState(false);
 const [busy,setBusy]=useState(false),[help,setHelp]=useState(false),[message,setMessage]=useState(''),[url,setUrl]=useState('');
 const dialog=useRef<HTMLDialogElement>(null),trigger=useRef<HTMLButtonElement>(null);
 useEffect(()=>{
  const media=window.matchMedia('(display-mode: standalone)');
  const refresh=()=>{setStandalone(isStandalone()||installedThisSession);setNative(Boolean(deferred));setReady(true)};
  setPlatform(installPlatform(navigator.userAgent,navigator.platform,navigator.maxTouchPoints));
  setUrl(location.origin+'/');
  try{setDismissed(Date.now()-Number(localStorage.getItem('cc-install-dismissed')||0)<14*86400000)}catch{}
  refresh();window.addEventListener('cc-install-ready',refresh);window.addEventListener('pageshow',refresh);
  media.addEventListener('change',refresh);
  return()=>{window.removeEventListener('cc-install-ready',refresh);window.removeEventListener('pageshow',refresh);media.removeEventListener('change',refresh)};
 },[]);
 useEffect(()=>{const d=dialog.current;if(help&&d&&!d.open)d.showModal();else if(!help&&d?.open)d.close()},[help]);
 const dismiss=()=>{setDismissed(true);try{localStorage.setItem('cc-install-dismissed',String(Date.now()))}catch{}};
 const close=()=>{dialog.current?.close();setHelp(false);trigger.current?.focus()};
 async function install(){
  if(busy)return;
  setMessage('');
  if(!deferred){setHelp(true);return}
  const event=deferred;deferred=null;changed();setBusy(true);
  try{
   // Call prompt directly in the click gesture, before any await.
   await event.prompt();
   const choice=await event.userChoice;
   if(choice.outcome==='dismissed'){if(!persistent)dismiss();else {setMessage('Installation was cancelled. You can try using your browser menu.');setHelp(true)}}
   else if(!installedThisSession){setMessage('Complete installation in your browser, then look for CampusConnect on your home screen or app list.');setHelp(true)}
  }catch{setMessage('The browser could not open the installation prompt. Use the steps below.');setHelp(true)}
  finally{setBusy(false)}
 }
 async function copy(){try{await navigator.clipboard.writeText(url);setMessage('Link copied.')}catch{setMessage('Select and copy the link below.')}} 
 if(!ready||standalone||(!persistent&&(dismissed||(!native&&platform!=='ios'&&!busy&&!help))))return null;
 return <div className={variant==='sidebar'?'cc-install-sidebar':variant==='icon'?'cc-install-icon':row?'cc-pwa-install-row':'cc-pwa-install'}>
  <button ref={trigger} className={variant==='sidebar'?'cc-nav-item cc-install-nav-trigger':variant==='icon'?'cc-install-icon-trigger':'cc-pwa-install-trigger'} type="button" aria-label="Install CampusConnect" title="Install CampusConnect" disabled={busy} onClick={()=>void install()}>{variant==='sidebar'?<><i className="cc-nav-icon"><Download size={24} aria-hidden="true"/></i><span className="cc-nav-label">{busy?'Opening installer…':'Install App'}</span></>:variant==='icon'?<Download size={23} aria-hidden="true"/>:<><Download size={19} aria-hidden="true"/>{busy?'Opening installer…':'Install CampusConnect'}</>}</button>
  {!persistent&&<button type="button" onClick={dismiss} aria-label="Dismiss install suggestion">×</button>}
  <dialog ref={dialog} className="cc-install-dialog" aria-label="Install CampusConnect" onCancel={e=>{e.preventDefault();close()}} onClose={()=>setHelp(false)} onClick={e=>{if(e.target===e.currentTarget)close()}}>
   <div className="cc-install-content">
    <header><span className="cc-install-emblem">{platform==='ios'?<Share2 aria-hidden="true"/>:<MonitorSmartphone aria-hidden="true"/>}</span><button type="button" className="cc-install-close" aria-label="Close installation instructions" onClick={close}><X size={22}/></button></header>
    <h2>Install CampusConnect</h2><p>Free installation · Automatic web updates · No app store needed</p>
    <ol>{installSteps(platform).map(step=><li key={step}>{step}</li>)}</ol>
    {message&&<p role="status">{message}</p>}
    <label className="cc-install-url">CampusConnect link<input readOnly value={url} onFocus={e=>e.currentTarget.select()}/></label>
    <button type="button" className="cc-install-secondary" onClick={()=>void copy()}><Copy size={16} aria-hidden="true"/> Copy link</button>
    <button type="button" className="cc-install-done" onClick={close}>Done</button>
   </div>
  </dialog>
 </div>
}
