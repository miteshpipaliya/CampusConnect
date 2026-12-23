import type {Metadata} from 'next';
import Landing from './landing';
export const metadata:Metadata={title:'CampusConnect — Your Campus. Your Community.',description:'Join the BVM student community with your campus or personal email. Share posts, Reels and Stories and meet your classmates.'};
export default async function Page({searchParams}:{searchParams:Promise<{auth?:string|string[]}>}){const {auth}=await searchParams;return <Landing initialMode={auth==='login'||auth==='register'||auth==='reset'?auth:null}/>}
