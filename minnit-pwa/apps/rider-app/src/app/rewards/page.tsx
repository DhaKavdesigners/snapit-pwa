'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import confetti from 'canvas-confetti';
import { RefreshCw, Lock, AlertCircle, Wallet, ArrowRight } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { useRider } from '@/context/RiderContext';
import { triggerHaptic } from '@/services/preferenceService';
import {
  acknowledgeLevelUpEvent,
  claimDailyMissionReward,
  claimStreakReward,
  executeRiderSpin,
  fetchRiderRewardHistory,
  fetchRiderRewardsDashboard,
  openMysteryBox,
} from '@/services/rewardsService';
import type {
  RewardsDashboardPayload,
  SpinExecutionResult,
} from '@/types/rewards';
import { MysteryBoxCard } from '@/components/rewards/MysteryBoxCard';
import { DailyMissionCard } from '@/components/rewards/DailyMissionCard';
import { StreakCard } from '@/components/rewards/StreakCard';
import { SpinWinCard } from '@/components/rewards/SpinWinCard';
import { RiderLevelCard } from '@/components/rewards/RiderLevelCard';
import { RewardWalletHistoryCard } from '@/components/rewards/RewardWalletHistoryCard';
import {
  RewardCelebrationModals,
  type RewardModalPayload,
} from '@/components/rewards/RewardCelebrationModals';

export default function RewardsPage() {
  const { rider, sessionToken, isHydrated, rewardsRefreshTick } = useRider();

  const minnitId = rider.minnit_id || rider.minnitId || '';
  const isApproved =
    rider.isVerified === true ||
    String(rider.verificationStatus || '').toUpperCase() === 'APPROVED';
  const canAccessRewards = Boolean(
    isHydrated && rider.isAuthenticated && isApproved && minnitId && sessionToken
  );

  const [dashboard, setDashboard] = useState<RewardsDashboardPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [claimingDaily, setClaimingDaily] = useState(false);
  const [claimingStreak, setClaimingStreak] = useState(false);
  const [openingBox, setOpeningBox] = useState(false);
  const [modal, setModal] = useState<RewardModalPayload>(null);

  const actionLockRef = useRef<boolean>(false);
  const lastFetchAtRef = useRef<number>(0);
  const hasLoadedOnceRef = useRef<boolean>(false);

  const fireConfetti = () => {
    try {
      confetti({
        particleCount: 85,
        spread: 75,
        origin: { y: 0.6 },
        colors: ['#059669', '#10b981', '#f59e0b', '#fbbf24'],
      });
    } catch {
      // Ignore confetti errors
    }
  };

  const loadDashboard = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!canAccessRewards) {
        setLoading(false);
        return;
      }

      if (!opts?.silent) {
        setRefreshing(true);
      }
      setErrorMsg(null);

      const res = await fetchRiderRewardsDashboard(minnitId, sessionToken!);
      lastFetchAtRef.current = Date.now();

      if (res.data) {
        hasLoadedOnceRef.current = true;
        setDashboard(res.data);

        // Trigger uncelebrated level-up modal once
        if (res.data.rider_level?.pending_level_up) {
          const evt = res.data.rider_level.pending_level_up;
          const tier = res.data.rider_level.all_levels.find(
            (l) => l.level_key === evt.level_key
          );
          setModal((prev) => prev || { kind: 'level_up', event: evt, tier });
          fireConfetti();
        }
      } else if (res.error) {
        setErrorMsg(res.error);
      }

      setLoading(false);
      setRefreshing(false);
    },
    [canAccessRewards, minnitId, sessionToken]
  );

  useEffect(() => {
    if (!isHydrated) return;
    if (canAccessRewards) {
      loadDashboard({ silent: hasLoadedOnceRef.current });
    } else {
      setLoading(false);
    }
  }, [isHydrated, canAccessRewards, rewardsRefreshTick, loadDashboard]);

  // Refresh safely on window focus (throttled to avoid unnecessary DB hits)
  useEffect(() => {
    if (!canAccessRewards) return;
    const handleFocus = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastFetchAtRef.current > 8000) {
        loadDashboard({ silent: true });
      }
    };
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleFocus);
    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleFocus);
    };
  }, [canAccessRewards, loadDashboard]);

  const handleCloseModal = async () => {
    const closing = modal;
    setModal(null);
    if (closing?.kind === 'level_up' && minnitId && sessionToken) {
      await acknowledgeLevelUpEvent(minnitId, sessionToken, closing.event.event_id);
      loadDashboard({ silent: true });
    }
  };

  const handleClaimDailyMission = async () => {
    if (!minnitId || !sessionToken || actionLockRef.current || claimingDaily) return;
    actionLockRef.current = true;
    setClaimingDaily(true);
    setErrorMsg(null);
    triggerHaptic([30, 40, 30]);

    try {
      const res = await claimDailyMissionReward(
        minnitId,
        sessionToken,
        dashboard?.daily_mission.mission_date
      );
      if (res.success) {
        fireConfetti();
        setModal({
          kind: 'daily_mission',
          amount: res.reward_amount || dashboard?.daily_mission.reward_amount || 60,
          claimId: res.claim_id,
        });
        await loadDashboard({ silent: true });
      } else {
        setErrorMsg(
          res.error === 'ALREADY_CLAIMED'
            ? 'Today’s Daily Mission reward has already been claimed.'
            : res.error || 'Unable to claim Daily Mission reward.'
        );
      }
    } finally {
      setClaimingDaily(false);
      actionLockRef.current = false;
    }
  };

  const handleClaimStreak = async (cycleNumber?: number) => {
    if (!minnitId || !sessionToken || actionLockRef.current || claimingStreak) return;
    actionLockRef.current = true;
    setClaimingStreak(true);
    setErrorMsg(null);
    triggerHaptic([30, 40, 30]);

    try {
      const res = await claimStreakReward(minnitId, sessionToken, cycleNumber);
      if (res.success) {
        fireConfetti();
        setModal({
          kind: 'streak',
          amount: res.reward_amount || dashboard?.streak.reward_amount || 40,
          claimId: res.claim_id,
        });
        await loadDashboard({ silent: true });
      } else {
        setErrorMsg(
          res.error === 'ALREADY_CLAIMED'
            ? 'This 7-Day Streak reward has already been claimed.'
            : res.error || 'Unable to claim Streak reward.'
        );
      }
    } finally {
      setClaimingStreak(false);
      actionLockRef.current = false;
    }
  };

  const handleOpenMysteryBox = async () => {
    if (!minnitId || !sessionToken || actionLockRef.current || openingBox) return;
    actionLockRef.current = true;
    setOpeningBox(true);
    setErrorMsg(null);
    triggerHaptic([20, 50, 20]);

    try {
      const res = await openMysteryBox(
        minnitId,
        sessionToken,
        dashboard?.mystery_box.cycle_id
      );
      if (res.success) {
        // Brief suspense for box-opening animation
        await new Promise((r) => setTimeout(r, 650));
        fireConfetti();
        setModal({ kind: 'mystery_box', result: res });
        await loadDashboard({ silent: true });
      } else {
        setErrorMsg(
          res.error === 'ALREADY_CLAIMED'
            ? 'You already opened your Mystery Box for this reward cycle.'
            : res.error || 'Unable to open Mystery Box.'
        );
      }
    } finally {
      setOpeningBox(false);
      actionLockRef.current = false;
    }
  };

  const handleExecuteSpin = async (): Promise<SpinExecutionResult> => {
    if (!minnitId || !sessionToken) {
      return { success: false, error: 'UNAUTHORIZED' };
    }
    triggerHaptic(15);
    return executeRiderSpin(minnitId, sessionToken);
  };

  const handleSpinAnimationFinished = async (res: SpinExecutionResult) => {
    if (res.is_win) {
      triggerHaptic([30, 60, 30]);
      fireConfetti();
    } else {
      triggerHaptic(10);
    }
    setModal({ kind: 'spin', result: res });
    await loadDashboard({ silent: true });
  };

  const handleLoadFullHistory = async () => {
    if (!minnitId || !sessionToken) return [];
    const res = await fetchRiderRewardHistory(minnitId, sessionToken, 100, 0);
    return res.items;
  };

  return (
    <AppShell>
      <div className="flex flex-col gap-5 pt-2 pb-24 max-w-md mx-auto w-full px-4">
        {/* ── 1. REWARDS HEADER & SUBTITLE ── */}
        <div className="flex items-center justify-between gap-2 pt-1">
          <div>
            <h1 className="text-xl font-black text-slate-900 leading-tight tracking-tight">
              Minnit Rewards
            </h1>
            <p className="text-xs font-semibold text-slate-500 mt-0.5">
              Every verified delivery unlocks bigger cash bonuses
            </p>
          </div>

          {canAccessRewards && (
            <div className="flex items-center gap-2 shrink-0">
              <div className="inline-flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 rounded-2xl">
                <Wallet className="w-3.5 h-3.5 text-emerald-700" />
                <span className="text-xs font-black font-mono text-emerald-800">
                  ₹{(dashboard?.wallet.balance ?? 0).toLocaleString()}
                </span>
              </div>

              <button
                type="button"
                onClick={() => loadDashboard()}
                disabled={refreshing}
                className="w-8 h-8 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-600 hover:text-emerald-700 cursor-pointer active:scale-95 transition-all disabled:opacity-50"
                aria-label="Refresh rewards"
                title="Refresh rewards"
              >
                <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              </button>
            </div>
          )}
        </div>

        {/* ── ERROR BANNER ── */}
        {errorMsg && (
          <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3.5 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2 text-xs font-bold text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => loadDashboard()}
              className="shrink-0 text-[11px] font-black text-rose-800 underline cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* ── AUTH / LOADING / CONTENT STATES ── */}
        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-40 rounded-3xl bg-white border border-slate-200/80 p-5 animate-pulse space-y-3"
              >
                <div className="h-4 w-32 bg-slate-200 rounded-full" />
                <div className="h-7 w-48 bg-slate-200 rounded-xl" />
                <div className="h-3 w-full bg-slate-100 rounded-full" />
              </div>
            ))}
          </div>
        ) : !canAccessRewards ? (
          <div className="rounded-3xl bg-white border border-slate-200 p-6 text-center space-y-3 shadow-soft">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto text-emerald-700">
              <Lock className="w-7 h-7" />
            </div>
            <h2 className="text-base font-black text-slate-900">
              Sign In to Access Rider Rewards
            </h2>
            <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
              {rider.isAuthenticated && !isApproved
                ? 'Your rider profile is pending admin verification. Rewards unlock as soon as your Minnit ID is approved.'
                : 'Sign in with your approved Minnit Rider ID and MPIN to track missions, streaks, spins, and rewards.'}
            </p>
            <Link
              href="/onboarding"
              className="inline-flex items-center justify-center gap-1.5 px-5 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase tracking-wider shadow-md transition-all"
            >
              <span>Go to Rider Sign In</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : dashboard ? (
          <>
            {/* ── 2. RIDER LEVEL BADGE & PROGRESS (TOP HERO) ── */}
            <RiderLevelCard data={dashboard.rider_level} />

            {/* ── 3. DAILY MISSION ── */}
            <DailyMissionCard
              data={dashboard.daily_mission}
              isClaiming={claimingDaily}
              onClaim={handleClaimDailyMission}
            />

            {/* ── 4. SEVEN-DAY ACTIVE STREAK ── */}
            <StreakCard
              data={dashboard.streak}
              isClaiming={claimingStreak}
              onClaimStreak={handleClaimStreak}
            />

            {/* ── 5. SPIN & WIN PRIZE WHEEL ── */}
            <SpinWinCard
              data={dashboard.spin_win}
              onExecuteSpin={handleExecuteSpin}
              onSpinAnimationFinished={handleSpinAnimationFinished}
            />

            {/* ── 6. ACTIVE REWARD CYCLE & MEGA MYSTERY BOX ── */}
            <MysteryBoxCard
              data={dashboard.mystery_box}
              isOpening={openingBox}
              onOpenBox={handleOpenMysteryBox}
            />

            {/* ── 7. REWARD WALLET / HISTORY ── */}
            <RewardWalletHistoryCard
              wallet={dashboard.wallet}
              ledger={dashboard.ledger}
              onLoadFullHistory={handleLoadFullHistory}
            />
          </>
        ) : (
          <div className="rounded-3xl bg-white border border-slate-200 p-6 text-center space-y-3">
            <p className="text-sm font-bold text-slate-700">
              Could not load your rewards right now.
            </p>
            <button
              type="button"
              onClick={() => loadDashboard()}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-black cursor-pointer"
            >
              Try Again
            </button>
          </div>
        )}
      </div>

      {/* Celebratory Result & Level-Up Modals */}
      <RewardCelebrationModals modal={modal} onClose={handleCloseModal} />
    </AppShell>
  );
}
