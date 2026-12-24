import React, { useEffect, useState } from 'react';
import { MOCK_PLAYERS } from '@/data/mockCricketData';
import { BackendPlayerSummaryDto, cricketApi } from '@/services/cricketApi';

interface AiIntelligenceView {
  name: string;
  summary: string;
  badge: string;
  tags: string[];
  contextLines: string[];
  isDemo: boolean;
}

export const AiPlayerIntelligencePage: React.FC = () => {
  const [realPlayers, setRealPlayers] = useState<BackendPlayerSummaryDto[]>([]);
  const [selectedId, setSelectedId] = useState(MOCK_PLAYERS[0].id);
  const [view, setView] = useState<AiIntelligenceView | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    cricketApi
      .getBackendPlayers()
      .then((rows) => {
        if (!active) return;
        setRealPlayers(rows);
        if (rows.length > 0) {
          setSelectedId(rows[0].id);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const demo = MOCK_PLAYERS.find((p) => p.id === selectedId);
    if (demo || (!selectedId.startsWith('cs-') && !selectedId.startsWith('cricapi-'))) {
      const p = demo || MOCK_PLAYERS[0];
      setView({
        name: p.name,
        summary: p.aiSummary,
        badge: 'Simulated Demo Lab',
        tags: ['Demo Sample Player', p.role, p.country],
        contextLines: [
          `Demo Batting Avg: ${p.stats.average}`,
          `Demo Strike Rate: ${p.stats.strikeRate}`,
          `Demo Form Index: ${p.formRating}/100`,
        ],
        isDemo: true,
      });
      return;
    }

    let active = true;
    setLoading(true);
    cricketApi
      .getPlayerAiIntelligence(selectedId)
      .then((res) => {
        if (!active) return;
        setView({
          name: res.playerName,
          summary: res.summary,
          badge: res.aiGenerated ? 'Gemini AI (Verified Data)' : 'Rule-Based Fallback (Neon Data)',
          tags: res.tags,
          contextLines: res.contextUsed,
          isDemo: false,
        });
      })
      .catch(() => {
        if (!active) return;
        const fallbackName = realPlayers.find((r) => r.id === selectedId)?.name || selectedId;
        setView({
          name: fallbackName,
          summary: 'Backend AI endpoint unreachable; unable to compute scouting summary.',
          badge: 'Provider Unavailable',
          tags: ['Backend Offline'],
          contextLines: [],
          isDemo: false,
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedId, realPlayers]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="font-headline text-display-md-mobile sm:text-display-md">
              AI Player Intelligence
            </h1>
            <span className="font-label text-[11px] uppercase px-2.5 py-0.5 rounded-full bg-light-soft-orange dark:bg-dark-soft-orange text-light-on-soft-orange dark:text-dark-on-soft-orange">
              {view?.badge || 'Simulated AI Lab'}
            </span>
          </div>
          <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Grounded player intelligence powered by Gemini AI when configured, with explicit Neon rule-based or demo fallbacks.
          </p>
        </div>

        <select
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          aria-label="Select player for AI intelligence"
          className="rounded bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline text-body-sm px-3 py-2"
        >
          {realPlayers.length > 0 && (
            <optgroup label="Verified Neon Players (Cricsheet / CricAPI)">
              {realPlayers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.country})
                </option>
              ))}
            </optgroup>
          )}
          <optgroup label="Demo Sample Players (Simulated)">
            {MOCK_PLAYERS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.countryCode}) — Demo
              </option>
            ))}
          </optgroup>
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline p-5 space-y-4">
          <h2 className="font-title text-headline-md">
            Scouting Analysis: {loading ? 'Analyzing...' : view?.name}
          </h2>
          <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {view?.summary}
          </p>

          {view && view.contextLines.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-light-outline dark:border-dark-outline">
              <p className="font-label text-label-sm uppercase text-light-primary dark:text-dark-primary">
                {view.isDemo ? 'Simulated Metrics Used' : 'Verified Neon Context Used'}
              </p>
              <ul className="space-y-1 text-body-sm font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {view.contextLines.map((line, i) => (
                  <li key={i}>• {line}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline p-5 space-y-3">
          <h2 className="font-title text-headline-md">Verified / Scouting Tags</h2>
          <div className="flex flex-wrap gap-2">
            {(view?.tags || []).map((tag) => (
              <span
                key={tag}
                className="px-3 py-1 rounded-full bg-light-soft-blue dark:bg-dark-soft-blue text-light-on-soft-blue dark:text-dark-on-soft-blue font-label text-label-sm"
              >
                {tag}
              </span>
            ))}
          </div>
          <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant pt-2">
            {view?.isDemo
              ? 'Demo Sample Player: metrics are simulated locally.'
              : 'Live Backend Mode: grounded strictly in Neon PostgreSQL records; uses Gemini when GEMINI_ENABLED=true, otherwise rule-based fallback.'}
          </p>
        </div>
      </div>
    </div>
  );
};
