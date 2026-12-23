'use client';
import { useEffect, useRef, useState } from 'react';
import { AudioLines } from 'lucide-react';
import styles from './campus.module.css';

const tracks = [
  ['reffer-clng', 'Referral challenge'],
  ['introduction', 'Welcome to BVM'],
  ['rules_Declar', 'Community rules'],
  ['rule_one', '1 · Personal boundaries'],
  ['rule_two', '2 · Respect everyone'],
  ['rule_thee', '3 · Grow the community'],
] as const;
type Word = { word: string; start: number; end: number };
type Caption = { name: string; words: Word[] };

export function BugBoyPlayer() {
  const [track, setTrack] = useState<string>(tracks[0][0]);
  const [failed, setFailed] = useState(false);
  const [words, setWords] = useState<Word[]>([]);
  const [time, setTime] = useState(0);
  const audio = useRef<HTMLAudioElement>(null);
  const intro = track === 'introduction';
  useEffect(() => {
    // A cached missing file can fail before React attaches onError.
    if (audio.current?.error) setFailed(true);
    const controller = new AbortController();
    void fetch(intro ? '/data/introduction-timings.json' : '/data/rules-timings.json', {
      signal: controller.signal,
    })
      .then((response) => response.json())
      .then((data: Caption | Caption[]) => {
        const clip = Array.isArray(data) ? data.find((c) => c.name === track) : data;
        if (!controller.signal.aborted && Array.isArray(clip?.words)) setWords(clip.words);
      })
      .catch(() => {}); // Missing captions must not prevent playback.
    return () => controller.abort();
  }, [track, intro]);
  const active = words.findIndex((w) => w.end > time);
  const first = active === -1 ? Math.max(0, words.length - 10) : Math.floor(active / 10) * 10;
  return (
    <div className={styles.player}>
      <label>
        <AudioLines size={20} /> BugBoy{' '}
        <select
          aria-label="BugBoy recording"
          value={track}
          onChange={(event) => {
            setTrack(event.target.value);
            setFailed(false);
            setTime(0);
            setWords([]);
          }}
        >
          {tracks.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <audio
        key={track}
        ref={audio}
        aria-label="BugBoy audio"
        controls
        preload="none"
        src={intro ? '/audio/introduction.mp3' : '/audio/rules/' + track + '.mp3'}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onError={() => setFailed(true)}
        onPlaying={() => setFailed(false)}
      />
      {failed ? (
        <p role="status">Recording unavailable. You can still read the rules and join.</p>
      ) : (
        words.length > 0 && (
          <p className={styles.caption}>
            {words.slice(first, first + 10).map(({ word, start }, index) => (
              <span key={index} className={time >= start && first + index === active ? styles.spoken : ''}>
                {word}{' '}
              </span>
            ))}
          </p>
        )
      )}
      {intro && (
        <p>This original welcome predates personal email registration. Both email types are now accepted.</p>
      )}
      {words.length > 0 && (
        <details>
          <summary>Read transcript</summary>
          <p>{words.map((w) => w.word).join(' ')}</p>
        </details>
      )}
    </div>
  );
}
