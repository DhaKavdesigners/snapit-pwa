'use client';

import React from 'react';
import { Sparkles, X, PartyPopper, Trophy, Gift } from 'lucide-react';
import type {
  MysteryBoxOpenResult,
  PendingLevelUpEvent,
  RiderLevelTier,
  SpinExecutionResult,
} from '@/types/rewards';

export type RewardModalPayload =
  | { kind: 'spin'; result: SpinExecutionResult }
  | { kind: 'mystery_box'; result: MysteryBoxOpenResult }
  | { kind: 'daily_mission'; amount: number; claimId?: string }
  | { kind: 'streak'; amount: number; claimId?: string }
  | { kind: 'level_up'; event: PendingLevelUpEvent; tier?: RiderLevelTier }
  | null;

interface RewardCelebrationModalsProps {
  modal: RewardModalPayload;
  onClose: () => void;
}

export const RewardCelebrationModals: React.FC<RewardCelebrationModalsProps> = ({
  modal,
  onClose,
}) => {
  if (!modal) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="relative w-full max-w-sm rounded-3xl bg-white border-2 border-emerald-200 p-6 shadow-2xl text-center space-y-4 animate-scale-up"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer transition-colors"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>

        {modal.kind === 'spin' && (
          <>
            <div
              className={`w-16 h-16 rounded-2xl mx-auto flex items-center justify-center shadow-lg ${
                modal.result.is_win
                  ? 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white'
                  : 'bg-slate-100 text-slate-500 border border-slate-200'
              }`}
            >
              {modal.result.is_win ? (
                <PartyPopper className="w-8 h-8" />
              ) : (
                <Sparkles className="w-8 h-8 text-amber-500" />
              )}
            </div>

            {modal.result.is_win ? (
              <div className="space-y-1.5">
                <span className="inline-block text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full border border-emerald-200">
                  Spin &amp; Win Cash Prize
                </span>
                <div className="flex items-baseline justify-center gap-1 pt-1">
                  <span className="text-2xl font-black text-emerald-600 font-mono">₹</span>
                  <span className="text-5xl font-black text-slate-900 font-mono leading-none">
                    {modal.result.prize_amount}
                  </span>
                </div>
                <p className="text-xs font-bold text-slate-700">
                  Credited to your Minnit Rewards Wallet!
                </p>
                {modal.result.spin_id && (
                  <p className="text-[10px] font-mono text-slate-400">
                    Spin ID: {modal.result.spin_id}
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-1.5">
                <span className="inline-block text-[10px] font-black uppercase tracking-wider bg-slate-100 text-slate-600 px-3 py-1 rounded-full border border-slate-200">
                  Spin Result
                </span>
                <h3 className="text-xl font-black text-slate-900">Better Luck Next Time!</h3>
                <p className="text-xs font-medium text-slate-500">
                  Keep delivering with Minnit — your next spin could land up to ₹60!
                </p>
                {modal.result.spin_id && (
                  <p className="text-[10px] font-mono text-slate-400">
                    Spin ID: {modal.result.spin_id}
                  </p>
                )}
              </div>
            )}
          </>
        )}

        {modal.kind === 'mystery_box' && (
          <>
            <div className="relative w-24 h-24 rounded-3xl bg-gradient-to-br from-amber-50 to-emerald-50 border-2 border-amber-300 mx-auto flex items-center justify-center shadow-lg">
              <img
                src="/images/rewards/gift_box.png"
                alt="Mystery Box Unlocked"
                className="w-18 h-18 object-contain drop-shadow-md"
              />
              <Gift className="w-5 h-5 text-amber-500 absolute -top-2 -right-2 bg-white rounded-full p-0.5 shadow-sm" />
            </div>

            <div className="space-y-1.5">
              <span className="inline-block text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-900 px-3 py-1 rounded-full border border-amber-300">
                Mega Mystery Box Revealed
              </span>
              <div className="flex items-baseline justify-center gap-1 pt-1">
                <span className="text-2xl font-black text-emerald-600 font-mono">₹</span>
                <span className="text-5xl font-black text-slate-900 font-mono leading-none">
                  {modal.result.prize_amount}
                </span>
              </div>
              <p className="text-xs font-bold text-slate-700">
                Added to your Minnit Rewards Wallet!
              </p>
              {modal.result.claim_id && (
                <p className="text-[10px] font-mono text-slate-400">
                  Ref: {modal.result.claim_id}
                </p>
              )}
            </div>
          </>
        )}

        {(modal.kind === 'daily_mission' || modal.kind === 'streak') && (
          <>
            <div className="w-16 h-16 rounded-2xl mx-auto flex items-center justify-center bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg">
              <PartyPopper className="w-8 h-8" />
            </div>
            <div className="space-y-1.5">
              <span className="inline-block text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full border border-emerald-200">
                {modal.kind === 'daily_mission'
                  ? 'Daily Mission Completed'
                  : '7-Day Streak Bonus'}
              </span>
              <div className="flex items-baseline justify-center gap-1 pt-1">
                <span className="text-2xl font-black text-emerald-600 font-mono">₹</span>
                <span className="text-5xl font-black text-slate-900 font-mono leading-none">
                  {modal.amount}
                </span>
              </div>
              <p className="text-xs font-bold text-slate-700">
                Credited to your Minnit Rewards Wallet!
              </p>
              {modal.claimId && (
                <p className="text-[10px] font-mono text-slate-400">Ref: {modal.claimId}</p>
              )}
            </div>
          </>
        )}

        {modal.kind === 'level_up' && (
          <>
            <div className="w-28 h-28 rounded-3xl mx-auto bg-white border-2 border-amber-300 shadow-lg p-2 flex items-center justify-center">
              <img
                src={
                  modal.tier?.badge_image_path || '/images/rewards/levels/gold.png'
                }
                alt={modal.event.level_name}
                className="w-full h-full object-contain"
              />
            </div>

            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-900 px-3 py-1 rounded-full border border-amber-300">
                <Trophy className="w-3.5 h-3.5" />
                Level Up Unlocked!
              </span>
              <h3 className="text-2xl font-black text-slate-900 uppercase tracking-tight">
                {modal.event.level_name}
              </h3>
              <p className="text-xs font-semibold text-slate-600">
                Congratulations! You reached{' '}
                <strong className="text-emerald-700">
                  {modal.event.achieved_at_deliveries.toLocaleString()} lifetime deliveries
                </strong>
                .
              </p>
            </div>
          </>
        )}

        <button
          type="button"
          onClick={onClose}
          className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs uppercase tracking-wider shadow-md active:scale-[0.98] transition-all cursor-pointer"
        >
          Awesome! Continue
        </button>
      </div>
    </div>
  );
};
