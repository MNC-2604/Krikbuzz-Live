import React, { useEffect, useRef, useState } from 'react';
import { CricketMatch, DeliveryEvent, DeliveryOutcomeType, StreamConnectionStatus } from '@/types/cricket';
import { ballByBallService, mergeDeliveryBySequence } from '@/services/ballByBallService';
import { BackendCommentaryDto, BackendBallDeliveryDto, cricketApi } from '@/services/cricketApi';
import { stompService } from '@/services/stompClient';
import { DeliveryBadge } from '@/components/DeliveryBadge';

function formatDeliveryLocalTime(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return isoTimestamp;
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

interface BallByBallLiveCentreProps {
  match: CricketMatch;
}

export const BallByBallLiveCentre: React.FC<BallByBallLiveCentreProps> = ({ match }) => {
  const [feedMode, setFeedMode] = useState<'demo' | 'live-ws'>('demo');
  const [deliveries, setDeliveries] = useState<DeliveryEvent[]>(() =>
    ballByBallService.getInitialDeliveries(match.id),
  );
  const [aiCommentaryBySeq, setAiCommentaryBySeq] = useState<Record<number, BackendCommentaryDto>>({});
  const [isStreaming, setIsStreaming] = useState(true);
  const [status, setStatus] = useState<StreamConnectionStatus>('simulated-active');
  const [autoScroll, setAutoScroll] = useState(true);
  const commentaryEndRef = useRef<HTMLDivElement | null>(null);

  const mapBackendBallToEvent = (b: BackendBallDeliveryDto): DeliveryEvent => ({
    sequence: b.sequenceNumber,
    matchId: b.matchId,
    innings: b.inningsNumber,
    maxOvers: 20,
    targetRuns: null,
    over: b.overNumber,
    ball: b.ballNumber,
    legalBallsInInnings:
      Number(b.oversDisplay.split('.')[0] || 0) * 6 + Number(b.oversDisplay.split('.')[1] || 0),
    overBall: b.overBall,
    isLegalDelivery: b.legalDelivery,
    isOverComplete: b.legalDelivery && b.ballNumber === 6,
    inningsComplete: b.inningsCompleted,
    inningsStatusNote: b.resultNote || 'Live Backend Feed',
    outcome: (b.outcome as DeliveryOutcomeType) || '0',
    runsScored: b.runsScored,
    batRuns: b.batRuns,
    extras: {
      type: (b.extraType as DeliveryEvent['extras']['type']) || 'NONE',
      runs: b.extraRuns,
    },
    extrasSummary: { wide: 0, noBall: 0, bye: 0, legBye: 0, total: b.extraRuns },
    isWicket: b.wicket,
    fallOfWickets: [],
    totalScore: {
      runs: b.totalScoreRuns,
      wickets: b.totalScoreWickets,
      overs: b.oversDisplay,
      crr: b.runRate,
      rrr: null,
    },
    striker: { name: b.strikerName, runs: 0, balls: 0, fours: 0, sixes: 0, sr: '0.0' },
    nonStriker: { name: b.nonStrikerName, runs: 0, balls: 0, fours: 0, sixes: 0, sr: '0.0' },
    bowler: { name: b.bowlerName, overs: '0.0', legalBallsBowled: 0, maidens: 0, runs: 0, wickets: 0, econ: '0.00' },
    commentary: b.commentary,
    deliveryTimestamp: b.deliveryTimestamp,
    receivedAt: new Date().toISOString(),
    isSimulated: false,
  });

  // Reset deliveries when selected match or feed mode changes
  useEffect(() => {
    if (feedMode === 'demo') {
      setDeliveries(ballByBallService.getInitialDeliveries(match.id));
    } else {
      setDeliveries([]);
      setAiCommentaryBySeq({});
    }
  }, [match.id, feedMode]);

  // Variable-interval simulated stream OR Spring Boot STOMP WebSocket subscription
  useEffect(() => {
    if (feedMode === 'live-ws') {
      setStatus('reconnecting');
      let active = true;

      // Initial catch-up via REST
      cricketApi
        .getBallsSince(match.id, 0)
        .then((balls) => {
          if (!active) return;
          balls.forEach((b) => {
            setDeliveries((prev) => mergeDeliveryBySequence(prev, mapBackendBallToEvent(b)));
          });
        })
        .catch(() => {
          if (active) setStatus('ws-disconnected');
        });

      cricketApi
        .getMatchCommentary(match.id)
        .then((list) => {
          if (!active) return;
          const map: Record<number, BackendCommentaryDto> = {};
          list.forEach((c) => {
            map[c.sequenceNumber] = c;
          });
          setAiCommentaryBySeq(map);
        })
        .catch(() => {});

      const client = stompService.connect({
        onConnect: () => {
          if (!active) return;
          setStatus('live-connected');
          stompService.subscribeJson<BackendBallDeliveryDto>(
            `/topic/matches/${match.id}/deliveries`,
            (ball) => {
              setDeliveries((prev) => mergeDeliveryBySequence(prev, mapBackendBallToEvent(ball)));
            },
          );
          stompService.subscribeJson<BackendCommentaryDto>(
            `/topic/matches/${match.id}/commentary`,
            (comm) => {
              setAiCommentaryBySeq((prev) => ({ ...prev, [comm.sequenceNumber]: comm }));
            },
          );
        },
        onDisconnect: () => {
          if (active) setStatus('ws-disconnected');
        },
        onError: () => {
          if (active) setStatus('ws-disconnected');
        },
      });

      return () => {
        active = false;
        if (client.connected) stompService.disconnect();
      };
    }

    if (!isStreaming) {
      setStatus('paused');
      return;
    }

    const unsubscribe = ballByBallService.subscribe(
      match.id,
      (newEvent) => {
        setDeliveries((prev) => mergeDeliveryBySequence(prev, newEvent));
      },
      setStatus,
    );

    return unsubscribe;
  }, [match.id, isStreaming, feedMode]);

  // Auto-scroll to latest delivery when a new delivery arrives
  useEffect(() => {
    if (autoScroll && commentaryEndRef.current) {
      commentaryEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [deliveries.length, autoScroll]);

  const latest = deliveries[deliveries.length - 1];
  const lastSix = deliveries.slice(-6);

  const handleReplaySync = () => {
    setStatus('reconnecting');
    const lastSeq = deliveries.length > 1 ? deliveries[deliveries.length - 2].sequence : 0;
    window.setTimeout(() => {
      const replayed = ballByBallService.replaySince(match.id, lastSeq);
      setDeliveries((prev) => {
        const existingSeqs = new Set(prev.map((d) => d.sequence));
        const merged = [...prev, ...replayed.filter((r) => !existingSeqs.has(r.sequence))];
        return merged.sort((a, b) => a.sequence - b.sequence);
      });
      setStatus(isStreaming ? 'simulated-active' : 'paused');
    }, 350);
  };

  if (!latest) {
    return (
      <section className="rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-label text-label-sm uppercase text-light-secondary">
            Live Backend Mode ({status})
          </span>
          <button
            type="button"
            onClick={() => setFeedMode('demo')}
            className="px-3 py-1.5 rounded bg-light-primary text-white font-label text-label-sm"
          >
            Switch to Demo Mode
          </button>
        </div>
        <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          No live deliveries received from Spring Boot WebSocket (`/ws-cricket`) yet. Live mode never generates synthetic deliveries.
        </p>
      </section>
    );
  }

  return (
    <section
      aria-label="Automatic Ball-by-Ball Live Match Centre"
      className="rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline overflow-hidden"
    >
      {/* Top Broadcast Scoreboard Header */}
      <div className="bg-light-deep-blue text-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-light-secondary text-white font-label text-[11px] uppercase">
              <span
                className={`w-1.5 h-1.5 rounded-full bg-white ${
                  status === 'simulated-active' && !latest.inningsComplete ? 'animate-pulse' : ''
                }`}
              />
              {latest.inningsComplete
                ? latest.isSimulated
                  ? 'Innings Complete (Simulated Demo)'
                  : 'Innings Complete (Live)'
                : status === 'reconnecting'
                ? 'Replaying Sequence...'
                : status === 'live-connected'
                ? match.dataState === 'DELAYED'
                  ? 'Live Backend (Delayed Provider)'
                  : 'Live Provider Stream'
                : status === 'ws-disconnected'
                ? match.dataState === 'PROVIDER_UNAVAILABLE'
                  ? 'Provider Unavailable'
                  : 'Waiting for Live Provider / WS'
                : isStreaming
                ? 'Variable Demo Stream (Simulated)'
                : 'Demo Stream Paused'}
            </span>
            <span className="font-mono text-[11px] text-white/75">
              {feedMode === 'live-ws' && status === 'live-connected'
                ? `Spring Boot WS Connected • ${match.dataState || 'LIVE'} (Seq #${latest.sequence})`
                : `Simulated Demo Feed • Spring Boot WS Disconnected (Seq #${latest.sequence})`}
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setFeedMode((m) => (m === 'demo' ? 'live-ws' : 'demo'))}
              className="px-3 py-1 rounded bg-white/15 hover:bg-white/25 font-label text-[12px] transition-colors"
            >
              {feedMode === 'demo' ? 'Switch to Live Backend' : 'Switch to Demo Mode'}
            </button>
            {feedMode === 'demo' && (
              <button
                type="button"
                onClick={() => setIsStreaming((v) => !v)}
                className="px-3 py-1 rounded bg-white/10 hover:bg-white/20 font-label text-[12px] transition-colors"
              >
                {isStreaming ? 'Pause Demo' : 'Resume Demo'}
              </button>
            )}
            <button
              type="button"
              onClick={handleReplaySync}
              className="px-3 py-1 rounded bg-white/10 hover:bg-white/20 font-label text-[12px] transition-colors"
              title="Simulate WebSocket reconnect & sequence replay"
            >
              Replay Sync
            </button>
          </div>
        </div>

        {/* Team Names, Innings Score, Overs, CRR & RRR */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="text-body-sm text-white/75">
              {match.series} • Innings {latest.innings}
              {latest.targetRuns ? ` • Target ${latest.targetRuns}` : ''}
            </p>
            <div className="flex items-baseline gap-3 flex-wrap">
              <span className="font-title text-headline-md">
                {match.teamA.name} ({match.teamA.code}) vs {match.teamB.code}
              </span>
              <span className="font-title text-display-lg-mobile sm:text-display-lg tabular-nums">
                {latest.totalScore.runs}/{latest.totalScore.wickets}
              </span>
              <span className="font-mono text-mono-md text-white/80 tabular-nums">
                ({latest.totalScore.overs} ov)
              </span>
            </div>
            <p className="font-label text-label-sm text-light-secondary">
              {latest.inningsStatusNote}
            </p>
          </div>

          <div className="flex items-center gap-3 font-mono tabular-nums flex-wrap">
            <div className="px-3 py-1.5 rounded-lg bg-white/10">
              <p className="text-[10px] uppercase text-white/65">Over</p>
              <p className="text-title-md font-semibold">#{latest.over + 1}</p>
            </div>
            <div className="px-3 py-1.5 rounded-lg bg-white/10">
              <p className="text-[10px] uppercase text-white/65">CRR</p>
              <p className="text-title-md font-semibold text-white">{latest.totalScore.crr}</p>
            </div>
            {latest.totalScore.rrr && (
              <div className="px-3 py-1.5 rounded-lg bg-light-secondary/20 border border-light-secondary/40">
                <p className="text-[10px] uppercase text-light-secondary">RRR</p>
                <p className="text-title-md font-semibold text-light-secondary">
                  {latest.totalScore.rrr}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Striker, Non-Striker & Bowler */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-white/15">
          <div className="rounded-lg bg-white/10 p-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="font-label text-[11px] uppercase text-light-secondary">Striker *</p>
              <p className="font-title text-title-md truncate">{latest.striker.name}</p>
              <p className="font-mono text-[11px] text-white/70 tabular-nums">
                {latest.striker.fours}x4 • {latest.striker.sixes}x6 • SR {latest.striker.sr}
              </p>
            </div>
            <span className="font-mono text-headline-md font-bold tabular-nums shrink-0">
              {latest.striker.runs}
              <span className="text-[12px] font-normal text-white/75">({latest.striker.balls})</span>
            </span>
          </div>

          <div className="rounded-lg bg-white/10 p-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="font-label text-[11px] uppercase text-white/65">Non-Striker</p>
              <p className="font-title text-title-md truncate">{latest.nonStriker.name}</p>
              <p className="font-mono text-[11px] text-white/70 tabular-nums">
                {latest.nonStriker.fours}x4 • {latest.nonStriker.sixes}x6 • SR {latest.nonStriker.sr}
              </p>
            </div>
            <span className="font-mono text-headline-md font-bold tabular-nums shrink-0">
              {latest.nonStriker.runs}
              <span className="text-[12px] font-normal text-white/75">({latest.nonStriker.balls})</span>
            </span>
          </div>

          <div className="rounded-lg bg-white/10 p-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="font-label text-[11px] uppercase text-white/65">Bowler</p>
              <p className="font-title text-title-md truncate">{latest.bowler.name}</p>
              <p className="font-mono text-[11px] text-white/70 tabular-nums">
                ECON {latest.bowler.econ} • M {latest.bowler.maidens}
              </p>
            </div>
            <span className="font-mono text-mono-md font-semibold tabular-nums shrink-0">
              {latest.bowler.overs}-{latest.bowler.maidens}-{latest.bowler.runs}-{latest.bowler.wickets}
            </span>
          </div>
        </div>
      </div>

      {/* Last Over Visual Timeline (Latest 6 Deliveries) */}
      <div className="px-5 py-3.5 bg-light-surface dark:bg-dark-surface border-b border-light-outline dark:border-dark-outline flex flex-wrap items-center justify-between gap-3">
        <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Last 6 Balls
        </span>
        <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar py-0.5">
          {lastSix.map((d) => (
            <div key={d.sequence} className="flex flex-col items-center gap-1 shrink-0">
              <DeliveryBadge outcome={d.outcome} />
              <span className="font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {d.overBall}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Innings Extras & Fall of Wickets */}
      <div className="px-5 py-3 bg-light-surface-elevated/50 dark:bg-dark-surface-elevated/40 border-b border-light-outline dark:border-dark-outline flex flex-wrap items-center justify-between gap-3 text-body-sm">
        <div className="flex items-center gap-2 flex-wrap font-mono text-[12px]">
          <span className="font-label uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Extras ({latest.extrasSummary.total}):
          </span>
          <span>WD {latest.extrasSummary.wide}</span>
          <span>• NB {latest.extrasSummary.noBall}</span>
          <span>• B {latest.extrasSummary.bye}</span>
          <span>• LB {latest.extrasSummary.legBye}</span>
        </div>

        {latest.fallOfWickets.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap text-[12px]">
            <span className="font-label uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
              FOW:
            </span>
            {latest.fallOfWickets.map((fow) => (
              <span
                key={fow.wicketNumber}
                className="px-2 py-0.5 rounded bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline font-mono tabular-nums"
                title={`${fow.batterName} ${fow.dismissal}`}
              >
                {fow.score}-{fow.wicketNumber} ({fow.overBall})
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Detailed Chronological Ball-by-Ball Commentary */}
      <div className="p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-title text-headline-md">
            Ball-by-Ball Commentary ({deliveries.length} Simulated Deliveries)
          </h3>
          <label className="inline-flex items-center gap-2 text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-pointer">
            <input
              type="checkbox"
              checked={autoScroll}
              onChange={(e) => setAutoScroll(e.target.checked)}
              className="rounded text-light-primary focus:ring-light-primary"
            />
            <span>Auto-scroll to latest</span>
          </label>
        </div>

        <div className="max-h-80 overflow-y-auto space-y-2.5 pr-1">
          {deliveries.map((d, idx) => {
            const isLatest = idx === deliveries.length - 1;
            return (
              <div
                key={d.sequence}
                className={`p-3.5 rounded-lg border transition-colors ${
                  isLatest
                    ? 'bg-light-soft-blue/50 dark:bg-dark-soft-blue/40 border-light-primary/40 dark:border-dark-primary/40'
                    : 'bg-light-surface dark:bg-dark-surface border-light-outline dark:border-dark-outline'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="flex flex-col items-center gap-1 shrink-0 pt-0.5 min-w-[52px]">
                    <span className="font-mono text-mono-sm font-semibold tabular-nums text-light-primary dark:text-dark-primary">
                      {d.overBall}
                    </span>
                    <DeliveryBadge outcome={d.outcome} size="sm" />
                    <span
                      className="font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums text-center leading-tight"
                      title={
                        d.isSimulated
                          ? `Simulated Demo ISO: ${d.deliveryTimestamp}`
                          : `Provider ISO: ${d.deliveryTimestamp}`
                      }
                    >
                      {formatDeliveryLocalTime(d.deliveryTimestamp)}
                    </span>
                  </div>

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-light-surface-elevated dark:bg-dark-surface-elevated tabular-nums">
                          Score: {d.totalScore.runs}/{d.totalScore.wickets}
                        </span>
                        {d.extras.type !== 'NONE' && (
                          <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-light-soft-orange dark:bg-dark-soft-orange text-light-on-soft-orange dark:text-dark-on-soft-orange">
                            Extra: {d.extras.type} (+{d.extras.runs})
                          </span>
                        )}
                        {d.isWicket && d.wicketInfo && (
                          <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-light-live-container dark:bg-dark-live-container text-light-on-live-container dark:text-dark-on-live-container">
                            {d.wicketInfo}
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Seq #{d.sequence} • {d.isSimulated ? 'DEMO' : 'LIVE'} •{' '}
                        {formatDeliveryLocalTime(d.deliveryTimestamp)}
                      </span>
                    </div>
                    <p className="text-body-sm text-light-on-surface dark:text-dark-on-surface leading-relaxed">
                      {aiCommentaryBySeq[d.sequence]?.commentary || d.commentary}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
          <div ref={commentaryEndRef} />
        </div>
      </div>
    </section>
  );
};
