'use client';
import { useEffect, useRef } from 'react';
import { Volume2, AudioLines, CheckCircle2, LoaderCircle } from 'lucide-react';
import { CampusScene } from './campus-scene';
import { CampusBrand } from './campus-brand';
import { CampusAccountChoice } from './campus-account-choice';
import { useIntro } from './intro-provider';
export function IntroScene() {
  const { phase, words, count, spoken, progress, message, start, pause, resume, continueWithoutAudio } =
    useIntro();
  const bottom = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = bottom.current?.closest('.cc-intro-transcript');
    if (el)
      el.scrollTo({
        top: el.scrollHeight,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      });
  }, [count]);
  if (phase === 'done') return <CampusAccountChoice />;
  const status =
    phase === 'playing'
      ? 'Speaking'
      : phase === 'buffering'
        ? 'Buffering audio'
        : phase === 'finishing'
          ? 'Introduction complete'
          : phase === 'interrupted'
            ? 'Audio interrupted'
            : phase === 'error'
              ? 'Attention needed'
              : phase === 'ready'
                ? 'Ready to begin'
                : 'Preparing introduction';
  return (
    <main className="cc-campus-intro">
      <CampusScene view="account" />
      <header>
        <CampusBrand />
        <small>BVM · INTRODUCTION</small>
      </header>
      <div className="cc-intro-layout">
        <section className="cc-intro-dialogue" aria-labelledby="cc-intro-title">
          <div className="cc-intro-speaker">
            <span className="cc-intro-avatar">
              <AudioLines size={25} />
            </span>
            <div>
              <p>YOUR CAMPUS GUIDE</p>
              <h1 id="cc-intro-title">BugBoy</h1>
            </div>
            <span className="cc-intro-status" role="status">
              {phase === 'playing' ? (
                <button
                  type="button"
                  aria-label="Pause audio"
                  title="Pause audio"
                  onClick={pause}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 7,
                    padding: 0,
                    background: 'none',
                    color: 'inherit',
                    font: 'inherit',
                    border: 0,
                    cursor: 'pointer',
                  }}
                >
                  <Volume2 size={16} />
                  {status}
                </button>
              ) : phase === 'finishing' ? (
                <CheckCircle2 size={16} />
              ) : phase === 'starting' || phase === 'buffering' || phase === 'checking' ? (
                <LoaderCircle size={16} />
              ) : null}
              {phase !== 'playing' && status}
            </span>
          </div>
          <div className="cc-intro-transcript" aria-label="Synchronized introduction captions" tabIndex={0}>
            <p>
              {words.slice(0, count).map((w, i) => (
                <span key={i} className={i === spoken ? 'cc-caption-active' : 'cc-caption-word'}>
                  {w.paragraph && (
                    <>
                      <br />
                      <br />
                    </>
                  )}
                  {w.word}{' '}
                </span>
              ))}
              {phase === 'playing' && <i className="cc-intro-cursor" aria-hidden="true" />}
              <span ref={bottom} />
            </p>
            {count === 0 && (
              <p className="cc-intro-placeholder">
                {phase === 'ready'
                  ? 'Tap below to hear the welcome message.'
                  : phase === 'error'
                    ? 'The introduction could not start.'
                    : 'Welcome to your campus. Preparing the recording…'}
              </p>
            )}
          </div>
          <div
            className="cc-intro-progress"
            aria-label="Introduction progress"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress * 100)}
          >
            <i style={{ width: progress * 100 + '%' }} />
          </div>
          {message && (
            <p role="alert" className="cc-intro-message">
              {message}
            </p>
          )}
          {phase === 'ready' || phase === 'error' ? (
            <button className="cc-campus-primary" onClick={start}>
              {phase === 'ready' ? 'Play introduction' : 'Retry introduction'}
            </button>
          ) : phase === 'interrupted' ? (
            <button className="cc-campus-primary" onClick={resume}>
              Resume audio
            </button>
          ) : null}
          {phase === 'error' && (
            <button className="cc-campus-secondary" onClick={continueWithoutAudio}>
              Continue to account options
            </button>
          )}
          <small className="cc-intro-footnote">
            Audio-synchronized welcome · Your account options appear after the recording ends.
          </small>
        </section>
      </div>
    </main>
  );
}
