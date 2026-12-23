import Link from 'next/link';
import {topics} from '@/lib/core/campus-topics';
import styles from './topics.module.css';

export default function Communities(){
 return <section className={styles.topics}>
  <span>BVM · VALLABH VIDYANAGAR</span>
  <h1>Campus communities</h1>
  <p>Find classmates who share your interests. Add a community hashtag to a post or Reel, then join the conversation in the comments. Your usual privacy settings apply.</p>
  <nav aria-label="Campus communities">{topics.map(([tag,label])=>
    <Link key={tag} href={'/communities/'+tag}><strong>{label}</strong><span>#{tag}</span></Link>)}
  </nav>
  <Link href="/leaderboard?tab=referral">Invite a classmate →</Link>
 </section>
}
