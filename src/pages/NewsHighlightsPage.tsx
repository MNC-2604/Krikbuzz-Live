import React, { useState } from 'react';
import { MOCK_NEWS } from '@/data/mockCricketData';

export const NewsHighlightsPage: React.FC = () => {
  const [category, setCategory] = useState<string>('ALL');
  const [selectedArticleId, setSelectedArticleId] = useState<string | null>(null);

  const filtered = MOCK_NEWS.filter((n) => category === 'ALL' || n.category === category);
  const activeArticle = MOCK_NEWS.find((n) => n.id === selectedArticleId);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-headline text-display-md-mobile sm:text-display-md">
          News &amp; Highlights
        </h1>
        <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Editorial match reports, tactical breakdowns, and simulated highlight reels.
        </p>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {['ALL', 'Match Report', 'Video Highlight', 'Analysis', 'Breaking'].map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-3.5 py-1.5 rounded-full font-label text-label-sm whitespace-nowrap ${
              category === cat
                ? 'bg-light-primary dark:bg-dark-primary text-white dark:text-dark-on-primary'
                : 'bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {filtered.map((item) => (
          <article
            key={item.id}
            className="p-5 rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline flex flex-col justify-between gap-4"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] font-label">
                <span className="px-2.5 py-0.5 rounded-full bg-light-soft-blue dark:bg-dark-soft-blue text-light-on-soft-blue dark:text-dark-on-soft-blue uppercase">
                  {item.category}
                </span>
                <span className="font-mono text-light-on-surface-variant">{item.publishedAt}</span>
              </div>
              <h2 className="font-title text-headline-md">{item.title}</h2>
              <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {item.summary}
              </p>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-light-outline dark:border-dark-outline text-body-sm">
              <span className="text-light-on-surface-variant">
                {item.author} • {item.readTime}
              </span>
              <button
                type="button"
                onClick={() => setSelectedArticleId(item.id)}
                className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline"
              >
                {item.isHighlight ? 'Preview Reel →' : 'Read Story →'}
              </button>
            </div>
          </article>
        ))}
      </div>

      {activeArticle && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedArticleId(null)}
        >
          <div
            className="w-full max-w-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="font-label text-label-sm uppercase text-light-secondary">
                {activeArticle.category} • Simulated Demo
              </span>
              <button
                type="button"
                onClick={() => setSelectedArticleId(null)}
                className="w-8 h-8 rounded flex items-center justify-center hover:bg-light-surface-elevated dark:hover:bg-dark-surface-elevated"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <h2 className="font-headline text-headline-lg">{activeArticle.title}</h2>
            <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {activeArticle.summary}
            </p>
            <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant bg-light-surface dark:bg-dark-surface p-3 rounded-lg">
              Full editorial body &amp; video stream will load from the CMS/Media backend once connected.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
