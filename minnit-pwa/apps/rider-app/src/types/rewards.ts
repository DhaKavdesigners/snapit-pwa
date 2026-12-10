export type RewardTransactionType =
  | 'DAILY_MISSION'
  | 'STREAK_7_DAY'
  | 'SPIN_WIN'
  | 'MYSTERY_BOX'
  | 'ADMIN_ADJUSTMENT';

export type RewardTransactionStatus =
  | 'CREDITED'
  | 'PENDING_REVIEW'
  | 'SETTLED'
  | 'VOIDED';

export interface RewardWalletSummary {
  balance: number;
  total_earned: number;
  total_withdrawn: number;
}

export interface DailyMissionData {
  mission_date: string;
  target_deliveries: number;
  completed_deliveries: number;
  reward_amount: number;
  status: 'IN_PROGRESS' | 'UNLOCKED' | 'CLAIMED';
  claimed_at: string | null;
}

export interface ClaimableStreakInfo {
  streak_cycle_number: number;
  streak_start_date: string;
  streak_end_date: string;
  reward_amount: number;
}

export interface StreakData {
  required_days: number;
  reward_amount: number;
  current_streak_days: number;
  active_dates: string[];
  streak_start_date: string | null;
  last_active_date: string | null;
  total_streaks_completed: number;
  eligibility_rule_notes: string;
  claimable_streak: ClaimableStreakInfo | null;
}

export interface SpinWheelSlot {
  id: string;
  slot_index: number;
  label: string;
  prize_amount: number;
  is_win: boolean;
  color_hex: string;
  text_color_hex: string;
}

export interface SpinHistoryItem {
  id: string;
  slot_index: number;
  prize_label: string;
  prize_amount: number;
  is_win: boolean;
  spun_at: string;
}

export interface SpinWinData {
  available_spins: number;
  max_prize_amount: number;
  milestone_deliveries: number | null;
  auto_unlock_enabled: boolean;
  milestone_scope: 'DAILY' | 'CYCLE' | 'LIFETIME';
  slots: SpinWheelSlot[];
  recent_spins: SpinHistoryItem[];
}

export interface RiderLevelTier {
  level_key: string;
  level_name: string;
  tier_order: number;
  min_deliveries: number;
  max_deliveries: number | null;
  badge_image_path: string;
  accent_color: string;
}

export interface NextLevelInfo {
  level_key: string;
  level_name: string;
  min_deliveries: number;
  badge_image_path: string;
  deliveries_remaining: number;
}

export interface PendingLevelUpEvent {
  event_id: string;
  level_key: string;
  level_name: string;
  achieved_at_deliveries: number;
}

export interface RiderLevelData {
  lifetime_deliveries: number;
  current_level: RiderLevelTier;
  next_level: NextLevelInfo | null;
  all_levels: RiderLevelTier[];
  pending_level_up: PendingLevelUpEvent | null;
}

export interface MysteryBoxPrizeOption {
  id: string;
  label: string;
  prize_amount: number;
  probability_pct: number;
}

export interface MysteryBoxLastClaim {
  claim_id: string;
  prize_amount: number;
  claimed_at: string;
}

export interface MysteryBoxData {
  cycle_id: string | null;
  cycle_name: string | null;
  cycle_start: string | null;
  cycle_end: string | null;
  target_deliveries: number;
  completed_deliveries: number;
  max_prize: number;
  status: 'IN_PROGRESS' | 'UNLOCKED' | 'CLAIMED';
  prizes: MysteryBoxPrizeOption[];
  last_claim: MysteryBoxLastClaim | null;
}

export interface RewardLedgerItem {
  id: string;
  reward_type: RewardTransactionType;
  amount: number;
  status: RewardTransactionStatus;
  reference_id: string;
  title: string;
  description: string | null;
  metadata?: Record<string, unknown>;
  created_at: string;
}

export interface RewardsDashboardPayload {
  success: boolean;
  error?: string;
  minnit_id: string;
  rider_name: string;
  server_ist_date: string;
  wallet: RewardWalletSummary;
  daily_mission: DailyMissionData;
  streak: StreakData;
  spin_win: SpinWinData;
  rider_level: RiderLevelData;
  mystery_box: MysteryBoxData;
  ledger: RewardLedgerItem[];
}

export interface SpinExecutionResult {
  success: boolean;
  error?: string;
  spin_id?: string;
  slot_id?: string;
  slot_index?: number;
  prize_label?: string;
  prize_amount?: number;
  is_win?: boolean;
  ledger_id?: string | null;
  wallet_balance?: number;
  remaining_spins?: number;
}

export interface MysteryBoxOpenResult {
  success: boolean;
  error?: string;
  claim_id?: string;
  cycle_id?: string;
  prize_id?: string;
  prize_label?: string;
  prize_amount?: number;
  ledger_id?: string;
  wallet_balance?: number;
}

export interface RewardClaimResult {
  success: boolean;
  error?: string;
  claim_id?: string;
  ledger_id?: string;
  reward_amount?: number;
  wallet_balance?: number;
}
