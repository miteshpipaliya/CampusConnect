'use client';
import { campusTopic } from '@/lib/core/campus-topics';
import { SocialPanels } from './social-panels';
import { FeedList } from './feed/feed-list';
import { PanelErrorBoundary } from './panel-error-boundary';
import { CreateComposer } from './create-composer';
import { LiveStories } from './live-stories';
import { useSearchParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

export function ConnectedFeed() {
  const router = useRouter(),
    params = useSearchParams(),
    [section, setSection] = useState('home'),
    [composeOpen, setComposeOpen] = useState(false),
    [epoch, setEpoch] = useState(0);
  useEffect(() => {
    const s = params.get('section') || 'home';
    if (s === 'chat') {
      window.location.replace('/messages');
      return;
    }
    if (s === 'community') {
      window.location.replace('/communities');
      return;
    }
    setSection(s);
    setComposeOpen(params.get('compose') === '1');
  }, [params]);
  return (
    <section className="cc-feed-col">
      <SocialPanels section={section} />
      {composeOpen && (
        <CreateComposer
          initialTag={campusTopic(params.get('topic'))?.[0] ?? ''}
          key={(params.get('kind') || 'choose') + params.get('topic')}
          {...(params.get('kind') === 'post'
            ? { initialKind: 'post' as const }
            : params.get('kind') === 'story'
              ? { initialKind: 'story' as const }
              : params.get('kind') === 'reel'
                ? { initialKind: 'reel' as const }
                : {})}
          onClose={() => {
            setComposeOpen(false);
            router.replace('/home', { scroll: false });
          }}
          onPublished={() => setEpoch((n) => n + 1)}
        />
      )}{' '}
      {(section === 'home' || section === 'community') && (
        <>
          <PanelErrorBoundary label="Stories">
            <LiveStories key={epoch} />
          </PanelErrorBoundary>
          <PanelErrorBoundary label="Home feed">
            <FeedList epoch={epoch} />
          </PanelErrorBoundary>
        </>
      )}
    </section>
  );
}
