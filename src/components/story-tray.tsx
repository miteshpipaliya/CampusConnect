'use client';
import { useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import { Avatar } from './avatar';
type Group = {
  authorUid: string;
  handle: string;
  name: string;
  avatarUrl: string | null;
  seen: boolean;
  close: boolean;
  stories: { id: string }[];
};
export function StoryTray({ onAdd }: { onAdd: () => void }) {
  const rail = useRef<HTMLDivElement>(null),
    [me, setMe] = useState<{
      handle: string;
      name: string;
      avatarUrl: string | null;
      avatarMediaId?: string | null;
    } | null>(null);
  useEffect(() => {
    let live = true;
    void fetch('/api/auth', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (live && d.user?.profile) setMe(d.user.profile);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  const [items, setItems] = useState<Group[]>([]),
    [error, setError] = useState('');
  useEffect(() => {
    let active = true,
      request: AbortController | undefined;
    const load = async () => {
      if (document.hidden || !navigator.onLine) return;
      request?.abort();
      const current = new AbortController();
      request = current;
      try {
        const r = await fetch('/api/stories/tray', { cache: 'no-store', signal: current.signal });
        const data = await r.json();
        if (!r.ok) throw Error(data.error);
        if (active && !current.signal.aborted) {
          setError('');
          setItems(Array.isArray(data.groups) ? data.groups : []);
        }
      } catch (e) {
        if (active && !current.signal.aborted) setError(String(e));
      }
    };
    void load();
    const timer = setInterval(load, 60000);
    window.addEventListener('cc-stories-updated', load);
    window.addEventListener('online', load);
    document.addEventListener('visibilitychange', load);
    return () => {
      active = false;
      request?.abort();
      clearInterval(timer);
      window.removeEventListener('cc-stories-updated', load);
      window.removeEventListener('online', load);
      document.removeEventListener('visibilitychange', load);
    };
  }, []);
  const own = items.find((g) => g.handle === me?.handle);
  return (
    <div className="cc-feed-story-wrap">
      <div className="cc-live-stories" ref={rail}>
        <div className="cc-own-story-item">
          {own ? (
            <Link
              className="cc-live-story"
              href={'/stories/' + encodeURIComponent(own.handle)}
              aria-label="View your story"
            >
              <span className={'cc-story-ring ' + (own.close ? 'close' : 'unseen')}>
                <Avatar user={{ handle: own.handle, name: own.name, avatarUrl: own.avatarUrl }} size={56} />
              </span>
              <small>Your story</small>
            </Link>
          ) : (
            <button className="cc-live-story" onClick={onAdd}>
              <Avatar
                user={{
                  handle: me?.handle || 'You',
                  name: me?.name || 'You',
                  avatarMediaId: me?.avatarMediaId ?? null,
                }}
                size={56}
              />
              <small>Your story</small>
            </button>
          )}
          <button className="cc-own-add" aria-label="Add story" onClick={onAdd}>
            +
          </button>
        </div>
        {error && <p role="status">{error}</p>}
        {items
          .filter((g) => g.handle !== me?.handle)
          .map((g) => (
            <Link
              key={g.authorUid}
              href={'/stories/' + encodeURIComponent(g.handle)}
              className="cc-live-story"
            >
              <span className={'cc-story-ring ' + (g.close ? 'close' : g.seen ? 'seen' : 'unseen')}>
                <Avatar user={{ name: g.name, handle: g.handle, avatarUrl: g.avatarUrl }} size={56} />
              </span>
              <small>@{g.handle}</small>
            </Link>
          ))}
      </div>
      <button
        className="cc-story-next"
        aria-label="More stories"
        onClick={() => rail.current?.scrollBy({ left: 230, behavior: 'smooth' })}
      >
        ›
      </button>
    </div>
  );
}
