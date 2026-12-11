type Profile={deletedAt?:unknown;suspendedAt?:unknown;moderation?:{status?:unknown;endsAt?:unknown;publicReason?:unknown}};
export function timestampMillis(value:unknown):number|null {
 if(typeof value==='string'){const n=Date.parse(value);return Number.isFinite(n)?n:null}
 if(value&&typeof value==='object'&&'toMillis' in value&&typeof value.toMillis==='function'){const n=value.toMillis();return typeof n==='number'&&Number.isFinite(n)?n:null}
 return null;
}
export function resolveAccountModerationState(profile:Profile,now:number){
 if(profile.deletedAt)return {status:'deleted' as const};
 if(profile.suspendedAt||profile.moderation?.status==='permanent')return {status:'permanently_banned' as const};
 if(profile.moderation?.status==='temporary'){
  const endsAt=timestampMillis(profile.moderation.endsAt);
  if(endsAt===null)return {status:'unavailable' as const};
  if(endsAt>now)return {status:'temporarily_suspended' as const,endsAt,publicReason:typeof profile.moderation.publicReason==='string'?profile.moderation.publicReason:''};
 }
 return {status:'active' as const};
}
export function remainingHours(end:number,now:number){return Math.max(0,Math.ceil((end-now)/3600000))}
