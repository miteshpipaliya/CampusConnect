'use client';
export function UpdateToast({onRefresh,onLater,busy,message}:{onRefresh:()=>void;onLater:()=>void;busy:boolean;message:string}){
 return <aside className="cc-pwa-update" aria-label="CampusConnect update"><span role="status">{message||'CampusConnect update available. Finish any messages or uploads before updating.'}</span><button type="button" disabled={busy} onClick={onRefresh}>{busy?'Updating…':'Update now'}</button><button type="button" disabled={busy} onClick={onLater}>Later</button></aside>
}
