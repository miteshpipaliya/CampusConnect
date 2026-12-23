import {redirect} from 'next/navigation';
import {Users} from 'lucide-react';
import {EnterCampusLink} from '@/components/campus/intro-provider';
import {CampusScene} from '@/components/campus/campus-scene';
import {CampusBrand} from '@/components/campus/campus-brand';
export default async function IndexPage({searchParams}:{searchParams:Promise<{auth?:string|string[]}>}){
 const {auth}=await searchParams;
 if(auth==='login'||auth==='register')redirect('/'+auth);
 if(auth==='reset')redirect('/forgot-password');
 return <main className="cc-campus-entry"><section className="cc-campus-entry-stage" aria-labelledby="campus-entry-title">
 <CampusScene view="welcome"/>
 <header className="cc-campus-entry-header"><CampusBrand/><small>BVM · ANAND</small></header>
 <div className="cc-campus-entry-title"><p>WELCOME TO</p><h1 id="campus-entry-title">BVM</h1><p className="cc-campus-entry-script">Your Campus. Your Community.</p></div>
 <EnterCampusLink/>
 <footer className="cc-campus-entry-footer"><span><Users size={18}/> A community built for BVM students</span><span className="cc-campus-entry-step" aria-label="Step 1 of 2">01 / 02 <i aria-hidden="true"/></span></footer>
 </section></main>}
