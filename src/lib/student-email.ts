export const proposedCodes={cp:'Computer',el:'Electrical',ec:'Electronics & Communication',it:'Information Technology',me:'Mechanical',cl:'Civil',ee:'Electronics',pr:'Production'} as const;
export type BranchCode=keyof typeof proposedCodes;
export const relationshipStatuses=['Single','In Relationship','Engaged','Married','Situationship'] as const;
export const relationshipVisibilities=['campus','followers','me'] as const;
export function isAllowedEmail(value:string):boolean{const email=value.trim().toLowerCase();return email.length<=254&&/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email)}

/** Historical BVM mailbox convention. No directory or enrolment check is implied. */
export function bvmMailbox(value:string,year=new Date().getUTCFullYear()){
 const match=/^(\d{2})(cp|el|ec|it|me|cl|ee|pr)\d{3,8}@bvmengineering\.ac\.in$/.exec(value.trim().toLowerCase());
 if(!match)return null;
 const admission=2000+Number(match[1]),code=match[2] as BranchCode;
 return admission>=2020&&admission<=year+1?{year:admission,code,branch:proposedCodes[code]}:null;
}
