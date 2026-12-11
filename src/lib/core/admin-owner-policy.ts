export type OwnerIdentity={uid:string;email?:string;emailVerified:boolean;disabled:boolean;admin:unknown};
export function ownerAllowed(identity:OwnerIdentity,config:{uid?:string;email?:string}):boolean {
 const normalize=(value?:string)=>value?.trim().toLowerCase();
 return Boolean(config.uid?.trim()&&normalize(config.email)&&identity.uid===config.uid.trim()&&normalize(identity.email)===normalize(config.email)&&identity.emailVerified&&!identity.disabled&&identity.admin===true);
}
