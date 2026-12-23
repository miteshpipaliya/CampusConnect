import { Suspense } from 'react';
import SocialShell from '@/components/social-shell';
import { LoadingSkeleton } from '@/components/loading-skeleton';
export default function SocialLayout({children,modal}:{children:React.ReactNode;modal:React.ReactNode}){
 return <Suspense fallback={<LoadingSkeleton kind="shell" />}><SocialShell>{children}{modal}</SocialShell></Suspense>
}
