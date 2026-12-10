'use client';

import React, { useState } from 'react';
import { Award, ChevronRight, Shield, X, CheckCircle2 } from 'lucide-react';
import type { RiderLevelData } from '@/types/rewards';

interface RiderLevelCardProps {
  data: RiderLevelData;
}

export const RiderLevelCard: React.FC<RiderLevelCardProps> = ({ data }) => {
  const [showDetails, setShowDetails] = useState(false);

  const lifetime = Math.max(0, data.lifetime_deliveries || 0);
  const current = data.current_level;
  const next = data.next_level;

  let progressPct = 100;
  if (next) {
    const tierSpan = Math.max(1, next.min_deliveries - current.min_deliveries);
    const tierEarned = Math.max(0, lifetime - current.min_deliveries);
    progressPct = Math.min(100, Math.round((tierEarned / tierSpan) * 100));
  }

  return (
    <div className="relative overflow-hidden rounded-3xl bg-white border border-slate-200/90 p-5 shadow-soft">
      {/* Top Badge & Action */}
      <div className="flex items-center justify-between gap-2 mb-4">
        <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
          <Award className="w-3.5 h-3.5 text-emerald-700" />
          Rider Level
        </span>

        <button
          type="button"
          onClick={() => setShowDetails(true)}
          className="inline-flex items-center gap-1 text-xs font-black text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2.5 py-1 rounded-xl cursor-pointer transition-colors"
        >
          <span>View Level Details</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Hero Badge + Info */}
      <div className="flex items-center gap-4">
        <div className="relative shrink-0 w-24 h-24 rounded-3xl bg-white border-2 border-slate-200/90 shadow-md flex items-center justify-center p-1.5 overflow-hidden">
          <img
            src={current.badge_image_path || '/images/rewards/levels/bronze.png'}
            alt={current.level_name}
            className="w-full h-full object-contain drop-shadow-sm"
          />
        </div>

        <div className="flex-1 min-w-0">
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
            Current Tier
          </p>
          <h3 className="text-xl font-black text-slate-900 tracking-tight uppercase leading-tight">
            {current.level_name}
          </h3>
          <p className="text-xs font-bold text-emerald-700 font-mono mt-1">
            {lifetime.toLocaleString()} Lifetime Deliveries
          </p>

          {next ? (
            <p className="text-[11px] font-semibold text-slate-500 mt-1">
              Next Level: <strong className="text-slate-800">{next.level_name}</strong>
            </p>
          ) : (
            <p className="text-[11px] font-black text-amber-700 mt-1">
              Maximum Legendary Tier Achieved!
            </p>
          )}
        </div>
      </div>

      {/* Progress to Next Level */}
      <div className="mt-4 space-y-1.5">
        <div className="flex items-center justify-between text-xs font-bold text-slate-600">
          <span>
            {next
              ? `${next.deliveries_remaining.toLocaleString()} more deliveries required`
              : 'Lifetime progress never resets'}
          </span>
          <span className="font-mono text-emerald-700">{progressPct}%</span>
        </div>
        <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200/80">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-amber-500 transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* All 5 Levels Modal */}
      {showDetails && (
        <div
          className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setShowDetails(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl border border-slate-200 max-h-[85dvh] overflow-y-auto space-y-3.5"
            style={{ paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-emerald-700" />
                <h3 className="text-sm font-black text-slate-900">Minnit Rider Levels</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowDetails(false)}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-500">
              Your Rider Level is based on total lifetime verified deliveries and never resets across cycles or days.
            </p>

            <div className="space-y-2.5">
              {data.all_levels.map((tier) => {
                const isCurrent = tier.level_key === current.level_key;
                const isUnlocked = lifetime >= tier.min_deliveries;
                const rangeLabel =
                  tier.max_deliveries !== null
                    ? `${tier.min_deliveries}–${tier.max_deliveries} deliveries`
                    : `${tier.min_deliveries.toLocaleString()}+ deliveries`;

                return (
                  <div
                    key={tier.level_key}
                    className={`flex items-center gap-3 p-3 rounded-2xl border transition-all ${
                      isCurrent
                        ? 'bg-emerald-50/80 border-emerald-500 ring-2 ring-emerald-500/20'
                        : isUnlocked
                        ? 'bg-white border-emerald-200'
                        : 'bg-slate-50/80 border-slate-200 opacity-80'
                    }`}
                  >
                    <div className="w-14 h-14 rounded-2xl bg-white border border-slate-200 p-1 shrink-0 flex items-center justify-center">
                      <img
                        src={tier.badge_image_path}
                        alt={tier.level_name}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h4 className="text-sm font-black text-slate-900">{tier.level_name}</h4>
                        {isCurrent && (
                          <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-600 text-white">
                            Current
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-semibold text-slate-500 mt-0.5">{rangeLabel}</p>
                    </div>
                    {isUnlocked && (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
