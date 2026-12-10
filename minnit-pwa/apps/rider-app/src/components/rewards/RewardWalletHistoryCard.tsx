'use client';

import React, { useState } from 'react';
import {
  Wallet,
  History,
  Target,
  Flame,
  Sparkles,
  Gift,
  ShieldCheck,
  ChevronRight,
  X,
} from 'lucide-react';
import type { RewardLedgerItem, RewardWalletSummary } from '@/types/rewards';

interface RewardWalletHistoryCardProps {
  wallet: RewardWalletSummary;
  ledger: RewardLedgerItem[];
  onLoadFullHistory: () => Promise<RewardLedgerItem[]>;
}

const SOURCE_META: Record<
  string,
  { label: string; bg: string; icon: React.ReactNode }
> = {
  DAILY_MISSION: {
    label: 'Daily Mission',
    bg: 'bg-emerald-100 text-emerald-700',
    icon: <Target className="w-4 h-4" />,
  },
  STREAK_7_DAY: {
    label: '7-Day Streak',
    bg: 'bg-orange-100 text-orange-700',
    icon: <Flame className="w-4 h-4" />,
  },
  SPIN_WIN: {
    label: 'Spin & Win',
    bg: 'bg-amber-100 text-amber-700',
    icon: <Sparkles className="w-4 h-4" />,
  },
  MYSTERY_BOX: {
    label: 'Mystery Box',
    bg: 'bg-teal-100 text-teal-700',
    icon: <Gift className="w-4 h-4" />,
  },
};

export const RewardWalletHistoryCard: React.FC<RewardWalletHistoryCardProps> = ({
  wallet,
  ledger,
  onLoadFullHistory,
}) => {
  const [showModal, setShowModal] = useState(false);
  const [fullItems, setFullItems] = useState<RewardLedgerItem[] | null>(null);
  const [loadingFull, setLoadingFull] = useState(false);

  const handleOpenHistory = async () => {
    setShowModal(true);
    setLoadingFull(true);
    try {
      const items = await onLoadFullHistory();
      setFullItems(items);
    } finally {
      setLoadingFull(false);
    }
  };

  const previewItems = (ledger || []).slice(0, 5);

  return (
    <div className="rounded-3xl bg-white border border-slate-200/90 p-5 shadow-soft space-y-4">
      {/* Rewards Wallet Summary */}
      <div className="rounded-2xl bg-gradient-to-br from-emerald-50 via-white to-teal-50/70 border border-emerald-200 p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded-full border border-emerald-200">
            <Wallet className="w-3.5 h-3.5 text-emerald-700" />
            Minnit Rewards Wallet
          </span>

          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
            <ShieldCheck className="w-3.5 h-3.5" />
            Verified Ledger
          </span>
        </div>

        <div className="flex items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-1">
            <span className="text-xl font-black text-emerald-600 font-mono">₹</span>
            <span className="text-3xl font-black text-slate-900 font-mono leading-none">
              {(wallet?.balance ?? 0).toLocaleString()}
            </span>
          </div>
          <span className="text-[11px] font-bold text-slate-500">
            Lifetime Earned: <strong className="text-slate-800 font-mono">₹{(wallet?.total_earned ?? 0).toLocaleString()}</strong>
          </span>
        </div>

        <p className="text-[11px] text-slate-500 leading-snug">
          Promotional cash rewards are tracked separately from delivery trip earnings and settled per Minnit payout schedules.
        </p>
      </div>

      {/* History Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-emerald-700" />
          <h3 className="text-sm font-black text-slate-900">Reward History</h3>
        </div>

        <button
          type="button"
          onClick={handleOpenHistory}
          className="inline-flex items-center gap-1 text-xs font-black text-emerald-700 hover:text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-xl cursor-pointer transition-colors"
        >
          <span>View Reward History</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Recent Ledger List */}
      {previewItems.length > 0 ? (
        <div className="space-y-2">
          {previewItems.map((item) => {
            const meta = SOURCE_META[item.reward_type] || {
              label: 'Reward',
              bg: 'bg-slate-100 text-slate-700',
              icon: <Gift className="w-4 h-4" />,
            };
            const dateStr = new Date(item.created_at).toLocaleString('en-IN', {
              timeZone: 'Asia/Kolkata',
              day: '2-digit',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50/80 border border-slate-200/70 p-3"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${meta.bg}`}>
                    {meta.icon}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-black text-slate-900 truncate">{item.title}</p>
                    <p className="text-[10px] font-medium text-slate-500 truncate">
                      {meta.label} • {dateStr}
                    </p>
                    <p className="text-[10px] font-mono text-slate-400 truncate">
                      Ref: {item.reference_id}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="block font-mono font-black text-sm text-emerald-600">
                    +₹{item.amount}
                  </span>
                  <span className="inline-block text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                    {item.status}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 p-5 text-center">
          <Wallet className="w-8 h-8 text-slate-300 mx-auto mb-1.5" />
          <p className="text-xs font-bold text-slate-600">No Reward Credits Yet</p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Complete missions, streaks, spins, or Mystery Boxes to build your reward history.
          </p>
        </div>
      )}

      {/* Full History Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setShowModal(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl border border-slate-200 max-h-[85dvh] flex flex-col gap-3"
            style={{ paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-emerald-700" />
                <h3 className="text-sm font-black text-slate-900">Complete Reward Ledger</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-0.5">
              {loadingFull ? (
                <div className="py-10 text-center text-xs font-bold text-slate-500">
                  Loading ledger...
                </div>
              ) : (fullItems || ledger).length > 0 ? (
                (fullItems || ledger).map((item) => {
                  const meta = SOURCE_META[item.reward_type] || {
                    label: 'Reward',
                    bg: 'bg-slate-100 text-slate-700',
                    icon: <Gift className="w-4 h-4" />,
                  };
                  const dateStr = new Date(item.created_at).toLocaleString('en-IN', {
                    timeZone: 'Asia/Kolkata',
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 border border-slate-200/80 p-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${meta.bg}`}>
                          {meta.icon}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-black text-slate-900 truncate">{item.title}</p>
                          {item.description && (
                            <p className="text-[10px] text-slate-500 truncate">{item.description}</p>
                          )}
                          <p className="text-[10px] font-mono text-slate-400 truncate mt-0.5">
                            {dateStr} • {item.reference_id}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="block font-mono font-black text-sm text-emerald-600">
                          +₹{item.amount}
                        </span>
                        <span className="inline-block text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                          {item.status}
                        </span>
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="text-center text-xs text-slate-400 py-8">
                  No reward transactions recorded yet.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
