'use client';
import { useEffect, useRef, useState } from 'react';
import { AuthForm } from '@/components/auth/auth-form';
import { X, AudioLines, Users } from 'lucide-react';
import Link from 'next/link';
import {
  ArrowRight,
  ImageIcon,
  Film,
  CircleDashed,
  UserPlus,
  MessageCircle,
  Bell,
  Heart,
  MessagesSquare,
  Home,
  Bookmark,
  Share2,
  Plus,
} from 'lucide-react';
import { BrandMark } from '@/components/brand-mark';
import { CampusScene } from '@/components/campus/campus-scene';
import { CampusBrand } from '@/components/campus/campus-brand';
import { BugBoyPlayer } from '@/components/campus/bugboy-player';
import campus from '@/components/campus/campus.module.css';
import styles from './landing.module.css';
const features = [
  { Icon: ImageIcon, title: 'Posts', description: 'Share your everyday moments.' },
  { Icon: Film, title: 'Reels', description: 'Discover short videos.' },
  { Icon: CircleDashed, title: 'Stories', description: 'Share what is happening now.' },
  { Icon: UserPlus, title: 'Follow', description: 'Connect with people.' },
  { Icon: MessageCircle, title: 'Chat', description: 'Message and stay in touch.' },
  { Icon: Bell, title: 'Notifications', description: 'Stay updated.' },
];
const floats = [
  { Icon: Film, label: 'Reels' },
  { Icon: MessageCircle, label: 'Comments' },
  { Icon: Heart, label: 'Likes' },
  { Icon: MessagesSquare, label: 'Messaging' },
  { Icon: CircleDashed, label: 'Stories' },
  { Icon: Bell, label: 'Notifications' },
  { Icon: UserPlus, label: 'Follow' },
];
export default function Landing({
  initialMode = null,
}: {
  initialMode: 'login' | 'register' | 'reset' | null;
}) {
  const [mode, setMode] = useState(initialMode);
  const panel = useRef<HTMLDivElement>(null);
  const readMode = () => {
    const value = new URLSearchParams(location.search).get('auth');
    if (!value && location.pathname === '/register') return 'register';
    if (!value && location.pathname === '/login') return 'login';
    if (!value && ['/forgot-password', '/reset-password'].includes(location.pathname)) return 'reset';
    return value === 'login' || value === 'register' || value === 'reset' ? value : null;
  };
  useEffect(() => {
    const sync = () => setMode(readMode());
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);
  useEffect(() => {
    if (mode) {
      panel.current?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, [mode]);
  function change(next: typeof mode) {
    const url = new URL(location.href);
    url.pathname = '/';
    url.hash = '';
    if (next) url.searchParams.set('auth', next);
    else url.searchParams.delete('auth');
    history.pushState(null, '', url);
    setMode(next);
    if (!next)
      requestAnimationFrame(() =>
        document.getElementById('campus-entry-title')?.focus({ preventScroll: true }),
      );
  }
  function open(next: NonNullable<typeof mode>, event: React.MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    change(next);
  }
  const register = (
    <Link href="/?auth=register" onClick={(e) => open('register', e)}>
      Create account <ArrowRight aria-hidden="true" size={18} />
    </Link>
  );
  return (
    <main>
      <section className={campus.entrance + (mode ? ' ' + campus.auth : '')} aria-label="Campus entrance">
        <CampusScene view={mode ? 'account' : 'welcome'} />
        <header>
          <Link href="/">
            <CampusBrand />
          </Link>
          {mode ? (
            <Link href="/enter">Back to campus</Link>
          ) : (
            <small className={campus.location}>BVM · ANAND</small>
          )}
        </header>
        {mode ? (
          <div className={campus.authBody}>
            <div>
              <p>BVM · VALLABH VIDYANAGAR</p>Your campus.
              <br />
              Your community.
            </div>
            <div ref={panel} tabIndex={-1} className={styles.right}>
              <div className={styles.authPanel} key={mode}>
                <button
                  type="button"
                  className={styles.close}
                  aria-label="Close authentication"
                  onClick={() => change(null)}
                >
                  <X size={20} />
                </button>
                <AuthForm mode={mode} onModeChange={change} />
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className={campus.title}>
              <p>WELCOME TO</p>
              <h1 id="campus-entry-title" tabIndex={-1}>
                BVM
              </h1>
              <p className={campus.script}>Your Campus. Your Community.</p>
            </div>
            <Link className={campus.enter} href="/enter">
              Enter Campus <ArrowRight aria-hidden="true" />
            </Link>
            <div className={campus.entryFoot}>
              <span>
                <Users aria-hidden="true" /> A community built for BVM students
              </span>
              <span aria-label="Step 1 of 2">
                01 / 02 <i aria-hidden="true" />
              </span>
            </div>
          </>
        )}
      </section>
      <div className={styles.page} style={mode ? { minHeight: 0 } : undefined}>
        {!mode && (
          <>
            <nav className={campus.shortcuts} aria-label="Main navigation">
              <a href="#challenge">
                <AudioLines size={18} /> Hear BugBoy
              </a>
              <Link href="/features">Features</Link>
              <Link href="/about">About</Link>
              <Link href="/?auth=login" onClick={(e) => open('login', e)}>
                Sign in
              </Link>
              {register}
            </nav>
            <section id="challenge" className={campus.challenge} aria-labelledby="challenge-title">
              <div>
                <span className={styles.eyebrow}>BUGBOY · 30-DAY CHALLENGE</span>
                <h2 id="challenge-title">Bring your batch together.</h2>
                <ol>
                  <li>
                    Open your profile and choose <strong>Referral link</strong>.
                  </li>
                  <li>
                    Share your link or code. Friends can enter a code on the leaderboard within 24 hours of
                    joining.
                  </li>
                  <li>Each new friend counts once after they verify their email and finish registration.</li>
                </ol>
                <p>
                  Both email types earn lifetime referrals. For the original five prizes, both students need a
                  BVM student email. Check the leaderboard for active dates and final results.
                </p>
                <Link href="/?auth=login" onClick={(e) => open('login', e)}>
                  Sign in to get your link →
                </Link>
              </div>
              <BugBoyPlayer />
            </section>
            <section className={styles.hero}>
              <div>
                <p className={styles.eyebrow}>BIRLA VISHWAKARMA MAHAVIDYALAYA · ANAND</p>
                <h2 style={{ fontSize: 'clamp(32px,4vw,56px)', letterSpacing: '-.04em', margin: '16px 0' }}>
                  From your first lab to your last fest.
                </h2>
                <p className={styles.description}>
                  CampusConnect brings BVM students together across departments and years. Find your
                  classmates, join campus communities, share posts, watch Reels and catch up on Stories.
                </p>
                <div className={campus.buttons} style={{ justifyContent: 'flex-start', marginTop: 22 }}>
                  {register}
                </div>
              </div>
              <div className={styles.visual}>
                <div className={styles.preview}>
                  <aside>
                    <BrandMark />
                    {[{ Icon: Home, title: 'Home' }, ...features.filter((f) => f.title !== 'Posts')].map(
                      ({ Icon, title }) => (
                        <div key={title}>
                          <Icon size={15} />
                          {title}
                        </div>
                      ),
                    )}
                  </aside>
                  <div className={styles.feed}>
                    <div className={styles.composer}>
                      What’s on your mind?
                      <div>
                        <span>
                          <ImageIcon size={14} /> Post
                        </span>
                        <span>
                          <CircleDashed size={14} /> Story
                        </span>
                        <span>
                          <Film size={14} /> Reel
                        </span>
                      </div>
                    </div>
                    <div className={styles.stories}>
                      {['Your story', 'Aarav', 'Priya', 'Jamie', 'Sneha'].map((name, i) => (
                        <div key={name}>
                          <i>{i === 0 ? <Plus size={18} /> : name.slice(0, 1)}</i>
                          <small>{name}</small>
                        </div>
                      ))}
                    </div>
                    <article className={styles.post}>
                      <strong>Aarav P.</strong>
                      <small>Illustrative post</small>
                      <p>Robotics workshop after class! #BVM</p>
                      <div className={styles.art}>
                        <svg
                          viewBox="0 0 320 140"
                          role="img"
                          aria-label="Illustration of mountains at sunset"
                        >
                          <rect width="320" height="140" fill="#29233f" />
                          <circle cx="236" cy="36" r="21" fill="#d7a8b7" />
                          <path d="M0 115L85 24L174 115L236 60L320 112V140H0Z" fill="#595071" />
                          <path d="M0 140L108 64L194 140L263 90L320 126V140Z" fill="#292d46" />
                        </svg>
                      </div>
                      <div className={styles.reactions}>
                        <Heart />
                        <MessageCircle />
                        <Share2 />
                        <Bookmark />
                      </div>
                    </article>
                    <small className={styles.demo}>Illustrative product preview</small>
                  </div>
                </div>
                {floats.map(({ Icon, label }, i) => (
                  <div
                    key={label}
                    className={styles.float}
                    data-position={i}
                    data-feature={label.toLowerCase()}
                    aria-hidden="true"
                  >
                    <div className={styles.floatCard}>
                      <span className={styles.floatIcon}>
                        <Icon size={21} />
                      </span>
                      <span>{label}</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
            <section className={styles.quickFeatures} aria-label="Social features">
              <div className={styles.quickIntro}>
                <span>Made for your everyday</span>
                <Link className={styles.featureMore} href="/features">
                  Explore features <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>
              <div className={styles.quickFeatureList}>
                {features.map(({ Icon, title }) => (
                  <Link key={title} href={'/features#' + title.toLowerCase()}>
                    <span className={styles.quickIcon}>
                      <Icon size={22} aria-hidden="true" />
                    </span>
                    <span>{title}</span>
                  </Link>
                ))}
              </div>
            </section>
          </>
        )}
        <footer className={styles.footer}>
          <span>© {new Date().getFullYear()} CampusConnect. All rights reserved.</span>
          <div>
            <Link href="/terms">Terms of Service</Link>
            <Link href="/privacy">Privacy Policy</Link>
          </div>
        </footer>
      </div>
    </main>
  );
}
