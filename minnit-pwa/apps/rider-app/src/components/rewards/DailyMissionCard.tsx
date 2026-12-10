'use client';

import React from 'react';
import { Target, CheckCircle2, Sparkles, Clock } from 'lucide-react';
import type { DailyMissionData } from '@/types/rewards';

interface DailyMissionCardProps {
  data: DailyMissionData;
  isClaiming: boolean;
  onClaim: () => void;
}

export const DailyMissionCard: React.FC<DailyMissionCardProps> = ({
  data,
  isClaiming,
  onClaim,
}) => {
  const target = Math.max(1, data.target_deliveries || 10);
  const completed = Math.max(0, data.completed_deliveries || 0);
  const remaining = Math.max(0, target - completed);
  const pct = Math.min(100, Math.round((completed / target) * 100));

  const isClaimed = data.status === 'CLAIMED';
  const isUnlocked = data.status === 'UNLOCKED' || (!isClaimed && completed >= target);

  return (
    <div
      className={`rounded-3xl border p-5 transition-all ${
        isClaimed
          ? 'bg-emerald-50/60 border-emerald-300 shadow-2xs'
          : isUnlocked
          ? 'bg-white border-2 border-emerald-500 shadow-md shadow-emerald-500/10'
          : 'bg-white border-slate-200/90 shadow-soft'
      }`}
    >
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-2xl bg-emerald-100 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
            <Target className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900 leading-tight">
              Daily Mission
            </h3>
            <p className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
              <Clock className="w-3 h-3 text-slate-400" />
              Resets midnight IST
            </p>
          </div>
        </div>

        <div className="text-right">
          <span className="inline-block text-xs font-black font-mono text-emerald-800 bg-emerald-100 border border-emerald-300/80 px-2.5 py-1 rounded-xl">
            Reward: ₹{data.reward_amount}
          </span>
        </div>
      </div>

      {/* Main Counter */}
      <div className="flex items-baseline justify-between mb-2">
        <div className="flex items-baseline gap-1.5">
          <span className="text-3xl font-black text-slate-900 font-mono leading-none">
            {completed}
          </span>
          <span className="text-sm font-bold text-slate-500">
            / {target} Deliveries
          </span>
        </div>

        <span
          className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
            isClaimed
              ? 'bg-emerald-600 text-white border-emerald-600'
              : isUnlocked
              ? 'bg-amber-100 text-amber-900 border-amber-300 animate-pulse'
              : 'bg-slate-100 text-slate-600 border-slate-200'
          }`}
        >
          {isClaimed ? 'Completed' : isUnlocked ? 'Ready to Claim' : 'In Progress'}
        </span>
      </div>

      {/* Progress Bar */}
      <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200/80 mb-3">
        <div
          className={`h-full rounded-full transition-all duration-500 ${
            isClaimed || isUnlocked
              ? 'bg-gradient-to-r from-emerald-500 to-teal-500'
              : 'bg-emerald-600'
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* Status Message & Claim CTA */}
      {isClaimed ? (
        <div className="flex items-center gap-2 rounded-2xl bg-emerald-100/70 border border-emerald-200 px-3.5 py-2.5 text-xs font-bold text-emerald-800">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            Mission accomplished! ₹{data.reward_amount} credited to your Rewards Wallet.
          </span>
        </div>
      ) : isUnlocked ? (
        <button
          type="button"
          disabled={isClaiming}
          onClick={onClaim}
          className="w-full py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs uppercase tracking-wider shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {isClaiming ? (
            <>
              <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
              <span>Crediting ₹{data.reward_amount}...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>Claim ₹{data.reward_amount} Mission Reward</span>
            </>
          )}
        </button>
      ) : (
        <p className="text-xs font-semibold text-slate-600">
          Complete <strong className="text-emerald-700 font-black">{remaining} more</strong>{' '}
          {remaining === 1 ? 'delivery' : 'deliveries'} today to earn{' '}
          <strong className="text-slate-900">₹{data.reward_amount}</strong>.
        </p>
      )}
    </div>
  );
};
