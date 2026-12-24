import React, { useEffect, useState } from 'react';
import { MOCK_PREDICTIONS } from '@/data/mockCricketData';
import { useApp } from '@/context/AppContext';
import { useAuth } from '@/context/AuthContext';
import { cricketApi, BackendPredictionDto } from '@/services/cricketApi';
import { ApiError } from '@/services/apiClient';

export const PredictionsPage: React.FC = () => {
  const { userPredictions, submitPrediction, showToast } = useApp();
  const { isAuthenticated } = useAuth();
  const [backendPredictions, setBackendPredictions] = useState<BackendPredictionDto[]>([]);
  const [overNumber, setOverNumber] = useState(19);
  const [overBucket, setOverBucket] = useState<'0-5' | '6-10' | '11+'>('6-10');

  useEffect(() => {
    if (!isAuthenticated) return;
    cricketApi
      .getMyMatchPredictions('ind-aus-t20-1')
      .then(setBackendPredictions)
      .catch(() => {});
  }, [isAuthenticated]);

  const handleBackendOverPredict = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await cricketApi.submitOverPrediction('ind-aus-t20-1', 2, overNumber, overBucket);
      setBackendPredictions((prev) => [...prev, created]);
      showToast(`Over ${overNumber} prediction (${overBucket}) submitted to backend!`, 'success');
    } catch (err) {
      if (err instanceof ApiError) {
        showToast(err.message, 'warning');
      }
    }
  };

  const lockedCount = Object.keys(userPredictions).length + backendPredictions.length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="font-headline text-display-md-mobile sm:text-display-md">Predictions</h1>
            <span className="font-label text-[11px] uppercase px-2.5 py-0.5 rounded-full bg-light-soft-orange dark:bg-dark-soft-orange text-light-on-soft-orange dark:text-dark-on-soft-orange">
              Demo Points Only • No Real Money
            </span>
          </div>
          <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Lock simulated match predictions or submit over-by-over predictions to the backend.
          </p>
        </div>

        <div className="px-4 py-2 rounded-lg bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline font-mono text-mono-sm">
          Locked Picks: <strong className="text-light-primary dark:text-dark-primary">{lockedCount}</strong>
        </div>
      </div>

      {isAuthenticated && (
        <form
          onSubmit={handleBackendOverPredict}
          className="p-4 rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline flex flex-wrap items-end gap-3"
        >
          <div>
            <label className="block font-label text-label-sm mb-1">Target Over (IND vs AUS)</label>
            <input
              type="number"
              min={1}
              max={20}
              value={overNumber}
              onChange={(e) => setOverNumber(Number(e.target.value))}
              className="w-28 rounded bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline px-3 py-1.5 text-body-sm"
            />
          </div>
          <div>
            <label className="block font-label text-label-sm mb-1">Runs Bucket</label>
            <select
              value={overBucket}
              onChange={(e) => setOverBucket(e.target.value as '0-5' | '6-10' | '11+')}
              className="rounded bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline px-3 py-1.5 text-body-sm"
            >
              <option value="0-5">0-5 runs</option>
              <option value="6-10">6-10 runs</option>
              <option value="11+">11+ runs</option>
            </select>
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded bg-light-primary text-white font-label text-label-sm"
          >
            Submit Over Prediction
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {MOCK_PREDICTIONS.map((market) => {
          const picked = userPredictions[market.id];
          return (
            <div
              key={market.id}
              className="p-5 rounded-xl bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <span>{market.matchLabel}</span>
                  <span className="text-light-secondary">+{market.pointsReward} pts</span>
                </div>
                <h2 className="font-title text-title-md mt-2">{market.question}</h2>
                <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                  Closes in {market.closesIn}
                </p>
              </div>

              <div className="space-y-2.5">
                {market.options.map((opt) => {
                  const isPicked = picked === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => submitPrediction(market.id, opt.id, opt.label)}
                      className={`w-full text-left p-3 rounded-lg border transition-all ${
                        isPicked
                          ? 'bg-light-soft-blue dark:bg-dark-soft-blue border-light-primary dark:border-dark-primary'
                          : 'bg-light-surface dark:bg-dark-surface border-light-outline dark:border-dark-outline hover:border-light-primary/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-label text-label-sm">{opt.label}</span>
                        <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary">
                          {opt.odds}
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 w-full rounded-full bg-light-surface-elevated dark:bg-dark-surface-elevated overflow-hidden">
                        <div
                          className="h-full bg-light-secondary"
                          style={{ width: `${opt.communityPct}%` }}
                        />
                      </div>
                      <p className="text-[11px] font-mono text-light-on-surface-variant mt-1">
                        {opt.communityPct}% community (Demo)
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
