'use client';

import React, { useState, useRef } from 'react';
import { Sparkles, History, ChevronDown, ChevronUp, Lock } from 'lucide-react';
import type { SpinWinData, SpinExecutionResult } from '@/types/rewards';

interface SpinWinCardProps {
  data: SpinWinData;
  onExecuteSpin: () => Promise<SpinExecutionResult>;
  onSpinAnimationFinished: (result: SpinExecutionResult) => void;
}

const SLICE_COUNT = 18;
const SLICE_DEG = 360 / SLICE_COUNT; // 20 degrees per slice

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function buildSlicePath(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 0 0 ${end.x} ${end.y} Z`;
}

export const SpinWinCard: React.FC<SpinWinCardProps> = ({
  data,
  onExecuteSpin,
  onSpinAnimationFinished,
}) => {
  const [rotation, setRotation] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [spinError, setSpinError] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const spinLockRef = useRef(false);

  const slots = data.slots && data.slots.length === 18 ? data.slots : [];
  const availableSpins = Math.max(0, data.available_spins || 0);
  const canSpin = availableSpins > 0 && !isSpinning && slots.length === 18;

  const handleSpinClick = async () => {
    if (!canSpin || spinLockRef.current) return;
    spinLockRef.current = true;
    setIsSpinning(true);
    setSpinError(null);

    try {
      // Server authoritatively selects the winning slot BEFORE wheel animation lands
      const res = await onExecuteSpin();
      if (!res.success || res.slot_index === undefined) {
        setSpinError(
          res.error === 'NO_SPINS_AVAILABLE'
            ? 'No spins available right now.'
            : res.error || 'Could not complete spin. Please try again.'
        );
        setIsSpinning(false);
        spinLockRef.current = false;
        return;
      }

      const targetIndex = res.slot_index;
      const targetMod = (360 - targetIndex * SLICE_DEG) % 360;
      const currentMod = ((rotation % 360) + 360) % 360;
      let delta = targetMod - currentMod;
      if (delta <= 0) delta += 360;

      // 6 full rotations + exact landing angle under the fixed top pointer
      const nextRotation = rotation + 6 * 360 + delta;
      setRotation(nextRotation);

      // Match CSS transition duration (4600ms)
      setTimeout(() => {
        setIsSpinning(false);
        spinLockRef.current = false;
        onSpinAnimationFinished(res);
      }, 4700);
    } catch {
      setSpinError('Network error while spinning. Please try again.');
      setIsSpinning(false);
      spinLockRef.current = false;
    }
  };

  return (
    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-b from-slate-900 via-emerald-950 to-slate-900 border-2 border-emerald-700/60 p-5 text-white shadow-floating">
      {/* Subtle top glow */}
      <div className="pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 w-64 h-36 rounded-full bg-emerald-400/20 blur-3xl" />

      <div className="relative z-10 space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-amber-300 bg-amber-500/15 border border-amber-400/30 px-2.5 py-0.5 rounded-full">
              <Sparkles className="w-3 h-3" />
              18-Slot Prize Wheel
            </span>
            <h3 className="text-lg font-black text-white tracking-tight mt-1">
              Spin &amp; Win Up to ₹{data.max_prize_amount}
            </h3>
          </div>

          <div className="text-right shrink-0">
            <div className="inline-flex flex-col items-end bg-white/10 border border-white/15 rounded-2xl px-3 py-1.5">
              <span className="text-[9px] font-bold uppercase tracking-wider text-emerald-200">
                Available Spins
              </span>
              <span className="text-xl font-black font-mono text-amber-300 leading-none mt-0.5">
                {availableSpins}
              </span>
            </div>
          </div>
        </div>

        {/* Circular 3D Wheel Container */}
        <div className="relative flex items-center justify-center py-2">
          {/* Fixed Top Pointer */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center pointer-events-none">
            <div
              className={`w-7 h-8 bg-gradient-to-b from-amber-300 via-amber-400 to-amber-600 shadow-lg border-2 border-white transition-transform ${
                isSpinning ? 'animate-bounce' : ''
              }`}
              style={{ clipPath: 'polygon(50% 100%, 0 0, 100% 0)' }}
            />
          </div>

          {/* Outer Metallic Rim */}
          <div className="relative w-[300px] h-[300px] sm:w-[320px] sm:h-[320px] rounded-full p-2.5 bg-gradient-to-br from-amber-300 via-amber-500 to-amber-700 shadow-[0_14px_40px_rgba(0,0,0,0.6),inset_0_2px_6px_rgba(255,255,255,0.6)]">
            {/* Rim LED Studs */}
            <div className="relative w-full h-full rounded-full bg-slate-950 p-1 shadow-inner overflow-hidden">
              {/* Rotating Wheel SVG */}
              <div
                className="w-full h-full will-change-transform"
                style={{
                  transform: `rotate(${rotation}deg)`,
                  transition: isSpinning
                    ? 'transform 4.6s cubic-bezier(0.12, 0.85, 0.16, 1)'
                    : 'none',
                }}
              >
                <svg viewBox="0 0 320 320" className="w-full h-full drop-shadow-md">
                  <defs>
                    <radialGradient id="wheelSheen" cx="50%" cy="35%" r="65%">
                      <stop offset="0%" stopColor="#ffffff" stopOpacity="0.16" />
                      <stop offset="100%" stopColor="#000000" stopOpacity="0.18" />
                    </radialGradient>
                  </defs>

                  {slots.map((slot) => {
                    const startAngle = slot.slot_index * SLICE_DEG - SLICE_DEG / 2;
                    const endAngle = slot.slot_index * SLICE_DEG + SLICE_DEG / 2;
                    const midAngle = slot.slot_index * SLICE_DEG;
                    const path = buildSlicePath(160, 160, 156, startAngle, endAngle);

                    return (
                      <g key={slot.id}>
                        <path
                          d={path}
                          fill={slot.color_hex}
                          stroke="#ffffff"
                          strokeOpacity={0.28}
                          strokeWidth={1.2}
                        />
                        <g transform={`rotate(${midAngle} 160 160)`}>
                          <text
                            x="160"
                            y="34"
                            textAnchor="middle"
                            fill={slot.text_color_hex}
                            fontSize={slot.is_win ? '11.5' : '7.5'}
                            fontWeight="900"
                            style={{ letterSpacing: slot.is_win ? '0px' : '-0.2px' }}
                          >
                            {slot.is_win ? slot.label : 'TRY AGAIN'}
                          </text>
                        </g>
                      </g>
                    );
                  })}

                  {/* Subtle 3D shading overlay */}
                  <circle cx="160" cy="160" r="156" fill="url(#wheelSheen)" pointerEvents="none" />
                </svg>
              </div>

              {/* Central SPIN NOW Button Hub */}
              <button
                type="button"
                onClick={handleSpinClick}
                disabled={!canSpin}
                className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 w-20 h-20 rounded-full border-4 border-amber-300 shadow-[0_6px_20px_rgba(0,0,0,0.65)] flex flex-col items-center justify-center transition-all ${
                  canSpin
                    ? 'bg-gradient-to-b from-emerald-500 to-emerald-800 hover:from-emerald-400 hover:to-emerald-700 active:scale-95 cursor-pointer'
                    : 'bg-slate-800 border-slate-500 opacity-85 cursor-not-allowed'
                }`}
                aria-label="Spin Now"
              >
                {isSpinning ? (
                  <span className="text-[10px] font-black uppercase tracking-wider text-amber-200 animate-pulse">
                    Spinning
                  </span>
                ) : availableSpins > 0 ? (
                  <>
                    <span className="text-[11px] font-black uppercase tracking-wider text-white leading-tight">
                      SPIN
                    </span>
                    <span className="text-[10px] font-black uppercase tracking-wider text-amber-300 leading-tight">
                      NOW
                    </span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4 text-slate-300 mb-0.5" />
                    <span className="text-[9px] font-bold uppercase text-slate-300">Locked</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Error banner */}
        {spinError && (
          <div className="rounded-2xl bg-rose-500/20 border border-rose-400/40 px-3.5 py-2 text-xs font-bold text-rose-200 text-center">
            {spinError}
          </div>
        )}

        {/* Primary Action / Milestone Status */}
        <div className="space-y-2">
          <button
            type="button"
            onClick={handleSpinClick}
            disabled={!canSpin}
            className={`w-full py-3.5 px-4 rounded-2xl font-black text-sm uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${
              canSpin
                ? 'bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 shadow-lg shadow-amber-500/25 active:scale-[0.98] cursor-pointer'
                : 'bg-white/10 text-slate-300 border border-white/15 cursor-not-allowed'
            }`}
          >
            {isSpinning ? (
              <span>Good Luck! Spinning Wheel...</span>
            ) : availableSpins > 0 ? (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Spin Now ({availableSpins} Left)</span>
              </>
            ) : data.auto_unlock_enabled && data.milestone_deliveries ? (
              <span>Unlock 1 Spin Every {data.milestone_deliveries} Deliveries</span>
            ) : (
              <span>Spins Unlock via Admin-Configured Milestones</span>
            )}
          </button>

          {/* Toggle Recent Spin History */}
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className="w-full py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 text-emerald-200 text-xs font-bold flex items-center justify-between cursor-pointer transition-colors"
          >
            <span className="flex items-center gap-1.5">
              <History className="w-3.5 h-3.5" />
              Recent Spin History ({data.recent_spins?.length || 0})
            </span>
            {showHistory ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showHistory && (
            <div className="rounded-2xl bg-black/30 border border-white/10 p-3 space-y-2 max-h-48 overflow-y-auto">
              {data.recent_spins && data.recent_spins.length > 0 ? (
                data.recent_spins.map((spin) => (
                  <div
                    key={spin.id}
                    className="flex items-center justify-between text-xs py-1.5 border-b border-white/10 last:border-0"
                  >
                    <div>
                      <p className="font-bold text-white">
                        {spin.is_win ? `Won ${spin.prize_label}` : 'Better Luck Next Time'}
                      </p>
                      <p className="text-[10px] text-slate-400 font-mono">
                        {spin.id} •{' '}
                        {new Date(spin.spun_at).toLocaleDateString('en-IN', {
                          timeZone: 'Asia/Kolkata',
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                    <span
                      className={`font-mono font-black ${
                        spin.is_win ? 'text-amber-300' : 'text-slate-400'
                      }`}
                    >
                      {spin.is_win ? `+₹${spin.prize_amount}` : '₹0'}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-center text-[11px] text-slate-400 py-2">
                  No spins recorded yet.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
