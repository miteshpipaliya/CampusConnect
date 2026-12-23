'use client';
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
  type ReactNode,
  type MouseEvent,
} from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import timings from '../../../public/data/introduction-timings.json';
import {
  INTRO_VERSION,
  INTRO_AUDIO,
  INTRO_DURATION,
  validateTimings,
  visibleWordCount,
  type IntroWord,
} from '@/lib/core/introduction';
type Phase =
  | 'checking'
  | 'ready'
  | 'starting'
  | 'playing'
  | 'buffering'
  | 'interrupted'
  | 'finishing'
  | 'done'
  | 'error';
type Context = {
  phase: Phase;
  words: IntroWord[];
  count: number;
  spoken: number;
  progress: number;
  message: string;
  start: () => void;
  pause: () => void;
  resume: () => void;
  continueWithoutAudio: () => void;
};
const IntroContext = createContext<Context | null>(null);
const words = validateTimings(timings) ?? [];
export function useIntro() {
  const v = useContext(IntroContext);
  if (!v) throw Error('Introduction provider missing');
  return v;
}
async function api(action?: 'start' | 'finish') {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch('/api/introduction', {
      cache: 'no-store',
      credentials: 'same-origin',
      signal: controller.signal,
      ...(action
        ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action }) }
        : {}),
    });
    const data: unknown = await response.json().catch(() => ({}));
    const payload =
      data && typeof data === 'object' ? (data as { error?: unknown; completed?: unknown; persist?: unknown }) : {};
    if (!response.ok) {
      throw Error(typeof payload.error === 'string' ? payload.error : 'Introduction service unavailable');
    }
    return { completed: Boolean(payload.completed), persist: payload.persist !== false };
  } finally {
    window.clearTimeout(timeout);
  }
}
export function IntroProvider({ children }: { children: ReactNode }) {
  const path = usePathname();
  const audio = useRef<HTMLAudioElement>(null),
    run = useRef(0),
    active = useRef(false),
    done = useRef(false),
    started = useRef(false),
    ended = useRef(false),
    frame = useRef(0),
    last = useRef(-1),
    lastTick = useRef(-1),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null),
    pathRef = useRef(path);
  const [phase, setPhase] = useState<Phase>('checking'),
    [count, setCount] = useState(0),
    [spoken, setSpoken] = useState(-1),
    [progress, setProgress] = useState(0),
    [message, setMessage] = useState('');
  const serverStarted = useRef(false);
  const audioFailed = useRef(false);
  const phaseRef = useRef<Phase>('checking');
  const update = useCallback((p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  }, []);
  const halt = useCallback(() => {
    run.current++;
    active.current = false;
    started.current = false;
    ended.current = false;
    serverStarted.current = false;
    cancelAnimationFrame(frame.current);
    if (timer.current) clearTimeout(timer.current);
    audio.current?.pause();
  }, []);
  useEffect(() => () => halt(), [halt]);

  useEffect(() => {
    if (path !== '/' && path !== '/enter') return;
    if (active.current || done.current || phaseRef.current === 'error') return;
    let cancelled = false;
    void api()
      .then(({ completed: ok }) => {
        if (cancelled || active.current || phaseRef.current === 'error') return;
        done.current = ok;
        update(ok ? 'done' : 'ready');
      })
      .catch(() => {
        if (!cancelled && !active.current && !done.current) {
          update('ready');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [path, update]);
  useEffect(() => {
    const prev = pathRef.current;
    pathRef.current = path;
    if (active.current && path !== '/enter' && (prev === '/enter' || path !== '/')) {
      halt();
      update(done.current ? 'done' : 'ready');
      setCount(0);
      setProgress(0);
    }
  }, [path, halt, update]);
  const fail = useCallback(
    (e: unknown) => {
      run.current++;
      active.current = false;
      cancelAnimationFrame(frame.current);
      audio.current?.pause();
      setMessage(e instanceof Error ? e.message : 'Unable to play introduction. Please retry.');
      update('error');
    },
    [update],
  );
  useEffect(() => {
    if (phase !== 'starting' && phase !== 'buffering') return;
    const timeout = window.setTimeout(() => {
      if (active.current)
        fail(Error('Audio is taking too long to load. Retry or continue to your account options.'));
    }, 15000);
    return () => window.clearTimeout(timeout);
  }, [phase, fail]);
  const sync = useCallback(function tick() {
    const a = audio.current;
    if (!active.current || !a) return;
    const n = visibleWordCount(words, a.currentTime);
    if (n !== last.current) {
      last.current = n;
      setCount(n);
    }
    const w = words[n - 1];
    setSpoken(w && a.currentTime < w.end ? n - 1 : -1);
    const s = Math.floor(a.currentTime * 10);
    if (s !== lastTick.current) {
      lastTick.current = s;
      setProgress(Math.min(1, a.currentTime / INTRO_DURATION));
    }
    frame.current = requestAnimationFrame(tick);
  }, []);
  const finish = useCallback(() => {
    const id = run.current;
    update('finishing');
    setMessage('');
    // Keep the final caption on screen for one second even if saving progress is slow.
    if (serverStarted.current)
      void api('finish').catch(() => {
        /* Completion is optional. */
      });
    done.current = true;
    active.current = false;
    timer.current = setTimeout(() => {
      if (id === run.current) update('done');
    }, 1000);
  }, [update]);
  const start = useCallback(() => {
    if (active.current || done.current) return;
    const a = audio.current;
    if (!a) return;
    if (!words.length) {
      setMessage('Caption data does not match the recording.');
      update('error');
      return;
    }
    const id = ++run.current;
    active.current = true;
    started.current = false;
    ended.current = false;
    serverStarted.current = false;
    setMessage('');
    setCount(0);
    setSpoken(-1);
    setProgress(0);
    last.current = -1;
    lastTick.current = -1;
    update('starting');
    try {
      // Retry a failed cached media URL with a fresh request URL. Keep play()
      // in this click handler so mobile browsers still see a user gesture.
      if (audioFailed.current || a.error) {
        a.src = INTRO_AUDIO + '?v=' + INTRO_VERSION + '-' + Date.now().toString(36);
        a.load();
        audioFailed.current = false;
      }
      a.currentTime = 0;
      a.volume = 1;
      a.playbackRate = 1;
    } catch (error) {
      fail(error);
      return;
    }
    // Preserve activation: play inside the click handler, not after an awaited API.
    let play: Promise<void>;
    try {
      play = a.play();
    } catch (error) {
      fail(error);
      return;
    }
    cancelAnimationFrame(frame.current);
    void api('start')
      .then(({ completed: complete, persist }) => {
        if (id !== run.current || !active.current) return;
        if (complete) {
          done.current = true;
          halt();
          update('done');
          return;
        }
        serverStarted.current = persist;
      })
      .catch(() => {
        /* Audio and captions remain available without the optional proof service. */
      });
    void play
      .then(() => {
        if (id !== run.current || !active.current) return;
        started.current = true;
        update(a.paused ? 'interrupted' : 'playing');
      })
      .catch((e) => {
        if (id === run.current) fail(e);
      });
  }, [fail, halt, update]);
  const resume = useCallback(() => {
    const a = audio.current;
    if (!a || !active.current) return;
    setMessage('');
    const id = run.current;
    void a
      .play()
      .then(() => {
        if (id === run.current && active.current) update('playing');
      })
      .catch(() => {
        if (id !== run.current || !active.current) return;
        setMessage('Your browser blocked sound. Tap to resume.');
        update('interrupted');
      });
  }, [update]);
  const endedEvent = () => {
    const a = audio.current;
    if (!a || !active.current || !started.current || !a.ended) return;
    if (Math.abs(a.duration - INTRO_DURATION) > 0.5) {
      fail(Error('The recording version is incorrect. Reload the latest page and retry.'));
      return;
    }
    ended.current = true;
    cancelAnimationFrame(frame.current);
    setCount(words.length);
    setSpoken(-1);
    setProgress(1);
    finish();
  };
  return (
    <IntroContext.Provider
      value={{
        phase,
        words,
        count,
        spoken,
        progress,
        message,
        start,
        pause: () => audio.current?.pause(),
        resume,
        continueWithoutAudio: () => {
          halt();
          update('done');
        },
      }}
    >
      {children}
      {(path === '/' || path === '/enter') && (
        <audio
          ref={audio}
          src={INTRO_AUDIO + '?v=' + INTRO_VERSION + '-0f4b0119'}
          preload="none"
          hidden
          onEnded={endedEvent}
          onWaiting={() => {
            if (active.current && started.current) update('buffering');
          }}
          onPlaying={() => {
            if (!active.current || ended.current) return;
            cancelAnimationFrame(frame.current);
            sync();
            if (started.current) update('playing');
          }}
          onPause={() => {
            cancelAnimationFrame(frame.current);
            if (active.current && started.current && !ended.current && !audio.current?.ended)
              update('interrupted');
          }}
          onError={() => {
            audioFailed.current = true;
            if (active.current) fail(Error('Audio could not load. Tap to retry.'));
          }}
        />
      )}
    </IntroContext.Provider>
  );
}
export function EnterCampusLink() {
  const { phase, start } = useIntro();
  const router = useRouter();
  const click = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    if (phase !== 'done') start();
    router.push('/enter');
  };
  return (
    <Link className="cc-campus-enter-button" href="/enter" onClick={click}>
      ENTER CAMPUS <ArrowRight aria-hidden="true" />
    </Link>
  );
}
