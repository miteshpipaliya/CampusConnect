// Legacy import path retained to avoid breaking profile settings.
export const relationshipStatuses=['Single','In Relationship','Engaged','Married','Situationship'] as const;
export const relationshipVisibilities=['campus','followers','me'] as const;
export function isAllowedEmail(value:string):boolean{const email=value.trim().toLowerCase();return email.length<=254&&/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email)}
