import type {Metadata} from 'next';
import Landing from './landing';
export const metadata:Metadata={title:'CampusConnect — Your Social Life, in One Place',description:'Share posts, watch reels, publish stories, discover people, follow friends and stay connected with CampusConnect.'};
export default async function Page({searchParams}:{searchParams:Promise<{auth?:string|string[]}>}){const {auth}=await searchParams;return <Landing initialMode={auth==='login'||auth==='register'||auth==='reset'?auth:null}/>}
