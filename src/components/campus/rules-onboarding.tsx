'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AudioLines, ArrowRight, ShieldCheck, Trophy } from 'lucide-react';
import {
  RULES_AUDIO,
  RULES_VERSION,
  currentWord,
  currentGift,
  validateRulesCaptions,
  type RulesCaption,
} from '@/lib/core/rules-onboarding';
import { REFERRAL_REWARDS } from '@/lib/core/referral-rewards';
import { SafeImg } from '../safe-img';
import rawCaptions from '../../../public/data/rules-timings.json';
const captionInput: unknown = rawCaptions;
const captions: RulesCaption[] | null = validateRulesCaptions(captionInput) ? captionInput : null;
type Status = { required: boolean; step: number };
async function request(action: string, step: number, attempt: string): Promise<Status> {
  const r = await fetch('/api/rules-onboarding', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, step, attempt }),
    cache: 'no-store',
    signal: AbortSignal.timeout(12000),
  });
  const d = await r.json();
  if (!r.ok) throw Error(d.error || 'Unable to save onboarding');
  return d;
}
export function RulesOnboarding({
  initialStep,
  onComplete,
  onLater,
}: {
  initialStep: number;
  onComplete: () => void;
  onLater: () => void;
}) {
  const [step, setStep] = useState(initialStep),
    [phase, setPhase] = useState<'loading' | 'playing' | 'paused' | 'saving' | 'error' | 'done'>(
      initialStep === 5 ? 'done' : 'loading',
    ),
    [message, setMessage] = useState(''),
    [time, setTime] = useState(0);
  const audio = useRef<HTMLAudioElement>(null),
    frame = useRef(0),
    attempt = useRef(''),
    busy = useRef(false),
    generation = useRef(0),
    started = useRef(false),
    ended = useRef(false),
    lastTime = useRef(0),
    captionEnd = useRef<HTMLSpanElement>(null),
    dialog = useRef<HTMLDivElement>(null);
  const optedIn = useRef(false);
  const clip = RULES_AUDIO[step],
    caption = captions?.[step],
    word = caption ? currentWord(caption.words, time) : -1,
    rank = step === 4 ? currentGift(caption?.gifts ?? [], time) : 0,
    gift = REFERRAL_REWARDS[rank - 1];
  const stop = useCallback(() => {
    cancelAnimationFrame(frame.current);
  }, []);
  const invalidate = useCallback(() => {
    generation.current++;
    busy.current = false;
    stop();
  }, [stop]);
  const sync = useCallback(function tick() {
    const a = audio.current;
    if (!a) return;
    if (Math.abs(a.currentTime - lastTime.current) >= 0.04) {
      lastTime.current = a.currentTime;
      setTime(a.currentTime);
    }
    if (!a.paused && !a.ended) frame.current = requestAnimationFrame(tick);
  }, []);
  const fail = useCallback(
    (e: unknown) => {
      stop();
      audio.current?.pause();
      setMessage(e instanceof Error ? e.message : 'Playback interrupted. Please retry.');
      setPhase('error');
    },
    [stop],
  );
  const begin = useCallback(async () => {
    if (busy.current || !clip || !caption) return;
    const a = audio.current;
    if (!a) return;
    busy.current = true;
    const run = ++generation.current;
    attempt.current = crypto.randomUUID();
    started.current = false;
    ended.current = false;
    setTime(0);
    lastTime.current = 0;
    setPhase('loading');
    setMessage('');
    try {
      a.pause();
      if (a.error) a.load();
      a.currentTime = 0;
      a.playbackRate = 1;
      a.volume = 1;
      const s = await request('start', step, attempt.current);
      if (run !== generation.current) return;
      if (!s.required) {
        onComplete();
        return;
      }
      if (s.step !== step) {
        setStep(s.step);
        return;
      }
      started.current = true;
      try {
        await a.play();
        if (run === generation.current) setPhase('playing');
      } catch {
        if (run === generation.current) {
          if (a.error) {
            started.current = false;
            fail(Error('Audio could not load. Retry this recording.'));
          } else {
            setMessage('Your browser needs a tap to enable audio.');
            setPhase('paused');
          }
        }
      }
    } catch (e) {
      if (run === generation.current) fail(e);
    } finally {
      if (run === generation.current) busy.current = false;
    }
  }, [clip, caption, step, onComplete, fail]);
  useEffect(() => {
    if (step === 5) {
      setPhase('done');
      return;
    }
    if (!captions) {
      setMessage('Caption alignment is not available for this release.');
      setPhase('error');
      return;
    }
    if (optedIn.current) void begin();
    else setPhase('paused');
    return invalidate;
  }, [step, begin, invalidate]);
  useEffect(() => {
    dialog.current?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);
  useEffect(() => {
    const el = captionEnd.current?.closest('.cc-rules-captions');
    if (el)
      el.scrollTo({
        top: el.scrollHeight,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      });
  }, [word]);
  const resume = () => {
    const a = audio.current;
    if (!a || busy.current) return;
    if (!started.current) {
      optedIn.current = true;
      void begin();
      return;
    }
    optedIn.current = true;
    setMessage('');
    void a
      .play()
      .then(() => setPhase('playing'))
      .catch(fail);
  };
  const finish = async () => {
    const a = audio.current;
    if (!a || !clip || !started.current || busy.current || (!a.ended && !ended.current)) return;
    if (Math.abs(a.duration - clip.duration) > 0.6) {
      fail(Error('Recording version mismatch. Restart this recording.'));
      started.current = false;
      ended.current = false;
      return;
    }
    ended.current = true;
    busy.current = true;
    stop();
    setTime(a.duration);
    setPhase('saving');
    setMessage('');
    const run = generation.current;
    try {
      const s = await request('finish', step, attempt.current);
      if (run !== generation.current) return;
      if (!s.required) {
        onComplete();
        return;
      }
      setStep(s.step);
      if (s.step === 5) setPhase('done');
    } catch (e) {
      if (run === generation.current) {
        if (e instanceof Error && e.message.startsWith('Playback session changed')) ended.current = false;
        setMessage(e instanceof Error ? e.message : 'Unable to save progress');
        setPhase('error');
      }
    } finally {
      if (run === generation.current) busy.current = false;
    }
  };
  const complete = async () => {
    if (busy.current || step !== 5) return;
    busy.current = true;
    setPhase('saving');
    setMessage('');
    try {
      const s = await request('complete', 5, crypto.randomUUID());
      if (s.required) throw Error('Finish all recordings first');
      onComplete();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Unable to save completion');
      setPhase('done');
    } finally {
      busy.current = false;
    }
  };
  return (
    <div className="cc-rules-overlay">
      <div
        className="cc-rules-dialog"
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cc-rules-heading"
        tabIndex={-1}
      >
        <header>
          <SafeImg src="/cc-mark.svg" width={36} height={36} alt="CampusConnect" />
          <div>
            <small>CAMPUSCONNECT · BUGBOY</small>
            <strong>Community onboarding</strong>
          </div>
          <span>{Math.min(step + 1, 5)} / 5</span>
        </header>
        <div className="cc-rules-steps" aria-label="Recording progress">
          {RULES_AUDIO.map((c, i) => (
            <span key={c.name} className={i < step ? 'complete' : i === step ? 'active' : ''} />
          ))}
        </div>
        {step === 5 ? (
          <section className="cc-rules-done">
            <ShieldCheck size={52} />
            <p>YOU&apos;RE OFFICIALLY IN!</p>
            <h1 id="cc-rules-heading">Welcome to CampusConnect</h1>
            <p>Your campus. Your people. Your community.</p>
            <button disabled={phase === 'saving'} onClick={() => void complete()}>
              Enter CampusConnect <ArrowRight size={18} />
            </button>
            {message && <p role="alert">{message}</p>}
          </section>
        ) : (
          clip && (
            <>
              <div className="cc-rules-stage">
                <div className="cc-rules-copy">
                  <p className="cc-rules-kicker">{clip.label}</p>
                  <h1 id="cc-rules-heading">{clip.title}</h1>
                  <span className="cc-rules-playing">
                    <AudioLines size={16} />{' '}
                    {phase === 'playing'
                      ? 'Speaking'
                      : phase === 'saving'
                        ? 'Saving progress'
                        : phase === 'paused'
                          ? 'Audio paused'
                          : phase === 'error'
                            ? 'Playback needs attention'
                            : 'Preparing audio'}
                  </span>
                  <div className="cc-rules-captions" aria-label="Synchronized captions">
                    {caption?.words.slice(0, word + 1).map((w, i) => (
                      <span
                        key={i}
                        className={
                          i === word && time < w.end ? 'current cc-caption-active' : 'cc-caption-word'
                        }
                      >
                        {w.word}{' '}
                      </span>
                    ))}
                    <span ref={captionEnd} />
                  </div>
                </div>
                {step === 4 && (
                  <div className="cc-rules-gift" aria-live="polite">
                    {gift ? (
                      <div key={gift.rank}>
                        <span>{gift.place.toUpperCase()}</span>
                        <SafeImg src={gift.image} alt={gift.title} width={2048} height={2048} />
                        <h2>{gift.title}</h2>
                      </div>
                    ) : (
                      <>
                        <Trophy size={48} />
                        <p>Five rewards. One campus community.</p>
                      </>
                    )}
                  </div>
                )}
              </div>
              <audio
                key={clip.name}
                ref={audio}
                src={'/audio/rules/' + clip.name + '.mp3?v=' + RULES_VERSION + '-' + clip.sha256.slice(0, 12)}
                preload="auto"
                onPlay={() => {
                  stop();
                  sync();
                  setPhase('playing');
                }}
                onPause={() => {
                  stop();
                  if (started.current && !audio.current?.ended && !busy.current) setPhase('paused');
                }}
                onEnded={() => void finish()}
                onError={() => {
                  invalidate();
                  started.current = false;
                  ended.current = false;
                  fail(Error('Audio could not load. Retry this recording.'));
                }}
                onRateChange={() => {
                  if (audio.current && audio.current.playbackRate !== 1) audio.current.playbackRate = 1;
                }}
                onSeeking={() => {
                  const a = audio.current;
                  if (a && started.current && Math.abs(a.currentTime - lastTime.current) > 1.5)
                    a.currentTime = lastTime.current;
                }}
              />
              <progress
                max={clip.duration}
                value={Math.min(time, clip.duration)}
                aria-label="Recording playback progress"
              />
              <div className="cc-rules-bottom">
                <span>Listen to each recording to continue.</span>
                {message && <p role="alert">{message}</p>}
                {phase === 'playing' && <button onClick={() => audio.current?.pause()}>Pause audio</button>}
                {phase === 'paused' && <button onClick={resume}>Play / resume audio</button>}
                <button onClick={onLater}>Listen later</button>
                {phase === 'error' && captions && (
                  <button
                    onClick={() => {
                      if (ended.current) void finish();
                      else {
                        optedIn.current = true;
                        void begin();
                      }
                    }}
                  >
                    {ended.current ? 'Retry saving progress' : 'Retry recording'}
                  </button>
                )}
              </div>
            </>
          )
        )}
      </div>
    </div>
  );
}
