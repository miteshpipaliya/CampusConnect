'use client';

export default function HomeError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main role="alert" className="cc-empty" style={{ margin: '24px auto', maxWidth: 560, padding: 24 }}>
      <h2>Home could not finish loading</h2>
      <p>Your account and posts are safe. This may be a temporary network or service issue.</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
        <button type="button" className="primary-button" onClick={reset}>Try again</button>
        <a className="primary-button" href="/home">Reload Home</a>
      </div>
    </main>
  );
}
