'use client';
import { listenForSessionChange } from '@/lib/client/live-updates';
import styles from './campus.module.css';
import Link from 'next/link';
import { CampusScene } from './campus-scene';
import { CampusBrand } from './campus-brand';
import { ArrowLeft, ArrowRight, GraduationCap, LockKeyhole } from 'lucide-react';
import { useEffect, useState } from 'react';
export function CampusAccountChoice() {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    let request: AbortController | undefined;
    const update = () => {
      request?.abort();
      const current = new AbortController();
      request = current;
      fetch('/api/auth', { cache: 'no-store', signal: current.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (!current.signal.aborted) setSignedIn(Boolean(d?.user?.uid && d?.user?.profile?.handle));
        })
        .catch(() => {
          if (!current.signal.aborted) setSignedIn(false);
        });
    };
    update();
    const stop = listenForSessionChange(update);
    window.addEventListener('focus', update);
    return () => {
      stop();
      request?.abort();
      window.removeEventListener('focus', update);
    };
  }, []);
  return (
    <main className={styles.entrance + ' ' + styles.account}>
      <CampusScene view="account" />
      <header className={styles.accountTop}>
        <Link href="/" aria-label="Back to campus entrance">
          <ArrowLeft size={19} /> Entrance
        </Link>
        <CampusBrand />
        <small aria-label="Step 2 of 2">02 / 02</small>
      </header>
      <section className={styles.card} aria-labelledby="cc-account-title">
        <span className={styles.cap}>
          <GraduationCap size={32} />
        </span>
        <p className={styles.eyebrow}>BVM · VALLABH VIDYANAGAR</p>
        <h1 id="cc-account-title">
          Your campus.
          <br />
          Your community.
        </h1>
        <p>Meet your classmates, share campus moments and connect across BVM departments.</p>
        {signedIn ? (
          <Link className={styles.primary} href="/home">
            Continue to campus <ArrowRight size={18} />
          </Link>
        ) : (
          <>
            <Link className={styles.primary} href="/register">
              Sign up with BVM or personal email <ArrowRight size={18} />
            </Link>
            <Link className={styles.secondary} href="/login">
              Log in
            </Link>
          </>
        )}
        <small>
          <LockKeyhole size={15} /> Secure account verification · BVM student community
        </small>
      </section>
    </main>
  );
}
