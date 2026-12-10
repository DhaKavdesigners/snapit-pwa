'use client';

import React, { useState } from 'react';
import { Gift, Lock, Sparkles, CheckCircle2, Info, X, Clock } from 'lucide-react';
import type { MysteryBoxData } from '@/types/rewards';

interface MysteryBoxCardProps {
  data: MysteryBoxData;
  isOpening: boolean;
  onOpenBox: () => void;
}

export const MysteryBoxCard: React.FC<MysteryBoxCardProps> = ({
  data,
  isOpening,
  onOpenBox,
}) => {
  const [showOdds, setShowOdds] = useState(false);

  const target = Math.max(1, data.target_deliveries || 40);
  const completed = Math.max(0, data.completed_deliveries || 0);
  const remaining = Math.max(0, target - completed);
  const pct = Math.min(100, Math.round((completed / target) * 100));

  const isClaimed = data.status === 'CLAIMED' || Boolean(data.last_claim);
  const isUnlocked = !isClaimed && (data.status === 'UNLOCKED' || completed >= target);

  const cycleEndLabel = data.cycle_end
    ? new Date(data.cycle_end).toLocaleDateString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: 'numeric',
        month: 'short',
      })
    : null;

  return (
    <div
      className={`relative overflow-hidden rounded-3xl border-2 p-5 transition-all ${
        isUnlocked
          ? 'bg-gradient-to-br from-emerald-50 via-white to-amber-50/70 border-emerald-500 shadow-md shadow-emerald-600/10'
          : 'bg-gradient-to-br from-emerald-50/80 via-white to-teal-50/50 border-emerald-200/90 shadow-xs'
      }`}
    >
      {/* Ambient glow */}
      <div className="pointer-events-none absolute -top-10 -right-10 w-32 h-32 rounded-full bg-amber-300/20 blur-2xl" />
      <div className="pointer-events-none absolute -bottom-10 -left-10 w-28 h-28 rounded-full bg-emerald-300/25 blur-2xl" />

      <div className="relative z-10 space-y-4">
        {/* Top Row: Tag + Cycle Info */}
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-emerald-900 bg-emerald-100 border border-emerald-300/80 px-2.5 py-1 rounded-full">
            <Gift className="w-3.5 h-3.5 text-emerald-700" />
            Mega Mystery Box
          </span>
          <div className="flex items-center gap-1.5">
            {cycleEndLabel && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-500 bg-white/90 border border-slate-200 px-2 py-0.5 rounded-full">
                <Clock className="w-3 h-3 text-slate-400" />
                Ends {cycleEndLabel}
              </span>
            )}
            <button
              type="button"
              onClick={() => setShowOdds(true)}
              className="w-6 h-6 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-500 hover:text-emerald-700 cursor-pointer transition-colors"
              aria-label="View Mystery Box prizes"
              title="View Mystery Box prize pool"
            >
              <Info className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Center Hero: 3D Gift Box + Headline */}
        <div className="flex items-center gap-4">
          <div
            className={`relative shrink-0 w-24 h-24 rounded-3xl flex items-center justify-center border-2 transition-transform duration-300 ${
              isUnlocked
                ? 'bg-gradient-to-br from-amber-50 to-emerald-50 border-amber-400 shadow-md'
                : 'bg-emerald-50/80 border-emerald-200'
            }`}
          >
            <img
              src="/images/rewards/gift_box.png"
              alt="Mega Mystery Box"
              className={`w-20 h-20 object-contain transition-transform duration-500 ${
                isOpening
                  ? 'scale-110 animate-bounce'
                  : isUnlocked
                  ? 'scale-105 drop-shadow-md'
                  : 'drop-shadow-xs'
              }`}
            />
            {!isUnlocked && !isClaimed && (
              <div className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-slate-800 text-white flex items-center justify-center shadow-md border-2 border-white">
                <Lock className="w-3.5 h-3.5" />
              </div>
            )}
            {isClaimed && (
              <div className="absolute inset-0 rounded-3xl bg-emerald-700/85 flex items-center justify-center">
                <CheckCircle2 className="w-9 h-9 text-white" />
              </div>
            )}
            {isUnlocked && (
              <span className="absolute inset-0 rounded-3xl animate-ping opacity-20 bg-amber-400 pointer-events-none" />
            )}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 mb-1">
              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-slate-900 text-amber-300">
                {target} Deliveries
              </span>
              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-300/80">
                Up to ₹{data.max_prize}
              </span>
            </div>

            <h2 className="text-base font-black text-slate-900 leading-tight">
              {isClaimed
                ? 'Mystery Box Claimed!'
                : isUnlocked
                ? 'YOUR MYSTERY BOX IS READY!'
                : data.cycle_name || 'Active Cycle Reward'}
            </h2>

            <p className="text-xs font-semibold text-slate-600 mt-1 leading-snug">
              {isClaimed && data.last_claim ? (
                <>
                  You won <strong className="text-emerald-700 font-black">₹{data.last_claim.prize_amount}</strong> in this cycle. Next cycle starts fresh!
                </>
              ) : isUnlocked ? (
                <>Tap below to crack open your box and reveal up to ₹{data.max_prize}!</>
              ) : (
                <>
                  <strong className="text-emerald-700 font-extrabold">{remaining} more</strong> verified {remaining === 1 ? 'delivery' : 'deliveries'} to unlock your Mystery Box.
                </>
              )}
            </p>
          </div>
        </div>

        {/* Cycle Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-black text-slate-700">
            <span>
              {completed} / {target} Deliveries
            </span>
            <span className="text-emerald-700">{pct}%</span>
          </div>
          <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden border border-slate-200/80 shadow-inner">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-amber-500 transition-all duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {/* Action Button */}
        {isUnlocked ? (
          <button
            type="button"
            disabled={isOpening}
            onClick={onOpenBox}
            className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-emerald-600 via-emerald-700 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white font-black text-sm tracking-wide shadow-lg shadow-emerald-600/25 flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isOpening ? (
              <>
                <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                <span>OPENING YOUR BOX...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>OPEN MY BOX</span>
              </>
            )}
          </button>
        ) : isClaimed ? (
          <div className="w-full py-2.5 px-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center justify-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>
              Credited ₹{data.last_claim?.prize_amount ?? 0} • Ref {data.last_claim?.claim_id}
            </span>
          </div>
        ) : (
          <div className="w-full py-2.5 px-4 rounded-2xl bg-slate-100/90 border border-slate-200 text-slate-500 text-xs font-bold flex items-center justify-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-slate-400" />
            <span>Unlocks at {target} cycle deliveries</span>
          </div>
        )}
      </div>

      {/* Prize Pool Info Modal */}
      {showOdds && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
          onClick={() => setShowOdds(false)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-3xl p-5 shadow-2xl border border-slate-200 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900">Mystery Box Cash Prizes</h3>
              <button
                type="button"
                onClick={() => setShowOdds(false)}
                className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Complete {target} verified deliveries during the active reward cycle to unlock one Mystery Box. Maximum cash reward is ₹{data.max_prize}.
            </p>
            <div className="grid grid-cols-3 gap-2">
              {data.prizes.map((p) => (
                <div
                  key={p.id}
                  className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-2.5 text-center"
                >
                  <p className="text-base font-black text-emerald-700 font-mono">₹{p.prize_amount}</p>
                  <p className="text-[10px] font-bold text-slate-500 mt-0.5">
                    {Number(p.probability_pct)}% chance
                  </p>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowOdds(false)}
              className="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-black cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
