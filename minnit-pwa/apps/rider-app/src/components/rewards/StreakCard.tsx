'use client';

import React, { useState } from 'react';
import { Flame, Check, Sparkles, Info, ChevronDown, ChevronUp } from 'lucide-react';
import type { StreakData } from '@/types/rewards';

interface StreakCardProps {
  data: StreakData;
  isClaiming: boolean;
  onClaimStreak: (cycleNumber?: number) => void;
}

export const StreakCard: React.FC<StreakCardProps> = ({
  data,
  isClaiming,
  onClaimStreak,
}) => {
  const [showRule, setShowRule] = useState(false);

  const requiredDays = Math.max(1, data.required_days || 7);
  const currentDays = Math.min(requiredDays, Math.max(0, data.current_streak_days || 0));
  const remainingDays = Math.max(0, requiredDays - currentDays);
  const hasClaimable = Boolean(data.claimable_streak);

  const dayNumbers = Array.from({ length: requiredDays }, (_, idx) => idx + 1);

  return (
    <div
      className={`rounded-3xl border p-5 transition-all ${
        hasClaimable
          ? 'bg-gradient-to-br from-amber-50/80 via-white to-emerald-50/70 border-2 border-emerald-500 shadow-md'
          : 'bg-white border-slate-200/90 shadow-soft'
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          <div className="relative w-12 h-12 rounded-2xl bg-gradient-to-br from-orange-500 to-amber-500 flex items-center justify-center shadow-md shadow-orange-500/25 shrink-0">
            <Flame className="w-7 h-7 text-white fill-amber-200 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-black uppercase tracking-wider text-orange-700 bg-orange-50 border border-orange-200 px-2 py-0.5 rounded-full">
                7-Day Streak
              </span>
              {data.total_streaks_completed > 0 && (
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                  {data.total_streaks_completed}x Won
                </span>
              )}
            </div>
            <h3 className="text-lg font-black text-slate-900 tracking-tight mt-0.5">
              {currentDays} / {requiredDays} ACTIVE DAYS
            </h3>
          </div>
        </div>

        <span className="text-xs font-black font-mono text-emerald-800 bg-emerald-100 border border-emerald-300/80 px-2.5 py-1 rounded-xl shrink-0">
          Reward: ₹{data.reward_amount}
        </span>
      </div>

      {/* 7 Individual Day Indicators */}
      <div className="grid grid-cols-7 gap-1.5 mb-3.5">
        {dayNumbers.map((dayNum) => {
          const isCompleted = dayNum <= currentDays;
          const dateLabel = data.active_dates?.[dayNum - 1]
            ? new Date(`${data.active_dates[dayNum - 1]}T00:00:00+05:30`).toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'short',
              })
            : null;

          return (
            <div
              key={dayNum}
              className={`flex flex-col items-center justify-center py-2 px-1 rounded-2xl border transition-all ${
                isCompleted
                  ? 'bg-emerald-50 border-emerald-400 shadow-xs shadow-emerald-500/20'
                  : dayNum === currentDays + 1
                  ? 'bg-amber-50/60 border-amber-300 border-dashed'
                  : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center mb-1 ${
                  isCompleted
                    ? 'bg-emerald-500 text-white shadow-[0_0_12px_rgba(16,185,129,0.55)]'
                    : 'bg-white border border-slate-300 text-slate-400'
                }`}
              >
                {isCompleted ? (
                  <Check className="w-4 h-4 stroke-[3]" />
                ) : (
                  <span className="text-[10px] font-black">{dayNum}</span>
                )}
              </div>
              <span
                className={`text-[9px] font-bold leading-none truncate max-w-full ${
                  isCompleted ? 'text-emerald-800' : 'text-slate-400'
                }`}
              >
                {dateLabel || `Day ${dayNum}`}
              </span>
            </div>
          );
        })}
      </div>

      {/* Claimable Streak Banner */}
      {hasClaimable && data.claimable_streak && (
        <div className="mb-3">
          <button
            type="button"
            disabled={isClaiming}
            onClick={() => onClaimStreak(data.claimable_streak?.streak_cycle_number)}
            className="w-full py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs uppercase tracking-wider shadow-md shadow-emerald-600/25 flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isClaiming ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                <span>Claiming ₹{data.claimable_streak.reward_amount}...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>Claim ₹{data.claimable_streak.reward_amount} Streak Bonus</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* Status text */}
      <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
        <p className="text-xs font-semibold text-slate-600">
          {currentDays === 0 ? (
            <>Complete 1 verified delivery today to start your 7-day streak!</>
          ) : remainingDays > 0 ? (
            <>
              Complete <strong className="text-emerald-700 font-black">{remainingDays} more</strong> eligible active {remainingDays === 1 ? 'day' : 'days'}.
            </>
          ) : (
            <>Streak complete! Next streak starts on your next active day.</>
          )}
        </p>

        <button
          type="button"
          onClick={() => setShowRule((v) => !v)}
          className="shrink-0 inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-emerald-700 cursor-pointer"
        >
          <Info className="w-3.5 h-3.5" />
          {showRule ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </button>
      </div>

      {showRule && (
        <div className="mt-2.5 p-3 rounded-2xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 leading-relaxed">
          {data.eligibility_rule_notes}
        </div>
      )}
    </div>
  );
};
