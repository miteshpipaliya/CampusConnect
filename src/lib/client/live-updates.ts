'use client';
import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { userKey } from '@/lib/queries';

const sessionChannel = 'cc-session-change';
export function notifySessionChange() {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(sessionChannel);
      channel.postMessage('changed');
      channel.close();
    } else localStorage.setItem(sessionChannel, String(Date.now()));
  } catch {
    /* Focus and periodic session checks still run when storage is disabled. */
  }
}
export function listenForSessionChange(update: () => void) {
  const storage = (e: StorageEvent) => {
    if (e.key === sessionChannel) update();
  };
  window.addEventListener('storage', storage);
  let channel: BroadcastChannel | undefined;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(sessionChannel);
      channel.onmessage = update;
    }
  } catch {
    /* Some embedded browsers restrict channels. */
  }
  return () => {
    channel?.close();
    window.removeEventListener('storage', storage);
  };
}

type View = 'home' | 'reels' | 'profile' | 'referral';
export function useLiveUpdates(uid: string | null, path: string) {
  const client = useQueryClient();
  const view: View | null =
    path === '/home'
      ? 'home'
      : path === '/reels'
        ? 'reels'
        : path === '/leaderboard'
          ? 'referral'
          : path === '/profile/me'
            ? 'profile'
            : null;
  useEffect(() => {
    if (!uid || !view || typeof EventSource === 'undefined') return;
    let stream: EventSource | null = null,
      ready = false;
    const pending = new Set<string>();
    let timer: number | undefined;
    function refresh(topic: string) {
      pending.add(topic);
      if (timer !== undefined) return;
      // Coalesce bursts without indefinitely delaying a busy feed.
      timer = window.setTimeout(() => {
        timer = undefined;
        if (!document.hidden) {
          if (pending.has('posts')) {
            if (view === 'home') window.dispatchEvent(new Event('cc-feed-updated'));
            if (view === 'reels') window.dispatchEvent(new Event('campusconnect:reel-published'));
          }
          if (pending.has('stories')) window.dispatchEvent(new Event('cc-stories-updated'));
          if (pending.has('profile')) window.dispatchEvent(new Event('cc-profile-updated'));
          if (pending.has('referral')) void client.invalidateQueries({ queryKey: userKey(uid, 'referral') });
        }
        pending.clear();
      }, 350);
    }
    const stop = () => {
      stream?.close();
      stream = null;
      window.clearTimeout(timer);
      timer = undefined;
      pending.clear();
    };
    const connect = () => {
      if (document.hidden || !navigator.onLine) {
        stop();
        return;
      }
      if (stream && stream.readyState !== EventSource.CLOSED) return;
      stream = new EventSource('/api/live?view=' + view);
      stream.onmessage = (event) => refresh(event.data);
      stream.addEventListener('ready', () => {
        if (ready) {
          // Catch up after browser suspension or a gap during server reconnection.
          if (view === 'home' || view === 'reels') refresh('posts');
          if (view === 'home') refresh('stories');
          if (view === 'referral' || view === 'profile') refresh(view);
        }
        ready = true;
      });
    };
    connect();
    // Retain a recovery path for proxies that drop event streams completely.
    const recovery = window.setInterval(() => {
      if (document.hidden || !navigator.onLine || stream?.readyState === EventSource.OPEN) return;
      connect();
      if (view === 'home') refresh('posts');
      if (view === 'profile') refresh('profile');
    }, 60000);
    document.addEventListener('visibilitychange', connect);
    window.addEventListener('online', connect);
    window.addEventListener('offline', stop);
    window.addEventListener('pagehide', stop);
    window.addEventListener('pageshow', connect);
    return () => {
      stop();
      window.clearInterval(recovery);
      document.removeEventListener('visibilitychange', connect);
      window.removeEventListener('online', connect);
      window.removeEventListener('offline', stop);
      window.removeEventListener('pagehide', stop);
      window.removeEventListener('pageshow', connect);
    };
  }, [client, uid, view]);
}
