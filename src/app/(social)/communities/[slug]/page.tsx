import Link from 'next/link';
import {notFound} from 'next/navigation';
import {ExploreGrid} from '@/components/explore-grid';
import {campusTopic} from '@/lib/core/campus-topics';
import '@/app/explore-upgrade.css';
import styles from '../topics.module.css';

export default async function Community({params}:{params:Promise<{slug:string}>}){
 const topic=campusTopic((await params).slug);
 if(!topic)notFound();
 const [tag,title]=topic;
 return <section className="cc-explore-page">
  <header className={styles.topics}>
   <Link href="/communities">← Communities</Link>
   <h1>{title}</h1>
   <p>Recent posts and Reels tagged #{tag}</p>
   <Link href={'/home?compose=1&kind=post&topic='+tag}>Create a post</Link>
   <Link href={'/home?compose=1&kind=reel&topic='+tag}>Share a Reel</Link>
  </header>
  <ExploreGrid tag={tag} sort="recent"/>
 </section>
}
