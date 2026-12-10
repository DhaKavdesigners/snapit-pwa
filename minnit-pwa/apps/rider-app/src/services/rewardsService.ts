import { supabase } from '@/lib/supabase';
import type {
  MysteryBoxOpenResult,
  RewardClaimResult,
  RewardLedgerItem,
  RewardsDashboardPayload,
  SpinExecutionResult,
} from '@/types/rewards';

/**
 * Fetch the authenticated rider's complete rewards dashboard from Supabase.
 * All counters, eligibility, and balances are computed server-side using Minnit_ID.
 */
export async function fetchRiderRewardsDashboard(
  minnitId: string,
  sessionToken: string
): Promise<{ data?: RewardsDashboardPayload; error?: string }> {
  if (!minnitId || !sessionToken) {
    return { error: 'UNAUTHORIZED' };
  }

  try {
    const { data, error } = await supabase.rpc('get_rider_rewards_dashboard', {
      p_minnit_id: minnitId,
      p_session_token: sessionToken,
    });

    if (error) {
      return { error: error.message || 'Unable to load rewards dashboard.' };
    }

    if (!data || !data.success) {
      return { error: data?.error || 'Unable to verify rider session.' };
    }

    return { data: data as RewardsDashboardPayload };
  } catch (err: unknown) {
    return {
      error: err instanceof Error ? err.message : 'Network error loading rewards.',
    };
  }
}

/**
 * Claim the ₹60 Daily Mission reward once 10 verified deliveries are completed for the IST day.
 */
export async function claimDailyMissionReward(
  minnitId: string,
  sessionToken: string,
  missionDate?: string
): Promise<RewardClaimResult> {
  if (!minnitId || !sessionToken) {
    return { success: false, error: 'UNAUTHORIZED' };
  }

  try {
    const { data, error } = await supabase.rpc('claim_daily_mission_reward', {
      p_minnit_id: minnitId,
      p_session_token: sessionToken,
      p_mission_date: missionDate || null,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    return (data || { success: false, error: 'CLAIM_FAILED' }) as RewardClaimResult;
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Network error claiming daily mission.',
    };
  }
}

/**
 * Claim the ₹40 Seven-Day Active Streak reward once 7 consecutive eligible active days complete.
 */
export async function claimStreakReward(
  minnitId: string,
  sessionToken: string,
  streakCycleNumber?: number
): Promise<RewardClaimResult> {
  if (!minnitId || !sessionToken) {
    return { success: false, error: 'UNAUTHORIZED' };
  }

  try {
    const { data, error } = await supabase.rpc('claim_streak_reward', {
      p_minnit_id: minnitId,
      p_session_token: sessionToken,
      p_streak_cycle_number: streakCycleNumber ?? null,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    return (data || { success: false, error: 'CLAIM_FAILED' }) as RewardClaimResult;
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Network error claiming streak reward.',
    };
  }
}

/**
 * Atomically consume one spin entitlement and receive the server-selected wheel slot.
 */
export async function executeRiderSpin(
  minnitId: string,
  sessionToken: string
): Promise<SpinExecutionResult> {
  if (!minnitId || !sessionToken) {
    return { success: false, error: 'UNAUTHORIZED' };
  }

  try {
    const { data, error } = await supabase.rpc('execute_rider_spin', {
      p_minnit_id: minnitId,
      p_session_token: sessionToken,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    return (data || { success: false, error: 'SPIN_FAILED' }) as SpinExecutionResult;
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Network error executing spin.',
    };
  }
}

/**
 * Atomically open the unlocked Mystery Reward Box for the active cycle (max ₹150).
 */
export async function openMysteryBox(
  minnitId: string,
  sessionToken: string,
  cycleId?: string | null
): Promise<MysteryBoxOpenResult> {
  if (!minnitId || !sessionToken) {
    return { success: false, error: 'UNAUTHORIZED' };
  }

  try {
    const { data, error } = await supabase.rpc('open_mystery_box', {
      p_minnit_id: minnitId,
      p_session_token: sessionToken,
      p_cycle_id: cycleId || null,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    return (data || { success: false, error: 'MYSTERY_BOX_FAILED' }) as MysteryBoxOpenResult;
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Network error opening mystery box.',
    };
  }
}

/**
 * Mark a Rider Level upgrade event as celebrated so it never repeats.
 */
export async function acknowledgeLevelUpEvent(
  minnitId: string,
  sessionToken: string,
  eventId: string
): Promise<{ success: boolean }> {
  if (!minnitId || !sessionToken || !eventId) {
    return { success: false };
  }

  try {
    const { data, error } = await supabase.rpc('acknowledge_level_up_event', {
      p_minnit_id: minnitId,
      p_session_token: sessionToken,
      p_event_id: eventId,
    });

    if (error) return { success: false };
    return { success: Boolean(data?.success) };
  } catch {
    return { success: false };
  }
}

/**
 * Retrieve paginated immutable reward transaction history.
 */
export async function fetchRiderRewardHistory(
  minnitId: string,
  sessionToken: string,
  limit: number = 50,
  offset: number = 0
): Promise<{ items: RewardLedgerItem[]; total: number; error?: string }> {
  if (!minnitId || !sessionToken) {
    return { items: [], total: 0, error: 'UNAUTHORIZED' };
  }

  try {
    const { data, error } = await supabase.rpc('get_rider_reward_history', {
      p_minnit_id: minnitId,
      p_session_token: sessionToken,
      p_limit: limit,
      p_offset: offset,
    });

    if (error || !data?.success) {
      return {
        items: [],
        total: 0,
        error: error?.message || data?.error || 'Unable to load reward history.',
      };
    }

    return {
      items: (data.items || []) as RewardLedgerItem[],
      total: Number(data.total || 0),
    };
  } catch (err: unknown) {
    return {
      items: [],
      total: 0,
      error: err instanceof Error ? err.message : 'Network error loading reward history.',
    };
  }
}
