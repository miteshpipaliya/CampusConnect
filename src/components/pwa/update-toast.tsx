'use client';
import {useState} from 'react';
import {RefreshCw,ArrowUpCircle,X,ShieldCheck} from 'lucide-react';
export function UpdateToast({onRefresh,onLater,busy,message}:{onRefresh:()=>void;onLater:()=>void;busy:boolean;message:string}){
 const [confirm,setConfirm]=useState(false);
 return <aside className="cc-pwa-update" aria-label="CampusConnect update">
  <div className="cc-update-top">
   <div className="cc-update-icon"><RefreshCw size={24} aria-hidden="true" className={busy?'cc-update-spin':undefined}/></div>
   <div className="cc-update-heading"><span>CampusConnect</span><h2>{busy?'Updating CampusConnect…':confirm?'Ready to update?':'New update available'}</h2></div>
   <button type="button" className="cc-update-close" aria-label="Dismiss update" disabled={busy} onClick={onLater}><X size={20} aria-hidden="true"/></button>
  </div>
  <p className="cc-update-copy" role="status">{message|| (busy?'Applying the latest version.':confirm?'Finish and save any messages, uploads or other unsaved work before refreshing.':'A new version is ready. Update to get the latest improvements without reinstalling the app.')}</p>
  <div className="cc-update-actions">
   <button type="button" className="cc-update-later" disabled={busy} onClick={confirm?()=>setConfirm(false):onLater}>{confirm?'Cancel':'Later'}</button>
   <button type="button" className="cc-update-primary" disabled={busy} onClick={confirm?onRefresh:()=>setConfirm(true)}>{busy?<RefreshCw className="cc-update-spin" size={17} aria-hidden="true"/>:<ArrowUpCircle size={18} aria-hidden="true"/>}{busy?'Updating…':confirm?'Refresh & update':'Update now'}</button>
  </div>
  <div className="cc-update-foot"><ShieldCheck size={15} aria-hidden="true"/> No reinstallation required</div>
 </aside>
}
