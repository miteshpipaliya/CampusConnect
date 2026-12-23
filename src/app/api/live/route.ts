import type { NextRequest } from 'next/server';
import { session, errorResponse, safeHeaders } from '@/lib/server/session';
import { db } from '@/lib/server/services';
import { readLimit } from '@/lib/server/read-limit';
import { canViewAuthor } from '@/lib/server/privacy';
import { isStoryActive } from '@/lib/core/story-expiry';

export const runtime = 'nodejs';
export const maxDuration = 60;
type Topic = 'posts' | 'stories' | 'referral' | 'profile';

// Send refresh hints only. Protected routes still decide which records and
// signed media URLs this session can read, including after a privacy change.
async function visible(uid: string, topic: 'posts' | 'stories', data: FirebaseFirestore.DocumentData) {
  const author = data.authorUid;
  if (typeof author !== 'string' || !author || author.includes('/') || data.deletedAt) return false;
  if (topic === 'stories' ? !isStoryActive(data, Date.now()) : data.archived) return false;
  if (uid === author) return true;
  const store = db();
  if (topic === 'stories') {
    const edge = await store
      .collection('follows')
      .doc(uid + '_' + author)
      .get();
    if (edge.data()?.status !== 'active') return false;
    if (
      data.audience === 'close' &&
      !(
        await store
          .collection('closeFriends')
          .doc(author + '_' + uid)
          .get()
      ).exists
    )
      return false;
  }
  const mute = await store
    .collection('mutes')
    .doc(uid + '_' + author)
    .get();
  if (mute.exists && mute.data()?.[topic] !== false) return false;
  return canViewAuthor(uid, author);
}

export async function GET(request: NextRequest) {
  const viewer = await session(request);
  if (!viewer) return errorResponse(401, 'Sign in required');
  const uid = viewer.uid;
  const view = request.nextUrl.searchParams.get('view');
  if (view !== 'home' && view !== 'reels' && view !== 'referral' && view !== 'profile')
    return errorResponse(400, 'Unknown feed');
  const limited = await readLimit(viewer.uid, 'live', 15);
  if (limited) return limited;
  const store = db(),
    encoder = new TextEncoder();
  let cancel: () => void = () => {};
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const subscriptions: Array<() => void> = [];
      let closed = false;
      const send = (message: string) => {
        if (!closed) controller.enqueue(encoder.encode(message + '\n\n'));
      };
      const heartbeat = setInterval(() => send(': keep-alive'), 15000);
      // Periodically end the response so that reconnection rechecks the session.
      const end = setTimeout(close, 50000);
      function release() {
        if (closed) return;
        closed = true;
        clearTimeout(end);
        clearInterval(heartbeat);
        request.signal.removeEventListener('abort', close);
        for (const unsubscribe of subscriptions) unsubscribe();
      }
      function close() {
        if (closed) return;
        release();
        controller.close();
      }
      // Cancelling a stream already closes its controller.
      cancel = release;
      request.signal.addEventListener('abort', close, { once: true });
      if (request.signal.aborted) {
        close();
        return;
      }
      let waiting = view === 'home' ? 2 : 1;
      const ready = () => {
        if (--waiting === 0) send('event: ready\ndata: connected');
      };
      const hint = (topic: Topic) => send('data: ' + topic);
      // Only watch the newest document. Never stream the whole campus collection.
      function watch(topic: 'posts' | 'stories') {
        let initial = true;
        subscriptions.push(
          store
            .collection(topic)
            .orderBy('createdAt', 'desc')
            .limit(1)
            .onSnapshot((snapshot) => {
              if (initial) {
                initial = false;
                ready();
                return;
              }
              for (const change of snapshot.docChanges()) {
                if (change.type !== 'added') continue;
                const data = change.doc.data();
                if (view === 'reels' && data.type !== 'reel') continue;
                void visible(uid, topic, data)
                  .then((ok) => {
                    if (ok) hint(topic);
                  })
                  .catch(() => {
                    /* fallback refresh */
                  });
              }
            }, close),
        );
      }
      send('retry: 2000');
      try {
        if (view === 'home' || view === 'reels') {
          watch('posts');
          if (view === 'home') watch('stories');
        } else {
          const topic = view;
          let initial = true;
          subscriptions.push(
            store
              .collection(topic === 'profile' ? 'users' : 'referralStats')
              .doc(viewer.uid)
              .onSnapshot(() => {
                if (initial) {
                  initial = false;
                  ready();
                } else hint(topic);
              }, close),
          );
        }
      } catch {
        close();
      }
    },
    cancel() {
      cancel();
    },
  });
  return new Response(stream, {
    headers: {
      ...safeHeaders,
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'private, no-store, no-transform',
      'X-Accel-Buffering': 'no',
    },
  });
}
