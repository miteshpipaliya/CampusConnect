import {cookies} from 'next/headers';
import {notFound} from 'next/navigation';
import {verifiedSession} from '@/lib/server/session';
import {isAdmin} from '@/lib/server/admin';
import {AdminWorkspace} from '@/components/admin/admin-workspace';
export const dynamic='force-dynamic';
export default async function AdminPage(){
 const cookie=(await cookies()).get('cc_session')?.value;
 if(!cookie)notFound();
 try{
  const claims=await verifiedSession(cookie);
  if(!claims||claims.moderation.status!=='active'||!await isAdmin(claims.uid))notFound();
 }catch{notFound()}
 return <AdminWorkspace/>;
}
