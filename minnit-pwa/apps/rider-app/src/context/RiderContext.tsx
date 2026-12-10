'use client';

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
  ReactNode,
} from 'react';
import {
  RiderProfile,
  Order,
  EarningsSummary,
  DeliveryZone,
  AlertNotification,
  DeliveryStatus,
  NavigationStage,
  // New types
  AdminConfig,
  RiderSlot,
  RiderBreak,
  OrderAcceptanceEvent,
  OrderAcceptanceResponse,
  OrderAcceptanceExceptionReason,
  ZoneStatus,
  DemandCapacityStatus,
  SlotBookingEligibility,
  PreferenceWindowId,
  RiderShiftSession,
  RiderShiftSessionStatus,
  RiderAvailabilityStatus,
} from '@/types';
import { DEFAULT_ADMIN_CONFIG } from '@/services/adminConfig';
import {
  generateDailySlots,
  generateAllSlots,
  getTodayDateString,
  findNextSlot,
  buildExtendedSlot,
  isSlotOnlineReady,
  timeToTodayMs,
  calculateAvailableRiderCapacity,
  evaluateHighDemandState,
  checkSlotBookingEligibility,
  RiderAvailabilityItem,
} from '@/services/slotService';
import {
  checkZoneStatus,
  startWatchingZone,
  stopWatchingZone,
  setMockLocationConfig,
  getMockLocationConfig,
  fetchLiveZonesFromSupabase,
  getCachedZones,
  setCachedZones,
} from '@/services/zoneService';
import {
  getNow,
  getNowDate,
  setMockTimeConfig,
  getMockTimeConfig,
  resetMockEnvironment as resetMockEnv,
  TestAppMode,
  setTestMode as setTestModeService,
  getTestMode,
} from '@/services/mockService';
import {
  createSlotBookedAlert,
  createSlotReminderAlert,
  createSlotActiveAlert,
  createSlotEndingAlert,
  createSlotEndedAlert,
  createSlotExtendedAlert,
  createSlotCancelledAlert,
  createZoneEnteredAlert,
  createZoneExitedAlert,
  createBreakStartedAlert,
  createBreakEndingAlert,
  createBreakExceededAlert,
  createBreakEmergencyAlert,
  createAcceptanceWarningAlert,
  createWaitlistAvailableAlert,
} from '@/services/notificationService';
import {
  fetchStores,
  fetchLiveOrders,
  fetchAllRiders,
  fetchRiderDeliveredStats,
  assignRiderToOrder,
  checkOrderDispatchEligibility,
  updateDbOrderStatus,
  updateDbOrderHandover,
  subscribeToOrders,
  mapDbOrderToAppOrder,
  registerRiderInDb,
  loginRiderWithMpin,
  loginRiderWithMpinOnly,
  loginRiderWithRiderId,
  fetchRiderProfileFromDb,
  updateRiderLiveLocation,
  updateRiderOnlineStatus,
} from '@/services/supabaseOrderService';
import { isRiderEligibleForOrder, type CandidateRider } from '@/services/assignmentService';
import { supabase } from '@/lib/supabase';
import {
  getLocalSessionToken,
  activateDeviceSession,
  validateDeviceSession,
  terminateDeviceSession,
  subscribeToSessionInvalidation,
  clearLocalSessionToken,
} from '@/services/riderSessionService';
import { verifyDeliveryPin } from '../../../../common_logic/deliveryLogic';
import { soundEngine } from '@/services/soundService';
import { formatOrderNumber } from '@/utils/orderUtils';
import {
  fetchRiderPreferences,
  saveRiderPreferences,
  getLocalPreferences,
  saveLocalPreferences,
  getLocalTomorrowPreferences,
  getMultiDayPreferences,
  saveLocalDayPreferences,
} from '@/services/preferenceService';
import {
  createShiftSession,
  extendShiftSession,
  endShiftSession,
  getLocalShiftSession,
  saveLocalShiftSession,
  isSessionValidAndActive,
  incrementSessionOrders,
  getSessionRemainingMs,
  getSessionBreakAllowanceMinutes,
  formatRemainingBreakTime,
  canExtendSession,
} from '@/services/sessionService';

// ─── Context Type ─────────────────────────────────────────────────────────────

interface CanGoOnlineResult {
  canGo: boolean;
  reason: string;
}

interface RiderContextType {
  // ── Existing ──
  rider: RiderProfile;
  isOnline: boolean;
  activeOrder: Order | null;
  incomingOrder: Order | null;
  ordersHistory: Order[];
  cancelledOrders: Order[];
  earnings: EarningsSummary;
  zones: DeliveryZone[];
  alerts: AlertNotification[];
  desktopFrame: boolean;
  toggleOnline: () => void;
  toggleDesktopFrame: () => void;
  setOnlineStatus: (status: boolean) => void;
  acceptIncomingOrder: () => void | Promise<void>;
  declineIncomingOrder: () => void;
  advanceActiveOrderStatus: () => void | Promise<boolean>;
  setActiveOrderStatus: (status: DeliveryStatus) => void;
  startNavigation: () => void;
  markOrderPickedUp: () => void | Promise<boolean>;
  confirmRiderPickup: () => void | Promise<boolean>;
  setNavStage: (stage: NavigationStage) => void;
  completeDeliveryWithOtp: (otp: string) => boolean;
  triggerMockOrder: () => void;
  simulateMerchantReadyForPickup: (ready?: boolean) => void;
  simulateShopkeeperHandover: (confirmed?: boolean) => void;
  resetActiveOrder: () => void;
  updateRiderProfile: (updates: Partial<RiderProfile>) => void;
  simulateApproval: () => void;
  resetOnboarding: () => void;
  transferWalletToBank: (amount: number) => boolean;
  markAlertAsRead: (id: string) => void;
  markAllAlertsAsRead: () => void;
  clearAllAlerts: () => void;
  loginWithMpin: (phone: string, mpin: string) => Promise<{ success: boolean; error?: string; verificationStatus?: 'PENDING' | 'APPROVED' | 'REJECTED'; riderId?: string }>;
  loginWithMpinOnly: (mpin: string) => Promise<{ success: boolean; error?: string }>;
  loginWithRiderId: (riderId: string, mpin: string) => Promise<{ success: boolean; error?: string; verificationStatus?: 'PENDING' | 'APPROVED' | 'REJECTED'; riderId?: string }>;
  sessionToken: string | null;
  sessionInvalidatedMessage: string | null;
  clearSessionInvalidatedMessage: () => void;
  registerRider: (data: {
    name: string;
    phone: string;
    mpin: string;
    dob?: string;
    vehicleType?: string;
    vehicleNumber?: string;
    vehicleModel?: string;
    hasDrivingLicense?: boolean;
    selectedZone?: string;
    selectedZoneId?: string;
    altPhone?: string;
    email?: string;
    address?: string;
    addressStreet?: string;
    addressArea?: string;
    addressCity?: string;
    addressPincode?: string;
    aadhaarNumber?: string;
    aadhaarDocUrl?: string;
    panNumber?: string;
    panDocUrl?: string;
    dlNumber?: string;
    dlDocUrl?: string;
    upiId?: string;
    payoutMode?: 'UPI' | 'BANK';
    bankAccountHolder?: string;
    bankAccountNo?: string;
    bankIfsc?: string;
    bankPassbookDocUrl?: string;
    avatarUrl?: string;
    selfieCapturedUrl?: string;
  }) => Promise<{ success: boolean; riderId?: string; error?: string }>;
  logout: () => void;
  isHydrated: boolean;
  // ── New ──
  adminConfig: AdminConfig;
  slots: RiderSlot[];
  bookedSlotIds: string[];
  activeSlot: RiderSlot | null;
  upcomingSlot: RiderSlot | null;
  riderBreak: RiderBreak | null;
  zoneStatus: ZoneStatus;
  gpsCoords: { lat: number; lng: number } | null;
  orderAcceptanceEvents: OrderAcceptanceEvent[];
  nonAcceptanceCount: number;
  bookSlot: (slotId: string, zoneId: string, zoneName: string) => void;
  cancelSlot: (slotId: string) => void;
  extendSlot: (currentSlotId: string, nextSlotId: string) => void;
  addSlotToWaitlist: (slotId: string) => void;
  startBreak: () => void;
  endBreak: () => void;
  startEmergencyBreak: (reason: string) => void;
  canGoOnline: () => CanGoOnlineResult;
  recordOrderAcceptance: (
    orderId: string,
    response: OrderAcceptanceResponse,
    exceptionReason?: OrderAcceptanceExceptionReason
  ) => void;
  refreshZoneStatus: () => void;
  refreshSlots: () => void;
  // Dev Mock Location & Time & Mode
  testMode: TestAppMode;
  setTestMode: (mode: TestAppMode) => void;
  demandStatus: DemandCapacityStatus;
  getSlotEligibility: (slot: RiderSlot) => SlotBookingEligibility;
  simulatedDemand: { active: boolean; isHighDemand: boolean; ordersDemand?: number; capacity?: number } | null;
  setSimulatedDemand: (override: { active: boolean; isHighDemand: boolean; ordersDemand?: number; capacity?: number } | null) => void;
  isMockLocationEnabled: boolean;
  mockZoneId: string | null;
  enableMockLocation: (zoneId?: string, customCoords?: { lat: number; lng: number }) => void;
  disableMockLocation: () => void;
  setMockZone: (zoneId: string) => void;
  isMockTimeEnabled: boolean;
  mockTimestamp: number | null;
  enableMockTime: (timeStr: string, dateStr?: string) => void;
  disableMockTime: () => void;
  setMockTimePreset: (preset: 'booked_slot_start' | 'active_slot' | 'slot_expiry' | 'cutoff_passed' | 'morning_10am') => void;
  resetTestEnvironment: () => void;
  // Availability Preferences
  ridingPreferences: PreferenceWindowId[];
  tomorrowPreferences: PreferenceWindowId[];
  saveRidingPreferences: (preferences: PreferenceWindowId[], target?: 'today' | 'tomorrow') => Promise<boolean>;
  // Flexible Riding Session
  activeSession: RiderShiftSession | null;
  startSession: (zoneId: string, zoneName: string, durationHours: number) => Promise<RiderShiftSession>;
  extendSession: (addHours?: number) => Promise<boolean>;
  endSessionEarly: () => Promise<void>;
  isStartRidingOpen: boolean;
  openStartRiding: () => void;
  closeStartRiding: () => void;
  riderAvailabilityStatus: RiderAvailabilityStatus;
  availableForOrder: boolean;
  sessionCompletedData: { ordersCompleted: number; earnings: number; durationMinutes: number } | null;
  dismissSessionCompleted: () => void;
  sessionBreakUsedMs: number;
  remainingBreakAllowanceMs: number;
  breakOrderPreview: Order | null;
  dismissBreakOrderPreview: () => void;
  // Interactive Onboarding Demo Flow
  isDemoMode: boolean;
  demoStep: 'idle' | 'zone_check' | 'go_online' | 'accept_order' | 'navigate_store' | 'wait_packaging' | 'handover_ready' | 'navigate_customer' | 'confirm_delivery' | 'earnings_reflection' | 'completed';
  demoCreditedAmount: number;
  startInteractiveDemo: () => void;
  setDemoStep: (step: 'idle' | 'zone_check' | 'go_online' | 'accept_order' | 'navigate_store' | 'wait_packaging' | 'handover_ready' | 'navigate_customer' | 'confirm_delivery' | 'earnings_reflection' | 'completed') => void;
  advanceDemoStep: () => void;
  completeInteractiveDemo: () => void;
  // Live Guided App Tour Flow
  isTourOpen: boolean;
  startTour: () => void;
  closeTour: () => void;
  completeTour: () => void;
  // Rewards sync tick
  rewardsRefreshTick: number;
  triggerRewardsRefresh: () => void;
}

// ─── Default Data ─────────────────────────────────────────────────────────────

// ─── Default Data ─────────────────────────────────────────────────────────────

const defaultRider: RiderProfile = {
  name: '',
  dob: '',
  phone: '',
  altPhone: '',
  email: '',
  address: '',
  avatarUrl: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150',
  selfieCapturedUrl: '',
  aadhaarNumber: '',
  aadhaarDoc: '',
  panNumber: '',
  panDoc: '',
  dlNumber: '',
  dlDoc: '',
  walletBalance: 0,
  payoutMode: 'UPI',
  upiId: '',
  bankAccountHolder: '',
  bankAccountNo: '',
  bankIfsc: '',
  rating: 5.0,
  totalDeliveries: 0,
  acceptanceRate: 100,
  vehicleType: 'Bike',
  vehicleNumber: '',
  vehicleModel: '',
  hasDrivingLicense: true,
  addressStreet: '',
  addressArea: '',
  addressCity: '',
  addressPincode: '',
  selectedZone: 'Robertsonpet',
  selectedZoneId: 'Z01',
  isVerified: false,
  verificationStep: 1,
  verificationStatus: 'PENDING',
  isAuthenticated: false,
  riderId: '',
  minnit_id: '',
  minnitId: '',
  home_hub: 'KGF',
  homeHub: 'KGF',
  active_session_token: null,
};

const initialIncomingOrder: Order | null = null;

const initialEarnings: EarningsSummary = {
  today: 0,
  todayTarget: 1500,
  todayDeliveries: 0,
  todayTargetDeliveries: 10,
  thisWeek: 0,
  weekDeliveries: 0,
  thisMonth: 0,
  monthDeliveries: 0,
  baseFare: 0,
  incentives: 0,
  tips: 0,
  dailyTrend: [
    { day: 'Monday', dayShort: 'M', amount: 0, deliveries: 0 },
    { day: 'Tuesday', dayShort: 'T', amount: 0, deliveries: 0 },
    { day: 'Wednesday', dayShort: 'W', amount: 0, deliveries: 0 },
    { day: 'Thursday', dayShort: 'T', amount: 0, deliveries: 0, isToday: true },
    { day: 'Friday', dayShort: 'F', amount: 0, deliveries: 0 },
    { day: 'Saturday', dayShort: 'S', amount: 0, deliveries: 0 },
    { day: 'Sunday', dayShort: 'S', amount: 0, deliveries: 0 },
  ],
};

const availableZones: DeliveryZone[] = [];

const initialAlerts: AlertNotification[] = [
  {
    id: 'alert-welcome',
    type: 'system',
    title: '🎉 Welcome to Minnit Rider',
    message: 'Your rider cockpit is active. Start a flexible riding session anytime to begin receiving delivery orders.',
    time: 'Today',
    read: false,
    priority: 'normal',
    actionRoute: '/',
    actionLabel: 'Go Online',
  },
  {
    id: 'alert-zone-info',
    type: 'zone_entered',
    title: '📍 Delivery Zone Active',
    message: 'Your default operating zone is Robertsonpet. Orders from nearby restaurants will dispatch directly to your phone with sound alerts.',
    time: 'Today',
    read: false,
    priority: 'normal',
    actionRoute: '/availability',
    actionLabel: 'View Zones',
  },
  {
    id: 'alert-wallet-info',
    type: 'payout',
    title: '💳 Instant UPI / Bank Payouts',
    message: 'Complete orders to build daily earnings with instant bank withdrawals anytime from your wallet.',
    time: 'Today',
    read: false,
    priority: 'normal',
    actionRoute: '/earnings',
    actionLabel: 'Check Wallet',
  },
];

const completedOrdersSeed: Order[] = [];

// ─── Context ──────────────────────────────────────────────────────────────────

const RiderContext = createContext<RiderContextType | undefined>(undefined);

export const RiderProvider = ({ children }: { children: ReactNode }) => {
  // ── Existing state ──
  const [rider, setRider] = useState<RiderProfile>(defaultRider);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [sessionInvalidatedMessage, setSessionInvalidatedMessage] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(false); // Default offline — slot gate
  const [activeOrder, setActiveOrder] = useState<Order | null>(null);
  const [incomingOrder, setIncomingOrder] = useState<Order | null>(null);
  const [ordersHistory, setOrdersHistory] = useState<Order[]>(completedOrdersSeed);
  const [cancelledOrders, setCancelledOrders] = useState<Order[]>([]);
  const [earnings, setEarnings] = useState<EarningsSummary>(initialEarnings);
  const [zones, setZones] = useState<DeliveryZone[]>(() => {
    const cached = getCachedZones();
    return cached.length > 0 ? cached : [];
  });
  const [alerts, setAlerts] = useState<AlertNotification[]>(initialAlerts);
  const [desktopFrame, setDesktopFrame] = useState<boolean>(false);
  const [rewardsRefreshTick, setRewardsRefreshTick] = useState<number>(0);
  const triggerRewardsRefresh = useCallback(() => {
    setRewardsRefreshTick((prev) => prev + 1);
  }, []);
  const handledOrderIdsRef = useRef<Set<string>>(new Set());
  const activeOrderRef = useRef<Order | null>(null);
  activeOrderRef.current = activeOrder;

  // ── New state ──
  const [adminConfig] = useState<AdminConfig>(DEFAULT_ADMIN_CONFIG);
  const [bookedSlotIds, setBookedSlotIds] = useState<string[]>([]);
  const [slots, setSlots] = useState<RiderSlot[]>([]);
  const [activeSlot, setActiveSlot] = useState<RiderSlot | null>(null);
  const [upcomingSlot, setUpcomingSlot] = useState<RiderSlot | null>(null);
  const [riderBreak, setRiderBreak] = useState<RiderBreak | null>(null);
  const [zoneStatus, setZoneStatus] = useState<ZoneStatus>('unknown');
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [orderAcceptanceEvents, setOrderAcceptanceEvents] = useState<OrderAcceptanceEvent[]>([]);
  const [nonAcceptanceCount, setNonAcceptanceCount] = useState<number>(0);

  // ── Demand & Rider Capacity state ──
  const [demandStatus, setDemandStatus] = useState<DemandCapacityStatus>({
    availableRiderCapacity: 0,
    activeOrdersDemand: 0,
    isHighDemand: false,
    totalOnlineRiders: 0,
    busyRiders: 0,
    breakRiders: 0,
    outsideZoneRiders: 0,
    offlineRiders: 0,
    zoneId: 'Z01',
    lastUpdated: Date.now(),
  });
  const [simulatedDemand, setSimulatedDemandState] = useState<{
    active: boolean;
    isHighDemand: boolean;
    ordersDemand?: number;
    capacity?: number;
  } | null>(null);
  const cachedDbOrdersRef = useRef<any[]>([]);
  const cachedDbRidersRef = useRef<any[]>([]);

  // ── Refs for notification de-duplication ──
  const sentReminderRef = useRef<Set<string>>(new Set());
  const sentEndingRef = useRef<Set<string>>(new Set());
  const sentActiveRef = useRef<Set<string>>(new Set());
  const sentEndedRef = useRef<Set<string>>(new Set());
  const breakWarn5Ref = useRef<Set<string>>(new Set());
  const breakWarn1Ref = useRef<Set<string>>(new Set());
  const breakExceededRef = useRef<Set<string>>(new Set());
  const prevZoneStatusRef = useRef<ZoneStatus>('unknown');

  const [ridingPreferences, setRidingPreferences] = useState<PreferenceWindowId[]>([]);
  const [tomorrowPreferences, setTomorrowPreferences] = useState<PreferenceWindowId[]>([]);
  const [isHydrated, setIsHydrated] = useState<boolean>(false);

  // ── Flexible Riding Session state ──
  const [activeSession, setActiveSession] = useState<RiderShiftSession | null>(null);
  const [isStartRidingOpen, setIsStartRidingOpen] = useState<boolean>(false);
  const [sessionCompletedData, setSessionCompletedData] = useState<{
    ordersCompleted: number;
    earnings: number;
    durationMinutes: number;
  } | null>(null);
  const completedOrderIdsRef = useRef<Set<string>>(new Set());
  const sessionExpiredPendingDeliveryRef = useRef<boolean>(false);

  // ── Session Break Allowance State ──
  const [sessionBreakUsedMs, setSessionBreakUsedMs] = useState<number>(0);
  const sessionBreakAllowanceMins = getSessionBreakAllowanceMinutes(activeSession?.planned_duration_mins);
  const totalBreakAllowanceMs = sessionBreakAllowanceMins * 60000;
  const remainingBreakAllowanceMs = Math.max(0, totalBreakAllowanceMs - sessionBreakUsedMs);

  // Computed availability status: OFFLINE | ONLINE_IDLE | ONLINE_BUSY | ON_BREAK
  const isBreakActive = Boolean(riderBreak && !riderBreak.endedAt);
  const riderAvailabilityStatus: RiderAvailabilityStatus = !isOnline
    ? 'OFFLINE'
    : isBreakActive
    ? 'ON_BREAK'
    : activeOrder
    ? 'ONLINE_BUSY'
    : 'ONLINE_IDLE';

  const availableForOrder =
    isOnline && !isBreakActive && !activeOrder && Boolean(activeSession && isSessionValidAndActive(activeSession));

  // ── Break-Mode Live Order Preview State ──
  const [breakOrderPreview, setBreakOrderPreview] = useState<Order | null>(null);
  const breakPreviewTimerRef = useRef<NodeJS.Timeout | null>(null);
  const previewedOrderIdsRef = useRef<Set<string>>(new Set());
  const isBreakActiveRef = useRef<boolean>(false);
  isBreakActiveRef.current = isBreakActive;
  const isOnlineRef = useRef<boolean>(false);
  isOnlineRef.current = isOnline;

  const dismissBreakOrderPreview = useCallback(() => {
    if (breakPreviewTimerRef.current) {
      clearTimeout(breakPreviewTimerRef.current);
      breakPreviewTimerRef.current = null;
    }
    setBreakOrderPreview(null);
  }, []);

  const showBreakOrderPreview = useCallback((order: Order) => {
    const orderId = String(order.id).trim();
    // Do not show duplicate preview for the same order
    if (previewedOrderIdsRef.current.has(orderId)) return;
    previewedOrderIdsRef.current.add(orderId);

    // Play subtle, non-intrusive single ping
    try {
      soundEngine.playBreakPreviewBeep();
    } catch {}

    setBreakOrderPreview(order);

    if (breakPreviewTimerRef.current) {
      clearTimeout(breakPreviewTimerRef.current);
    }

    breakPreviewTimerRef.current = setTimeout(() => {
      setBreakOrderPreview(null);
      breakPreviewTimerRef.current = null;
    }, 5000);
  }, []);

  // ─── Interactive Onboarding Demo Flow State ─────────────────────────────────
  const [isDemoMode, setIsDemoMode] = useState<boolean>(false);
  const [demoStep, setDemoStep] = useState<
    'idle' | 'zone_check' | 'go_online' | 'accept_order' | 'navigate_store' | 'wait_packaging' | 'handover_ready' | 'navigate_customer' | 'confirm_delivery' | 'earnings_reflection' | 'completed'
  >('idle');
  const [demoCreditedAmount, setDemoCreditedAmount] = useState<number>(0);

  const startInteractiveDemo = useCallback(() => {
    // Rider order demo tour removed per user request
    setIsTourOpen(false);
    setIsDemoMode(false);
  }, []);

  // ─── Live Guided App Tour Flow State ────────────────────────────────────────
  const [isTourOpen, setIsTourOpen] = useState<boolean>(false);

  const startTour = useCallback(() => {
    setIsTourOpen(true);
  }, []);

  const closeTour = useCallback(() => {
    setIsTourOpen(false);
  }, []);

  const completeTour = useCallback(() => {
    setIsTourOpen(false);
    const riderKey = rider.phone || rider.minnit_id || rider.riderId || 'default_rider';
    try {
      localStorage.setItem(`minnit_unapproved_tour_seen_${riderKey}`, 'true');
    } catch {}
    // NOTE: Do not set rider_instructions_completed or approval_welcome_seen here.
    // Those are reserved for the approved rider demo flow.
  }, [rider]);

  const advanceDemoStep = useCallback(() => {
    setDemoStep((prev) => {
      switch (prev) {
        case 'zone_check': return 'go_online';
        case 'go_online': return 'accept_order';
        case 'accept_order': return 'navigate_store';
        case 'navigate_store': return 'wait_packaging';
        case 'wait_packaging': return 'handover_ready';
        case 'handover_ready': return 'navigate_customer';
        case 'navigate_customer': return 'confirm_delivery';
        case 'confirm_delivery': return 'earnings_reflection';
        case 'earnings_reflection': return 'completed';
        default: return 'idle';
      }
    });
  }, []);

  const completeInteractiveDemo = useCallback(() => {
    setIsDemoMode(false);
    setDemoStep('idle');
    setActiveOrder((prev) => (prev && String(prev.id).startsWith('req-') ? null : prev));
    setIncomingOrder((prev) => (prev && String(prev.id).startsWith('req-') ? null : prev));
    setIsOnline(false);

    const riderKey = rider.phone || rider.minnit_id || rider.riderId || 'default_rider';
    try {
      localStorage.setItem(`minnit_demo_completed_${riderKey}`, 'true');
      localStorage.setItem(`minnit_first_login_instructions_${riderKey}`, 'true');
      localStorage.setItem(`minnit_rider_instructions_completed_${riderKey}`, 'true');
      localStorage.setItem(`minnit_approval_welcome_seen_${riderKey}`, 'true');
    } catch {}
    setRider((prev) => ({ ...prev, rider_instructions_completed: true }));

    if (demoCreditedAmount > 0) {
      setRider((prev) => ({
        ...prev,
        walletBalance: Math.max(0, (prev.walletBalance || 0) - demoCreditedAmount),
        totalDeliveries: Math.max(0, (prev.totalDeliveries || 0) - 1),
        rider_instructions_completed: true,
      }));
      setEarnings((prev) => ({
        ...prev,
        today: Math.max(0, (prev.today || 0) - demoCreditedAmount),
        todayDeliveries: Math.max(0, (prev.todayDeliveries || 0) - 1),
        thisWeek: Math.max(0, (prev.thisWeek || 0) - demoCreditedAmount),
        thisMonth: Math.max(0, (prev.thisMonth || 0) - demoCreditedAmount),
        baseFare: Math.max(0, (prev.baseFare || 0) - demoCreditedAmount),
      }));
      setOrdersHistory((prev) => prev.filter((o) => !String(o.id).startsWith('req-')));
      setAlerts((prev) => prev.filter((a) => a.type !== 'payout'));
      setDemoCreditedAmount(0);
      try {
        localStorage.removeItem('snapit_active_order_v2');
        localStorage.removeItem('snapit_incoming_order_v2');
        localStorage.removeItem('snapit_online_status_v2');
      } catch {}
    }
  }, [demoCreditedAmount, rider]);


  useEffect(() => {
    try {
      const savedToken = getLocalSessionToken();
      if (savedToken) {
        setSessionToken(savedToken);
      }

      let isUnverified = false;
      const savedRider = localStorage.getItem('snapit_rider_profile_v2');
      if (savedRider) {
        const parsedRider = JSON.parse(savedRider);
        setRider(parsedRider);
        isUnverified = parsedRider.isVerified === false || parsedRider.verificationStatus === 'PENDING';

        // Asynchronously verify with Supabase DB if this profile actually exists
        const chkPhone = (parsedRider.phone || '').replace(/[^0-9]/g, '').slice(-10);
        const chkId = parsedRider.minnit_id || parsedRider.minnitId || parsedRider.id || parsedRider.riderId || '';
        if (chkPhone || chkId) {
          let chk = supabase.from('rider_profiles').select('id, phone');
          if (chkPhone) {
            chk = chk.eq('phone', chkPhone);
          } else {
            chk = chk.or(`id.eq.${chkId},minnit_id.eq.${chkId}`);
          }
          chk.maybeSingle().then(({ data: liveRider, error: chkErr }) => {
            if (!chkErr && !liveRider) {
              console.warn('⚠️ [Rider Boot] Stale rider profile found in localStorage, but deleted from Supabase. Purging.');
              logout();
            }
          });
        }

        if (parsedRider.phone && savedToken) {
          validateDeviceSession(parsedRider.phone, savedToken).then((res) => {
            if (!res.isValid) {
              soundEngine.stopIncomingOrderBuzzer();
              logout();
              setSessionInvalidatedMessage('You have been logged out because your account was signed in on another device.');
            }
          });
        }
        const multi = getMultiDayPreferences(parsedRider.phone);
        setRidingPreferences(multi.todayPreferences);
        setTomorrowPreferences(multi.tomorrowPreferences);
      } else {
        isUnverified = true;
        const multi = getMultiDayPreferences();
        setRidingPreferences(multi.todayPreferences);
        setTomorrowPreferences(multi.tomorrowPreferences);
      }

      if (isUnverified) {
        // Unverified riders exploring UI MUST NOT have active sessions, online status, active orders, or past history
        setIsOnline(false);
        setActiveSession(null);
        setActiveOrder(null);
        setIncomingOrder(null);
        setOrdersHistory([]);
        setEarnings(initialEarnings);
        saveLocalShiftSession(null);
        try {
          localStorage.removeItem('snapit_online_status_v2');
          localStorage.removeItem('snapit_active_order_v2');
          localStorage.removeItem('snapit_incoming_order_v2');
          localStorage.removeItem('snapit_earnings_v2');
          localStorage.removeItem('snapit_orders_history_v2');
          localStorage.removeItem('minnit_active_shift_session');
        } catch {}
      } else {
        const savedOnline = localStorage.getItem('snapit_online_status_v2');
        if (savedOnline !== null) setIsOnline(JSON.parse(savedOnline));

        const savedActive = localStorage.getItem('snapit_active_order_v2');
        if (savedActive) setActiveOrder(JSON.parse(savedActive));

        const savedEarnings = localStorage.getItem('snapit_earnings_v2');
        if (savedEarnings) setEarnings(JSON.parse(savedEarnings));

        const savedBookedIds = localStorage.getItem('snapit_booked_slot_ids_v1');
        if (savedBookedIds) setBookedSlotIds(JSON.parse(savedBookedIds));

        const savedBreak = localStorage.getItem('snapit_rider_break_v1');
        if (savedBreak) setRiderBreak(JSON.parse(savedBreak));

        const savedAcceptance = localStorage.getItem('snapit_acceptance_events_v1');
        if (savedAcceptance) setOrderAcceptanceEvents(JSON.parse(savedAcceptance));

        const savedNonAcceptance = localStorage.getItem('snapit_non_acceptance_count_v1');
        if (savedNonAcceptance) setNonAcceptanceCount(JSON.parse(savedNonAcceptance));

        const savedCancelled = localStorage.getItem('snapit_cancelled_orders_v2');
        if (savedCancelled) setCancelledOrders(JSON.parse(savedCancelled));

        const savedAlerts = localStorage.getItem('snapit_rider_alerts_v1');
        if (savedAlerts) {
          try {
            const parsed = JSON.parse(savedAlerts);
            if (Array.isArray(parsed) && parsed.length > 0) setAlerts(parsed);
          } catch {}
        }

        // Restore handled order IDs to prevent repeat buzzing across reloads
        const savedHandled = localStorage.getItem('snapit_handled_orders_v2');
        if (savedHandled) {
          try {
            const parsed = JSON.parse(savedHandled);
            if (Array.isArray(parsed)) {
              parsed.forEach((id: any) => handledOrderIdsRef.current.add(String(id).trim()));
            }
          } catch {}
        }
        if (savedCancelled) {
          try {
            const parsedCancelled = JSON.parse(savedCancelled);
            if (Array.isArray(parsedCancelled)) {
              parsedCancelled.forEach((o: any) => {
                if (o?.id) handledOrderIdsRef.current.add(String(o.id).trim());
              });
            }
          } catch {}
        }
        if (savedActive) {
          try {
            const parsedActive = JSON.parse(savedActive);
            if (parsedActive?.id) {
              handledOrderIdsRef.current.add(String(parsedActive.id).trim());
            }
          } catch {}
        }

        // Reconstruct flexible riding session from timestamps
        const savedSession = getLocalShiftSession();
        if (savedSession && savedSession.status === 'ACTIVE') {
          const now = Date.now();
          const endMs = new Date(savedSession.committed_until).getTime();
          if (now < endMs) {
            setActiveSession(savedSession);
            setIsOnline(true);
            const savedBreakUsed = localStorage.getItem(`minnit_break_used_${savedSession.id}`);
            if (savedBreakUsed) {
              setSessionBreakUsedMs(Number(savedBreakUsed) || 0);
            }
          } else {
            // Expired while backgrounded / closed
            if (savedActive) {
              // Expired during active delivery: allow completion
              sessionExpiredPendingDeliveryRef.current = true;
              setActiveSession(savedSession);
              setIsOnline(true);
            } else {
              // Expired while idle: finalize session cleanly
              endShiftSession(savedSession.id, false, savedSession.orders_completed);
              setActiveSession(null);
              setIsOnline(false);
              setSessionCompletedData({
                ordersCompleted: savedSession.orders_completed,
                earnings: 0,
                durationMinutes: savedSession.planned_duration_mins,
              });
            }
          }
        }
      }
    } catch (e) {
      console.warn('Could not read local storage', e);
    } finally {
      setIsHydrated(true);
    }
  }, []);

  // ─── Single Active Session: Realtime Invalidation Guard ───────────
  useEffect(() => {
    if (!rider.phone || !sessionToken || !rider.isAuthenticated) {
      return;
    }

    const handleInvalidation = (reason: string) => {
      console.warn('Session invalidated:', reason);
      soundEngine.stopIncomingOrderBuzzer();
      logout();
      setSessionInvalidatedMessage('You have been logged out because your account was signed in on another device.');
    };

    const unsubscribe = subscribeToSessionInvalidation(
      rider.phone,
      sessionToken,
      handleInvalidation
    );

    // Validate session freshness when app becomes visible or reconnects
    const checkSessionFreshness = async () => {
      if (!sessionToken || !rider.phone) return;
      const res = await validateDeviceSession(rider.phone, sessionToken);
      if (!res.isValid) {
        handleInvalidation(res.error || 'Session invalidated on another device');
      }
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        checkSessionFreshness();
      }
    };

    window.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);
    window.addEventListener('online', checkSessionFreshness);

    // Controlled periodic heartbeat check (every 30s)
    const interval = setInterval(checkSessionFreshness, 30000);

    return () => {
      unsubscribe();
      window.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      window.removeEventListener('online', checkSessionFreshness);
      clearInterval(interval);
    };
  }, [rider.phone, sessionToken, rider.isAuthenticated]);

  // ── Sync Active Zones from Supabase & Realtime Subscription ──
  useEffect(() => {
    let isMounted = true;

    const fetchLiveZones = async () => {
      try {
        const liveZones = await fetchLiveZonesFromSupabase();
        if (!isMounted) return;

        if (liveZones && liveZones.length > 0) {
          setZones(liveZones);

          // Auto-reconcile rider's selected zone if pointing to an invalid/outdated zone ID
          setRider((prevRider) => {
            const currentSelectedId = prevRider.selectedZoneId;
            const match = liveZones.find((z) => z.id === currentSelectedId);

            if (!match) {
              const defaultZone = liveZones[0];
              console.log(
                `[RiderContext] Auto-reconciling rider zone from "${currentSelectedId}" to valid zone "${defaultZone.id}" (${defaultZone.name})`
              );

              // Persist update to Supabase if rider has phone
              if (prevRider.phone) {
                const cleanPhone = prevRider.phone.replace(/[^0-9]/g, '').slice(-10);
                supabase
                  .from('rider_profiles')
                  .update({
                    selected_zone_id: defaultZone.id,
                    selected_zone_name: defaultZone.name,
                    updated_at: new Date().toISOString(),
                  })
                  .eq('phone', cleanPhone)
                  .then();
              }

              return {
                ...prevRider,
                selectedZoneId: defaultZone.id,
                selectedZone: defaultZone.name,
              };
            }
            return prevRider;
          });
        }
      } catch (err) {
        console.warn('Failed to fetch live zones from Supabase:', err);
      }
    };

    // 1. Initial immediate fetch
    fetchLiveZones();

    // 2. Realtime subscription to zones table changes
    const zonesChannel = supabase
      .channel('realtime:public:zones')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'zones' },
        (payload) => {
          console.log('[RiderContext] Realtime zones update detected:', payload.eventType);
          fetchLiveZones();
        }
      )
      .subscribe();

    // 3. Refresh on tab focus
    const handleFocus = () => {
      fetchLiveZones();
    };
    window.addEventListener('focus', handleFocus);
    window.addEventListener('visibilitychange', handleFocus);

    // 4. Fallback interval check every 15s
    const interval = setInterval(fetchLiveZones, 15000);

    return () => {
      isMounted = false;
      supabase.removeChannel(zonesChannel);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('visibilitychange', handleFocus);
      clearInterval(interval);
    };
  }, []);

  // ── Sync Live Verification & Profile Updates from Supabase ──
  useEffect(() => {
    const cleanPhone = (rider.phone || '').replace(/[^0-9]/g, '').slice(-10);
    const cleanRiderId = rider.minnit_id || rider.minnitId || rider.id || rider.riderId || '';
    if (!cleanPhone && !cleanRiderId) return;

    const fetchLiveProfile = async () => {
      try {
        let query = supabase.from('rider_profiles').select('*');
        if (cleanPhone) {
          query = query.eq('phone', cleanPhone);
        } else {
          query = query.or(`minnit_id.eq.${cleanRiderId},id.eq.${cleanRiderId}`);
        }

        const { data: dbProfile, error: profileErr } = await query.maybeSingle();

        if (dbProfile && !profileErr) {
          // Strictly evaluate isApproved based on is_verified boolean or explicit APPROVED status
          const isApproved =
            dbProfile.is_verified === true ||
            dbProfile.verification_status === 'APPROVED';

          setRider((prev) => {
            const hasChanged =
              prev.isVerified !== isApproved ||
              prev.verificationStatus !== (isApproved ? 'APPROVED' : 'PENDING') ||
              (!prev.minnit_id && dbProfile.minnit_id) ||
              prev.name !== (dbProfile.name || prev.name) ||
              prev.selectedZone !== (dbProfile.selected_zone_name || prev.selectedZone) ||
              prev.walletBalance !== (dbProfile.wallet_balance ?? prev.walletBalance ?? 0);

            if (!hasChanged) return prev;

            if (!isApproved && prev.isVerified) {
              setIsOnline(false);
              try {
                localStorage.setItem('snapit_online_status_v2', JSON.stringify(false));
              } catch {}
            }

            const updated: RiderProfile = {
              ...prev,
              name: dbProfile.name || prev.name,
              phone: dbProfile.phone || prev.phone,
              minnit_id: dbProfile.minnit_id || prev.minnit_id,
              minnitId: dbProfile.minnit_id || prev.minnitId,
              home_hub: dbProfile.home_hub || prev.home_hub || 'KGF',
              homeHub: dbProfile.home_hub || prev.homeHub || 'KGF',
              riderId: dbProfile.minnit_id || prev.riderId,
              isVerified: isApproved,
              verificationStep: isApproved ? 4 : (dbProfile.verification_step || 3),
              verificationStatus: isApproved ? 'APPROVED' : 'PENDING',
              isAuthenticated: true,
              vehicleType: dbProfile.vehicle_type || prev.vehicleType,
              vehicleNumber: dbProfile.vehicle_number || prev.vehicleNumber,
              selectedZone: dbProfile.selected_zone_name || prev.selectedZone,
              selectedZoneId: dbProfile.selected_zone_id || prev.selectedZoneId,
              walletBalance: Math.max(Number(dbProfile.wallet_balance) || 0, prev.walletBalance || 0),
              totalDeliveries: Math.max(Number(dbProfile.total_deliveries) || 0, prev.totalDeliveries || 0),
            };

            try {
              localStorage.setItem('snapit_rider_profile_v2', JSON.stringify(updated));
            } catch {}

            return updated;
          });
        } else if (!profileErr && !dbProfile) {
          // Profile does not exist in Supabase DB (table cleared or rider deleted)
          console.warn('⚠️ [Rider Profile Sync] Profile does not exist in Supabase DB. Clearing stale local state.');
          logout();
          return;
        }
      } catch (err) {
        // Silent catch
      }
    };

    // 1. Initial live check immediately
    fetchLiveProfile();

    // 2. Realtime WebSocket subscription for instant admin approval reflection and deletion
    const channel = supabase
      .channel(`rider-live-profile-watch-${cleanPhone || cleanRiderId}-${Date.now()}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'rider_profiles',
        },
        (payload: any) => {
          if (payload.eventType === 'DELETE') {
            const delId = payload.old?.id;
            const delPhone = payload.old?.phone;
            if (
              delId === cleanRiderId ||
              delId === rider.riderId ||
              delId === rider.minnit_id ||
              delId === rider.id ||
              delPhone === cleanPhone ||
              delPhone === rider.phone
            ) {
              console.warn('⚡ [Rider Realtime] Profile deleted from DB. Logging out.');
              logout();
              return;
            }
          }
          if (payload.new) {
            const isTarget =
              (cleanPhone && payload.new.phone === cleanPhone) ||
              (cleanRiderId && (payload.new.id === cleanRiderId || payload.new.minnit_id === cleanRiderId));
            if (!isTarget) return;

            console.log('⚡ [Rider Realtime] Profile update received from DB:', payload.new);
            const isApproved =
              payload.new.is_verified === true ||
              payload.new.verification_status === 'APPROVED';

            setRider((prev) => {
              if (!isApproved && prev.isVerified) {
                setIsOnline(false);
                try {
                  localStorage.setItem('snapit_online_status_v2', JSON.stringify(false));
                } catch {}
              }

              const updated: RiderProfile = {
                ...prev,
                name: payload.new.name || prev.name,
                phone: payload.new.phone || prev.phone,
                minnit_id: payload.new.minnit_id || prev.minnit_id,
                minnitId: payload.new.minnit_id || prev.minnitId,
                home_hub: payload.new.home_hub || prev.home_hub || 'KGF',
                homeHub: payload.new.home_hub || prev.homeHub || 'KGF',
                riderId: payload.new.minnit_id || prev.riderId,
                isVerified: isApproved,
                verificationStep: isApproved ? 4 : (payload.new.verification_step || 3),
                verificationStatus: isApproved ? 'APPROVED' : 'PENDING',
                isAuthenticated: true,
                vehicleType: payload.new.vehicle_type || prev.vehicleType,
                vehicleNumber: payload.new.vehicle_number || prev.vehicleNumber,
                selectedZone: payload.new.selected_zone_name || prev.selectedZone,
                selectedZoneId: payload.new.selected_zone_id || prev.selectedZoneId,
                walletBalance: Math.max(Number(payload.new.wallet_balance) || 0, prev.walletBalance || 0),
                totalDeliveries: Math.max(Number(payload.new.total_deliveries) || 0, prev.totalDeliveries || 0),
              };

              try {
                localStorage.setItem('snapit_rider_profile_v2', JSON.stringify(updated));
              } catch {}

              return updated;
            });
          }
        }
      )
      .subscribe();

    // 3. Periodic Profile Fallback Polling (WebSocket realtime is primary; this eliminates main-thread lag)
    const pollTimer = setInterval(fetchLiveProfile, 20000);

    // 4. Instant sync on window focus (When user switches back from Supabase tab)
    const handleFocus = () => {
      fetchLiveProfile();
    };
    window.addEventListener('focus', handleFocus);
    window.addEventListener('visibilitychange', handleFocus);

    return () => {
      supabase.removeChannel(channel);
      clearInterval(pollTimer);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('visibilitychange', handleFocus);
    };
  }, [rider.phone, rider.minnit_id, rider.minnitId, rider.id, rider.riderId]);

  // Fetch remote availability preferences when rider profile phone changes
  useEffect(() => {
    if (!rider.phone) return;
    let isMounted = true;
    fetchRiderPreferences(rider.phone).then((remotePrefs) => {
      if (isMounted && remotePrefs && remotePrefs.length > 0) {
        setRidingPreferences(remotePrefs);
      }
    });
    return () => {
      isMounted = false;
    };
  }, [rider.phone]);

  const saveRidingPreferences = useCallback(
    async (prefs: PreferenceWindowId[], target: 'today' | 'tomorrow' = 'today'): Promise<boolean> => {
      if (target === 'today') {
        setRidingPreferences(prefs);
      } else {
        setTomorrowPreferences(prefs);
      }
      if (rider.phone) {
        const res = await saveRiderPreferences(rider.phone, prefs, target);
        return res.success;
      } else {
        saveLocalDayPreferences(target, prefs);
        return true;
      }
    },
    [rider.phone]
  );

  // ─── LocalStorage persistence ──────────────────────────────────────────────

  useEffect(() => {
    if (!isHydrated) return;
    try {
      localStorage.setItem('snapit_rider_profile_v2', JSON.stringify(rider));
      localStorage.setItem('snapit_online_status_v2', JSON.stringify(isOnline));
      localStorage.setItem('snapit_active_order_v2', JSON.stringify(activeOrder));
      localStorage.setItem('snapit_earnings_v2', JSON.stringify(earnings));
      localStorage.setItem('snapit_booked_slot_ids_v1', JSON.stringify(bookedSlotIds));
      localStorage.setItem('snapit_rider_break_v1', JSON.stringify(riderBreak));
      localStorage.setItem('snapit_acceptance_events_v1', JSON.stringify(orderAcceptanceEvents));
      localStorage.setItem('snapit_non_acceptance_count_v1', JSON.stringify(nonAcceptanceCount));
      localStorage.setItem('snapit_rider_alerts_v1', JSON.stringify(alerts));
    } catch (e) {
      console.warn('Could not write local storage', e);
    }
  }, [isHydrated, rider, isOnline, activeOrder, earnings, bookedSlotIds, riderBreak, orderAcceptanceEvents, nonAcceptanceCount, alerts]);

  // ─── Flexible Session Expiry Monitoring (Timestamp-driven) ─────────────────
  useEffect(() => {
    if (!activeSession || activeSession.status !== 'ACTIVE') return;

    const checkSessionExpiry = () => {
      const now = Date.now();
      const endMs = new Date(activeSession.committed_until).getTime();

      if (now >= endMs) {
        if (activeOrderRef.current) {
          // Critical rule 13: Delivery in progress when session expires!
          // NEVER kick offline, NEVER cancel or interrupt order.
          sessionExpiredPendingDeliveryRef.current = true;
        } else {
          // Rule 14: Session expires while idle.
          const completedCount = activeSession.orders_completed;
          const duration = activeSession.planned_duration_mins;
          endShiftSession(activeSession.id, false, completedCount, rider.phone);
          setActiveSession(null);
          setIsOnline(false);
          setRiderBreak(null);
          setSessionBreakUsedMs(0);
          setSessionCompletedData({
            ordersCompleted: completedCount,
            earnings: 0,
            durationMinutes: duration,
          });
          soundEngine.playSuccessChime();
        }
      }
    };

    checkSessionExpiry();
    const interval = setInterval(checkSessionExpiry, 15000);
    return () => clearInterval(interval);
  }, [activeSession, rider.phone]);

  // ─── Flexible Session Actions ──────────────────────────────────────────────

  const openStartRiding = useCallback(() => {
    if (rider.isVerified === false || rider.verificationStatus === 'PENDING') {
      return;
    }
    setIsStartRidingOpen(true);
  }, [rider.isVerified, rider.verificationStatus]);

  const closeStartRiding = useCallback(() => {
    setIsStartRidingOpen(false);
  }, []);

  const dismissSessionCompleted = useCallback(() => {
    setSessionCompletedData(null);
  }, []);

  const startSession = async (
    zoneId: string,
    zoneName: string,
    durationHours: number
  ): Promise<RiderShiftSession> => {
    if (rider.isVerified === false || rider.verificationStatus === 'PENDING') {
      throw new Error('Verification pending. Rider cannot start a session.');
    }
    const session = await createShiftSession({
      riderId: rider.phone || 'guest-rider',
      zoneId,
      zoneName,
      durationHours,
    });

    setActiveSession(session);
    setIsOnline(true);
    setRiderBreak(null);
    setSessionBreakUsedMs(0);
    setSessionCompletedData(null);
    dismissBreakOrderPreview();
    setIsStartRidingOpen(false);
    sessionExpiredPendingDeliveryRef.current = false;

    setRider((prev) => ({
      ...prev,
      selectedZone: zoneName,
      selectedZoneId: zoneId,
      session_started_at: session.started_at,
      session_ends_at: session.committed_until,
      session_duration_mins: session.planned_duration_mins,
      current_session_id: session.id,
      available_for_order: true,
    }));

    if (rider.phone) {
      updateRiderOnlineStatus(rider.phone, true);
    }

    soundEngine.playSuccessChime();
    return session;
  };

  const extendSession = async (addHours: number = 1): Promise<boolean> => {
    if (!activeSession) return false;
    if (!canExtendSession(activeSession)) {
      console.warn('Session extension is only permitted in the last 30 minutes of the session.');
      return false;
    }
    const updated = await extendShiftSession(activeSession.id, addHours);
    if (updated) {
      setActiveSession(updated);
      sessionExpiredPendingDeliveryRef.current = false;
      soundEngine.playSuccessChime();
      addAlert({
        id: `alert-session-extend-${Date.now()}`,
        title: '⏱️ Session Extended',
        message: `Your riding session has been extended by ${addHours} hour. New end time: ${new Date(updated.committed_until).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`,
        time: 'Just now',
        type: 'slot_extended',
        read: false,
      });
      return true;
    }
    return false;
  };

  const endSessionEarly = async (): Promise<void> => {
    if (!activeSession) {
      setIsOnline(false);
      if (rider.phone) updateRiderOnlineStatus(rider.phone, false);
      return;
    }

    const { actualDurationMins, ordersCompleted, plannedDurationMins } = await endShiftSession(
      activeSession.id,
      true,
      activeSession.orders_completed,
      rider.phone
    );

    setActiveSession(null);
    setIsOnline(false);
    setRiderBreak(null);
    setSessionBreakUsedMs(0);
    sessionExpiredPendingDeliveryRef.current = false;

    setRider((prev) => ({
      ...prev,
      session_started_at: null,
      session_ends_at: null,
      session_duration_mins: null,
      current_session_id: null,
      available_for_order: false,
    }));

    addAlert({
      id: `alert-session-ended-early-${Date.now()}`,
      title: 'Session Ended Early',
      message: `Your riding session ended after ${actualDurationMins} mins (planned: ${plannedDurationMins} mins). No penalty applied.`,
      time: 'Just now',
      type: 'slot_ended',
      read: false,
    });
  };

  // ─── Slot Generation & Active/Upcoming Tracking ────────────────────────────

  const refreshSlots = useCallback((customBookedIds?: string[], customZoneId?: string, customZoneName?: string) => {
    const currentBooked = customBookedIds !== undefined ? customBookedIds : bookedSlotIds;
    const targetZoneId = customZoneId || rider.selectedZoneId || zones[0]?.id || 'Z01';
    const selectedZone = zones.find((z) => z.id === targetZoneId) || zones[0] || {
      id: 'Z01',
      name: 'Robertsonpet',
      radius: '5km radius',
      demand: 'HIGH' as const,
      estDailyEarnings: '₹800 - ₹1,200/day',
      activeRiders: 10,
    };
    const targetZoneName = customZoneName || selectedZone.name;

    const generated = generateAllSlots(
      adminConfig.slot,
      currentBooked,
      selectedZone.id,
      targetZoneName
    );
    setSlots((prev) => {
      if (prev.length === generated.length) {
        let changed = false;
        for (let i = 0; i < prev.length; i++) {
          if (prev[i].id !== generated[i].id || prev[i].status !== generated[i].status) {
            changed = true;
            break;
          }
        }
        if (!changed) return prev;
      }
      return generated;
    });

    const now = getNow();
    const earlyWindow = adminConfig.slot.earlyOnlineWindowMinutes * 60000;

    // Active slot: currently within start–end window (including early window)
    const active = generated.find(
      (s) =>
        currentBooked.includes(s.id) &&
        now >= s.startTimestamp - earlyWindow &&
        now < s.endTimestamp
    ) || null;
    setActiveSlot((prev) => (prev?.id === active?.id ? prev : active));

    // Upcoming slot: next booked slot that hasn't started early window yet
    const upcoming = generated.find(
      (s) =>
        currentBooked.includes(s.id) &&
        now < s.startTimestamp - earlyWindow
    ) || null;
    setUpcomingSlot((prev) => (prev?.id === upcoming?.id ? prev : upcoming));
  }, [bookedSlotIds, adminConfig.slot, zones, rider.selectedZoneId]);

  useEffect(() => {
    refreshSlots();
  }, [refreshSlots]);

  // ─── Demand & Capacity Calculation ─────────────────────────────────────────

  const recalculateDemandStatus = useCallback((ordersList?: any[], ridersList?: any[]) => {
    const currentZoneId = rider.selectedZoneId || zones[0]?.id || 'Z01';

    if (ordersList) cachedDbOrdersRef.current = ordersList;
    if (ridersList) cachedDbRidersRef.current = ridersList;

    if (simulatedDemand?.active) {
      const ordersDemand = simulatedDemand.ordersDemand ?? (simulatedDemand.isHighDemand ? 8 : 1);
      const capacity = simulatedDemand.capacity ?? (simulatedDemand.isHighDemand ? 2 : 4);
      setDemandStatus({
        availableRiderCapacity: capacity,
        activeOrdersDemand: ordersDemand,
        isHighDemand: simulatedDemand.isHighDemand,
        totalOnlineRiders: capacity + (simulatedDemand.isHighDemand ? 2 : 1),
        busyRiders: simulatedDemand.isHighDemand ? 2 : 1,
        breakRiders: 0,
        outsideZoneRiders: 0,
        offlineRiders: 2,
        zoneId: currentZoneId,
        lastUpdated: Date.now(),
      });
      return;
    }

    const orders = cachedDbOrdersRef.current || [];
    const riders = cachedDbRidersRef.current || [];

    // Active unfulfilled orders in system
    const activeOrdersInDb = orders.filter((o: any) => {
      const s = (o.status || '').toUpperCase();
      return !['DELIVERED', 'CANCELLED', 'REJECTED'].includes(s);
    });
    const ordersDemandCount = Math.max(activeOrdersInDb.length, incomingOrder ? 1 : 0);

    // Build fleet representation
    const fleet: RiderAvailabilityItem[] = [
      {
        id: rider.phone || 'current-rider',
        name: rider.name || 'Current Rider',
        isOnline,
        isVerified: rider.isVerified !== false,
        isOnBreak: Boolean(riderBreak && !riderBreak.endedAt),
        isInsideZone: zoneStatus === 'inside' || zoneStatus === 'low_accuracy' || zoneStatus === 'unknown',
        hasActiveOrder: Boolean(activeOrder),
        selectedZoneId: currentZoneId,
      },
    ];

    const otherRidersFromDb = riders.filter((r: any) => r.phone !== rider.phone && r.id !== rider.phone);
    if (otherRidersFromDb.length > 0) {
      for (const r of otherRidersFromDb) {
        const isBusy = orders.some(
          (o: any) => (o.rider_id === r.phone || o.rider_id === r.id) &&
          !['DELIVERED', 'CANCELLED', 'REJECTED'].includes((o.status || '').toUpperCase())
        );
        fleet.push({
          id: r.id || r.phone,
          name: r.name,
          isOnline: Boolean(r.is_online),
          isVerified: r.is_verified !== false,
          isOnBreak: false,
          isInsideZone: true,
          hasActiveOrder: isBusy,
          selectedZoneId: r.selected_zone_id || currentZoneId,
        });
      }
    } else {
      // Dynamic baseline fleet for zone
      const fellowBusy = ordersDemandCount >= 2;
      fleet.push(
        {
          id: 'rider-peer-1',
          name: 'Peer Rider 1',
          isOnline: true,
          isVerified: true,
          isOnBreak: false,
          isInsideZone: true,
          hasActiveOrder: fellowBusy,
          selectedZoneId: currentZoneId,
        },
        {
          id: 'rider-peer-2',
          name: 'Peer Rider 2',
          isOnline: true,
          isVerified: true,
          isOnBreak: false,
          isInsideZone: true,
          hasActiveOrder: ordersDemandCount >= 4,
          selectedZoneId: currentZoneId,
        }
      );
    }

    const capacityStats = calculateAvailableRiderCapacity(fleet, currentZoneId);
    const isHigh = evaluateHighDemandState(ordersDemandCount, capacityStats.availableCapacity);

    setDemandStatus({
      availableRiderCapacity: capacityStats.availableCapacity,
      activeOrdersDemand: ordersDemandCount,
      isHighDemand: isHigh,
      totalOnlineRiders: capacityStats.totalOnline,
      busyRiders: capacityStats.busyCount,
      breakRiders: capacityStats.breakCount,
      outsideZoneRiders: capacityStats.outsideZoneCount,
      offlineRiders: capacityStats.offlineCount,
      zoneId: currentZoneId,
      lastUpdated: Date.now(),
    });
  }, [simulatedDemand, rider.selectedZoneId, rider.phone, rider.name, rider.isVerified, isOnline, riderBreak, zoneStatus, activeOrder, incomingOrder]);

  const setSimulatedDemand = useCallback((override: { active: boolean; isHighDemand: boolean; ordersDemand?: number; capacity?: number } | null) => {
    setSimulatedDemandState(override);
  }, []);

  const getSlotEligibility = useCallback((slot: RiderSlot): SlotBookingEligibility => {
    const now = getNow();
    return checkSlotBookingEligibility(slot, now, adminConfig.slot, demandStatus);
  }, [adminConfig.slot, demandStatus]);

  useEffect(() => {
    recalculateDemandStatus();
  }, [recalculateDemandStatus]);

  // ─── Slot Timer: Notifications + Auto-Offline ──────────────────────────────

  useEffect(() => {
    const interval = setInterval(() => {
      refreshSlots();

      const now = getNow();
      const selectedZone = zones.find((z) => z.id === rider.selectedZoneId) || zones[0];
      if (!selectedZone) return;
      const generated = generateDailySlots(adminConfig.slot, bookedSlotIds, selectedZone.id, selectedZone.name);

      // Check if there is any currently active booked slot running right now
      const hasActiveBookedSlot = generated.some(
        (s) => bookedSlotIds.includes(s.id) && now >= s.startTimestamp && now < s.endTimestamp
      );

      for (const slot of generated) {
        if (!bookedSlotIds.includes(slot.id)) continue;

        const startsIn = slot.startTimestamp - now;
        const endsIn = slot.endTimestamp - now;

        // 10-min pre-slot reminder
        if (startsIn > 0 && startsIn <= 10 * 60000 && !sentReminderRef.current.has(slot.id)) {
          sentReminderRef.current.add(slot.id);
          addAlert(createSlotReminderAlert(slot));
        }

        // Slot became active
        if (
          startsIn <= 0 &&
          endsIn > 0 &&
          !sentActiveRef.current.has(slot.id)
        ) {
          sentActiveRef.current.add(slot.id);
          addAlert(createSlotActiveAlert(slot));
        }

        // 10-min slot ending warning
        if (endsIn > 0 && endsIn <= 10 * 60000 && !sentEndingRef.current.has(slot.id)) {
          sentEndingRef.current.add(slot.id);
          const nextSlot = findNextSlot(slot, generated);
          const nextAvailable = nextSlot !== null && nextSlot.status === 'available';
          addAlert(createSlotEndingAlert(slot, nextAvailable));
        }

        // Slot expired
        if (endsIn <= 0 && !sentEndedRef.current.has(slot.id)) {
          sentEndedRef.current.add(slot.id);

          // Only auto-offline if rider does NOT have another currently active slot
          if (!hasActiveBookedSlot) {
            if (isOnline && !activeOrder) {
              setIsOnline(false);
              addAlert(createSlotEndedAlert(slot));
            } else if (isOnline && activeOrder) {
              // Has active order — stay online until order delivery completes
            }
          }
        }
      }
    }, 30000); // live real-time check every 30 seconds

    return () => clearInterval(interval);
  }, [bookedSlotIds, adminConfig.slot, isOnline, activeOrder, zones, rider.selectedZoneId]);

  // ─── Break Timer: Warnings ─────────────────────────────────────────────────

  useEffect(() => {
    if (!riderBreak || riderBreak.status === 'completed' || riderBreak.endedAt) return;

    const interval = setInterval(() => {
      const now = getNow();
      const elapsed = now - riderBreak.startedAt;
      const allowedMs = adminConfig.break.allowedBreakMinutes * 60000;
      const graceMs = adminConfig.break.gracePeriodMinutes * 60000;

      // 5-min remaining warning
      if (elapsed >= (allowedMs - 5 * 60000) && !breakWarn5Ref.current.has(riderBreak.id)) {
        breakWarn5Ref.current.add(riderBreak.id);
        addAlert(createBreakEndingAlert(5));
      }

      // 1-min remaining warning
      if (elapsed >= (allowedMs - 60000) && !breakWarn1Ref.current.has(riderBreak.id)) {
        breakWarn1Ref.current.add(riderBreak.id);
        addAlert(createBreakEndingAlert(1));
      }

      // Allowance ended
      if (elapsed >= allowedMs && !breakExceededRef.current.has(riderBreak.id)) {
        breakExceededRef.current.add(riderBreak.id);
        addAlert(createBreakExceededAlert());
        setRiderBreak((prev) =>
          prev ? { ...prev, status: 'grace', gracePeriodEndAt: riderBreak.startedAt + allowedMs + graceMs } : prev
        );
      }

      // Grace period ended — auto-resume
      if (elapsed >= allowedMs + graceMs) {
        setRiderBreak((prev) =>
          prev
            ? {
                ...prev,
                endedAt: riderBreak.startedAt + allowedMs + graceMs,
                actualDurationMs: allowedMs + graceMs,
                excessDurationMs: graceMs,
                status: 'completed',
              }
            : prev
        );
        setIsOnline(true);
        clearInterval(interval);
      }
    }, 10000); // check every 10s

    return () => clearInterval(interval);
  }, [riderBreak, adminConfig.break]);

  // ─── Zone Watching ─────────────────────────────────────────────────────────

  const refreshZoneStatus = useCallback(async () => {
    const selectedZone = zones.find((z) => z.id === rider.selectedZoneId) || zones[0];
    if (!selectedZone) return;
    const result = await checkZoneStatus(selectedZone);
    const newStatus = result.status;

    setZoneStatus(newStatus);

    // Zone transition alerts
    if (prevZoneStatusRef.current !== 'inside' && newStatus === 'inside') {
      addAlert(createZoneEnteredAlert(selectedZone.name));
    } else if (prevZoneStatusRef.current === 'inside' && newStatus === 'outside') {
      addAlert(createZoneExitedAlert(selectedZone.name));
    }
    prevZoneStatusRef.current = newStatus;
  }, [zones, rider.selectedZoneId]);

  useEffect(() => {
    const selectedZone = zones.find((z) => z.id === rider.selectedZoneId) || zones[0];
    if (!selectedZone) return;

    startWatchingZone(selectedZone, (result) => {
      const newStatus = result.status;
      setZoneStatus((prev) => {
        if (prev !== 'inside' && newStatus === 'inside') {
          addAlert(createZoneEnteredAlert(selectedZone.name));
        } else if (prev === 'inside' && newStatus === 'outside') {
          addAlert(createZoneExitedAlert(selectedZone.name));
        }
        prevZoneStatusRef.current = newStatus;
        return newStatus;
      });
    });

    return () => {
      stopWatchingZone();
    };
  }, [rider.selectedZoneId, zones]);

  // ─── Real Device GPS Tracking & Live Supabase Location Broadcasting ───────
  useEffect(() => {
    if (!isOnline || typeof window === 'undefined' || !navigator.geolocation) {
      return;
    }

    let lastBroadcastTs = 0;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setGpsCoords({ lat: latitude, lng: longitude });

        // Throttle broadcast to Supabase rider_profiles every 6 seconds
        const now = Date.now();
        if (now - lastBroadcastTs > 6000 && rider.phone) {
          lastBroadcastTs = now;
          updateRiderLiveLocation(rider.phone, latitude, longitude, true);
        }
      },
      (err) => {
        console.warn('Real device GPS watch notice:', err.message);
      },
      {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: 15000,
      }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, [isOnline, rider.phone]);

  // ─── Dev Test Mode ─────────────────────────────────────────────────────────

  const [testMode, setTestModeState] = useState<TestAppMode>(getTestMode());

  const setTestMode = useCallback(
    (mode: TestAppMode) => {
      setTestModeState(mode);
      setTestModeService(mode);
      if (mode === 'driver') {
        setIsMockLocationEnabled(false);
        setMockZoneId(null);
        setIsMockTimeEnabled(false);
        setMockTimestamp(null);
        setGpsCoords(null);
      }
      setTimeout(() => {
        refreshSlots();
        refreshZoneStatus();
      }, 50);
    },
    [refreshSlots, refreshZoneStatus]
  );

  // ─── Dev Mock Location ─────────────────────────────────────────────────────

  const [isMockLocationEnabled, setIsMockLocationEnabled] = useState<boolean>(false);
  const [mockZoneId, setMockZoneId] = useState<string | null>(null);

  const enableMockLocation = useCallback(
    (zoneId?: string, customCoords?: { lat: number; lng: number }) => {
      const targetZoneId = zoneId || rider.selectedZoneId || zones[0]?.id || 'Z01';
      const targetZone = zones.find((z) => z.id === targetZoneId) || zones[0];
      const coords = customCoords || {
        lat: targetZone?.centerLat ?? 12.9571457,
        lng: targetZone?.centerLng ?? 78.274568,
      };
      setIsMockLocationEnabled(true);
      setMockZoneId(targetZoneId);
      setGpsCoords(coords);
      setMockLocationConfig({
        enabled: true,
        coords,
        zoneId: targetZoneId,
      });
    },
    [rider.selectedZoneId, zones]
  );

  const disableMockLocation = useCallback(() => {
    setIsMockLocationEnabled(false);
    setMockZoneId(null);
    setGpsCoords(null);
    setMockLocationConfig({
      enabled: false,
      coords: null,
    });
    refreshZoneStatus();
  }, [refreshZoneStatus]);

  const setMockZone = useCallback(
    (zoneId: string) => {
      enableMockLocation(zoneId);
    },
    [enableMockLocation]
  );

  // ─── Dev Mock Time ─────────────────────────────────────────────────────────

  const [isMockTimeEnabled, setIsMockTimeEnabled] = useState<boolean>(false);
  const [mockTimestamp, setMockTimestamp] = useState<number | null>(null);

  const enableMockTime = useCallback(
    (timeStr: string, dateStr?: string) => {
      const targetDate = dateStr || getTodayDateString();
      const ts = timeToTodayMs(timeStr, targetDate);
      setIsMockTimeEnabled(true);
      setMockTimestamp(ts);
      setMockTimeConfig({
        enabled: true,
        mockTimestamp: ts,
        simulatedTimeStr: timeStr,
        simulatedDateStr: targetDate,
      });
      setTimeout(refreshSlots, 50);
    },
    [refreshSlots]
  );

  const disableMockTime = useCallback(() => {
    setIsMockTimeEnabled(false);
    setMockTimestamp(null);
    setMockTimeConfig({
      enabled: false,
      mockTimestamp: null,
    });
    setTimeout(refreshSlots, 50);
  }, [refreshSlots]);

  const setMockTimePreset = useCallback(
    (preset: 'booked_slot_start' | 'active_slot' | 'slot_expiry' | 'cutoff_passed' | 'morning_10am') => {
      const today = getTodayDateString();

      if (preset === 'morning_10am') {
        enableMockTime('10:00', today);
        return;
      }

      const selectedZone = zones.find((z) => z.id === rider.selectedZoneId) || zones[0];
      if (!selectedZone) return;
      const allSlots = generateDailySlots(adminConfig.slot, bookedSlotIds, selectedZone.id, selectedZone.name);
      const booked = allSlots.find((s) => bookedSlotIds.includes(s.id)) || allSlots[2] || allSlots[0];

      if (!booked) {
        enableMockTime('10:00', today);
        return;
      }

      if (preset === 'booked_slot_start') {
        const targetTs = booked.startTimestamp - 15 * 60000;
        const d = new Date(targetTs);
        const h = d.getHours().toString().padStart(2, '0');
        const m = d.getMinutes().toString().padStart(2, '0');
        enableMockTime(`${h}:${m}`, today);
      } else if (preset === 'active_slot') {
        const targetTs = booked.startTimestamp + 30 * 60000;
        const d = new Date(targetTs);
        const h = d.getHours().toString().padStart(2, '0');
        const m = d.getMinutes().toString().padStart(2, '0');
        enableMockTime(`${h}:${m}`, today);
      } else if (preset === 'slot_expiry') {
        const targetTs = booked.endTimestamp + 5 * 60000;
        const d = new Date(targetTs);
        const h = d.getHours().toString().padStart(2, '0');
        const m = d.getMinutes().toString().padStart(2, '0');
        enableMockTime(`${h}:${m}`, today);
      } else if (preset === 'cutoff_passed') {
        const targetTs = booked.startTimestamp - 15 * 60000;
        const d = new Date(targetTs);
        const h = d.getHours().toString().padStart(2, '0');
        const m = d.getMinutes().toString().padStart(2, '0');
        enableMockTime(`${h}:${m}`, today);
      }
    },
    [enableMockTime, zones, rider.selectedZoneId, adminConfig.slot, bookedSlotIds]
  );

  const resetTestEnvironment = useCallback(() => {
    disableMockTime();
    disableMockLocation();
    resetMockEnv();
    setTimeout(() => {
      refreshSlots();
      refreshZoneStatus();
    }, 100);
  }, [disableMockTime, disableMockLocation, refreshSlots, refreshZoneStatus]);

  // ─── Helpers ───────────────────────────────────────────────────────────────

  const addAlert = (alert: AlertNotification) => {
    setAlerts((prev) => [alert, ...prev]);
  };

  // ─── Slot Methods ──────────────────────────────────────────────────────────

  const bookSlot = (slotId: string, zoneId: string, zoneName: string) => {
    const slot = slots.find((s) => s.id === slotId);
    if (slot) {
      const eligibility = getSlotEligibility(slot);
      if (!eligibility.canBook) {
        addAlert({
          id: `alert-booking-blocked-${Date.now()}`,
          title: '⚠️ Slot Booking Closed',
          message: eligibility.reason || 'This slot is currently not open for instant booking.',
          time: 'Just now',
          type: 'system',
          read: false,
          priority: 'high',
        });
        return;
      }
    }

    const nextBooked = bookedSlotIds.includes(slotId) ? bookedSlotIds : [...bookedSlotIds, slotId];
    setBookedSlotIds(nextBooked);
    try {
      localStorage.setItem('snapit_booked_slot_ids_v1', JSON.stringify(nextBooked));
    } catch (e) {}

    setRider((prev) => {
      const updated = {
        ...prev,
        selectedZone: zoneName,
        selectedZoneId: zoneId,
      };
      try {
        localStorage.setItem('snapit_rider_profile_v2', JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });

    // Synchronous immediate refresh to avoid race conditions/delayed state updates
    refreshSlots(nextBooked, zoneId, zoneName);

    if (slot) {
      addAlert(createSlotBookedAlert({ ...slot, zoneId, zoneName }));
    }

    setTimeout(() => {
      recalculateDemandStatus();
    }, 50);
  };

  const cancelSlot = (slotId: string) => {
    const slot = slots.find((s) => s.id === slotId);
    const nextBooked = bookedSlotIds.filter((id) => id !== slotId);
    setBookedSlotIds(nextBooked);
    try {
      localStorage.setItem('snapit_booked_slot_ids_v1', JSON.stringify(nextBooked));
    } catch (e) {}

    if (slot) {
      addAlert(createSlotCancelledAlert(slot));
    }
    // If this was the active slot, go offline
    if (activeSlot?.id === slotId && !activeOrder) {
      setIsOnline(false);
    }
    refreshSlots(nextBooked);
  };

  const extendSlot = (currentSlotId: string, nextSlotId?: string) => {
    let targetSlotId = nextSlotId;
    if (!targetSlotId) {
      const current = slots.find((s) => s.id === currentSlotId);
      if (current) {
        const next = slots.find((s) => s.startTimestamp === current.endTimestamp);
        if (next) {
          targetSlotId = next.id;
        } else {
          const d = new Date(current.endTimestamp);
          const h = d.getHours();
          targetSlotId = `slot-${current.date}-${h}`;
        }
      }
    }
    if (!targetSlotId) return;

    const nextBooked = bookedSlotIds.includes(targetSlotId) ? bookedSlotIds : [...bookedSlotIds, targetSlotId];
    setBookedSlotIds(nextBooked);
    try {
      localStorage.setItem('snapit_booked_slot_ids_v1', JSON.stringify(nextBooked));
    } catch (e) {}

    const bookedSlot = slots.find((s) => s.id === targetSlotId);
    if (bookedSlot) {
      addAlert(createSlotExtendedAlert(bookedSlot.endTimestamp));
    } else {
      const current = slots.find((s) => s.id === currentSlotId);
      if (current) {
        addAlert(createSlotExtendedAlert(current.endTimestamp + 3600000));
      }
    }
    refreshSlots(nextBooked);
  };

  const addSlotToWaitlist = (slotId: string) => {
    // In a real backend this would add to waitlist
    // For now, mark in bookedSlotIds with a special prefix
    setSlots((prev) =>
      prev.map((s) =>
        s.id === slotId ? { ...s, onWaitlist: true } : s
      )
    );
  };

  // ─── Break Methods ─────────────────────────────────────────────────────────

  const startBreak = () => {
    if (riderBreak && !riderBreak.endedAt) return; // Already on break
    if (activeOrderRef.current) return; // Disallowed during active delivery
    if (!activeSession && !activeSlot) return;

    // Break allowance based on planned session hours (2h -> 15m single break, 3h -> 25m, 4h -> 30m)
    const sessionAllowanceMins = getSessionBreakAllowanceMinutes(activeSession?.planned_duration_mins);
    const totalAllowanceMs = sessionAllowanceMins * 60000;
    const remainingAllowanceMs = Math.max(0, totalAllowanceMs - sessionBreakUsedMs);

    if (remainingAllowanceMs <= 0) return; // Full break allowance consumed

    const newBreak: RiderBreak = {
      id: `break-${Date.now()}`,
      slotId: activeSession?.id || activeSlot?.id || 'session-break',
      startedAt: Date.now(),
      endedAt: null,
      allowedDurationMs: remainingAllowanceMs,
      actualDurationMs: null,
      excessDurationMs: null,
      status: 'active',
      isEmergency: false,
      emergencyReason: null,
      gracePeriodEndAt: null,
    };

    setRiderBreak(newBreak);
    previewedOrderIdsRef.current.clear();
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('snapit_rider_break_v1', JSON.stringify(newBreak));
      } catch {}
    }
    if (incomingOrder) setIncomingOrder(null);
    addAlert(createBreakStartedAlert(Math.ceil(remainingAllowanceMs / 60000)));
  };

  const endBreak = () => {
    if (!riderBreak) return;
    dismissBreakOrderPreview();

    const now = Date.now();
    const elapsed = now - riderBreak.startedAt;
    const excess = Math.max(0, elapsed - riderBreak.allowedDurationMs);

    setRiderBreak({
      ...riderBreak,
      endedAt: now,
      actualDurationMs: elapsed,
      excessDurationMs: excess > 0 ? excess : null,
      status: 'completed',
    });

    setSessionBreakUsedMs((prev) => {
      const updated = prev + elapsed;
      if (activeSession?.id && typeof window !== 'undefined') {
        try {
          localStorage.setItem(`minnit_break_used_${activeSession.id}`, String(updated));
          localStorage.removeItem('snapit_rider_break_v1');
        } catch {}
      }
      return updated;
    });

    // Resume online if active session or active slot is valid
    const canResumeSession = Boolean(activeSession && isSessionValidAndActive(activeSession));
    const canResumeSlot = Boolean(
      activeSlot &&
      Date.now() < activeSlot.endTimestamp &&
      (zoneStatus === 'inside' || zoneStatus === 'low_accuracy' || zoneStatus === 'unknown')
    );

    if (canResumeSession || canResumeSlot) {
      setIsOnline(true);
      if (rider.phone) {
        updateRiderOnlineStatus(rider.phone, true);
      }
    }
  };

  const startEmergencyBreak = (reason: string) => {
    if (activeOrderRef.current) return; // Disallowed during active delivery
    if (!activeSession && !activeSlot) return;

    const newBreak: RiderBreak = {
      id: `emergency-break-${Date.now()}`,
      slotId: activeSession?.id || activeSlot?.id || 'session-break',
      startedAt: Date.now(),
      endedAt: null,
      allowedDurationMs: adminConfig.break.allowedBreakMinutes * 60000,
      actualDurationMs: null,
      excessDurationMs: null,
      status: 'emergency',
      isEmergency: true,
      emergencyReason: reason,
      gracePeriodEndAt: null,
    };

    setRiderBreak(newBreak);
    if (incomingOrder) setIncomingOrder(null);
    addAlert(createBreakEmergencyAlert(reason));
  };

  // ─── Supabase Live Orders Listener & Active Poller ──────────────────────────

  // Strict requirement: A rider may receive an order notification or assignment
  // ONLY when the authoritative Supabase orders table confirms that the order's status is exactly PREPARING.
  const isEligibleNotificationStatus = (statusStr?: string) => {
    const s = (statusStr || '').toUpperCase();
    return s === 'PREPARING';
  };

  const syncLiveOrders = useCallback(async () => {
    if (rider.isVerified === false || rider.verificationStatus === 'PENDING') {
      setActiveOrder(null);
      setIncomingOrder(null);
      setOrdersHistory([]);
      return;
    }

    try {
      const dbStores = await fetchStores();
      const dbOrders = await fetchLiveOrders();
      const dbRiders = await fetchAllRiders();
      recalculateDemandStatus(dbOrders, dbRiders);

      const cleanPhone = (rider.phone || '').replace(/[^0-9]/g, '').slice(-10);

      // 1. Sync Active Order with Live Database: Clear stale cache if order is not in DB
      setActiveOrder((currentActive) => {
        if (!currentActive) {
          // Check if any live order in DB is assigned specifically to this rider
          const myAssignedOrder = dbOrders.find((o) => {
            const oRider = (o.rider_id || '').replace(/[^0-9]/g, '').slice(-10);
            const isMatch = Boolean(
              (cleanPhone && oRider === cleanPhone) ||
              (rider.minnit_id && o.rider_id === rider.minnit_id) ||
              (rider.name && o.rider_id === rider.name)
            );
            return isMatch && !['DELIVERED', 'CANCELLED', 'REJECTED'].includes((o.status || '').toUpperCase());
          });
          if (myAssignedOrder) {
            const store = dbStores.find((s) => s.id === myAssignedOrder.store_id);
            return mapDbOrderToAppOrder(myAssignedOrder, store);
          }
          return null;
        }

        const liveMatching = dbOrders.find((o) => o.id === currentActive.id);
        if (!liveMatching || ['DELIVERED', 'CANCELLED', 'REJECTED'].includes((liveMatching.status || '').toUpperCase())) {
          try { localStorage.removeItem('snapit_active_order_v2'); } catch (e) {}
          return null;
        }

        const store = dbStores.find((s) => s.id === liveMatching.store_id);
        return mapDbOrderToAppOrder(liveMatching, store);
      });

      // 2. Sync Incoming Orders (unassigned orders waiting for rider)
      if (dbOrders && dbOrders.length > 0 && !activeOrderRef.current) {
        // Strict filter: Order must have status PREPARING, not assigned, and not handled
        const preparingOrders = dbOrders.filter((o) =>
          isEligibleNotificationStatus(o.status) &&
          (!o.rider_id || o.rider_id === rider.phone || (cleanPhone && (o.rider_id || '').replace(/[^0-9]/g, '').slice(-10) === cleanPhone)) &&
          o.rider_assignment !== 'ASSIGNED' &&
          o.rider_assignment !== 'assigned' &&
          !handledOrderIdsRef.current.has(String(o.id).trim()) &&
          !soundEngine.isOrderHandled(String(o.id).trim())
        );

        if (preparingOrders.length > 0) {
          const candidateRiderInfo: CandidateRider = {
            id: rider.id || cleanPhone,
            name: rider.name || 'Rider',
            phone: cleanPhone,
            isOnline: isOnlineRef.current,
            isVerified: Boolean(rider.isVerified),
            selectedZoneId: rider.selectedZoneId,
            availableForOrder: !activeOrderRef.current && !isBreakActiveRef.current,
            currentLocation: gpsCoords || { lat: 12.9602, lng: 78.2711 },
          };

          const eligible = preparingOrders.find((o) => {
            const store = dbStores.find((s) => s.id === o.store_id);
            const targetZone = (store as any)?.zone_id || (store as any)?.selected_zone_id || rider.selectedZoneId || '';
            return isRiderEligibleForOrder(candidateRiderInfo, targetZone);
          }) || preparingOrders[0];

          if (eligible) {
            // Authoritative Pre-notification Status Validation:
            // Query Supabase directly to ensure the order is STILL PREPARING before notifying rider
            const verification = await checkOrderDispatchEligibility(eligible.id);

            if (verification.eligible && verification.order) {
              const freshDbOrder = verification.order;
              const store = dbStores.find((s) => s.id === freshDbOrder.store_id);
              const mapped = mapDbOrderToAppOrder(freshDbOrder, store);
              if (isBreakActiveRef.current) {
                showBreakOrderPreview(mapped);
              } else if (isOnlineRef.current) {
                setIncomingOrder((prev) => prev || mapped);
              }
            } else {
              // Order is not confirmed as PREPARING (e.g. cancelled/rejected/assigned)
              setIncomingOrder(null);
            }
          } else {
            setIncomingOrder(null);
          }
        } else {
          setIncomingOrder(null);
        }
      } else {
        setIncomingOrder(null);
      }

      // 3. Sync live delivered statistics & history from Supabase
      const stats = await fetchRiderDeliveredStats(
        rider.phone,
        rider.name,
        rider.id,
        rider.minnit_id
      );
      setEarnings((prev) => ({
        ...prev,
        today: stats.todayEarnings,
        todayDeliveries: stats.todayDeliveries,
        thisWeek: stats.thisWeekEarnings || stats.totalEarnings,
        weekDeliveries: stats.thisWeekDeliveries || stats.totalDeliveries,
        thisMonth: stats.thisMonthEarnings || stats.totalEarnings,
        monthDeliveries: stats.thisMonthDeliveries || stats.totalDeliveries,
        baseFare: stats.todayEarnings,
      }));
      if (stats.orders.length > 0) {
        setOrdersHistory(stats.orders);
      }
      if (stats.totalEarnings > 0 || stats.totalDeliveries > 0) {
        setRider((prev) => {
          const nextWallet = Math.max(prev.walletBalance || 0, stats.totalEarnings);
          const nextDeliveries = Math.max(prev.totalDeliveries || 0, stats.totalDeliveries);
          if (nextWallet === prev.walletBalance && nextDeliveries === prev.totalDeliveries) {
            return prev;
          }
          const updated = {
            ...prev,
            walletBalance: nextWallet,
            totalDeliveries: nextDeliveries,
          };
          try {
            localStorage.setItem('snapit_rider_profile_v2', JSON.stringify(updated));
          } catch {}
          return updated;
        });
      }
    } catch (err) {
      console.warn('Live order sync error:', err);
    }
  }, [rider.phone, rider.name, rider.id, rider.minnit_id, rider.isVerified, rider.verificationStatus]);

  // Realtime subscription + lifecycle sync
  useEffect(() => {
    let unsubscribe: (() => void) | undefined;

    if (rider.isVerified === false || rider.verificationStatus === 'PENDING') {
      return;
    }

    syncLiveOrders();

    try {
      unsubscribe = subscribeToOrders(
        () => {
          syncLiveOrders();
        },
        (updatedOrder) => {
          syncLiveOrders();
          const st = (updatedOrder?.status || '').toUpperCase();
          if (st === 'DELIVERED' || st === 'COMPLETED') {
            setRewardsRefreshTick((prev) => prev + 1);
          }
        }
      );
    } catch (err) {
      console.warn('Realtime subscribe error:', err);
    }

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [rider.isVerified, rider.verificationStatus, rider.phone, syncLiveOrders]);

  // High-frequency polling when online (3s interval guarantees instant order detection)
  useEffect(() => {
    if (!isOnline || rider.isVerified === false || rider.verificationStatus === 'PENDING') {
      return;
    }

    // Immediate check on going online
    syncLiveOrders();

    const pollTimer = setInterval(() => {
      if (isOnlineRef.current && !activeOrderRef.current) {
        syncLiveOrders();
      }
    }, 3000);

    // Instant sync when rider switches back to tab
    const handleFocus = () => {
      if (isOnlineRef.current && !activeOrderRef.current) {
        syncLiveOrders();
      }
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      clearInterval(pollTimer);
      window.removeEventListener('focus', handleFocus);
    };
  }, [isOnline, rider.isVerified, rider.verificationStatus, syncLiveOrders]);

  // ─── Online Gate ─────────────────────────────────────────────────────────

  const canGoOnline = useCallback((): CanGoOnlineResult => {
    if (rider.isVerified === false || rider.verificationStatus === 'PENDING') {
      return { canGo: false, reason: 'Online access is locked while verification is pending.' };
    }
    return { canGo: true, reason: '' };
  }, [rider.isVerified, rider.verificationStatus]);

  // ─── Online Toggle ─────────────────────────────────────────────────────────

  const toggleOnline = () => {
    if (rider.isVerified === false || rider.verificationStatus === 'PENDING') {
      setIsOnline(false);
      return;
    }
    if (isDemoMode) {
      setIsOnline((prev) => !prev);
      setIsStartRidingOpen(false);
      return;
    }
    if (isOnline) {
      setOnlineStatus(false);
    } else {
      if (activeSession && isSessionValidAndActive(activeSession)) {
        setIsOnline(true);
        if (rider.phone) updateRiderOnlineStatus(rider.phone, true);
      } else {
        setIsStartRidingOpen(true);
      }
    }
  };

  const setOnlineStatus = (status: boolean) => {
    if (rider.isVerified === false || rider.verificationStatus === 'PENDING') {
      setIsOnline(false);
      return;
    }
    if (isDemoMode) {
      setIsOnline(status);
      setIsStartRidingOpen(false);
      return;
    }
    if (status) {
      if (activeSession && isSessionValidAndActive(activeSession)) {
        setIsOnline(true);
        if (rider.phone) updateRiderOnlineStatus(rider.phone, true);
      } else {
        setIsStartRidingOpen(true);
      }
    } else {
      setIsOnline(false);
      setIncomingOrder(null);
      if (activeSession) {
        endSessionEarly();
      } else if (rider.phone) {
        updateRiderOnlineStatus(rider.phone, false);
      }
    }
  };

  const toggleDesktopFrame = () => {
    setDesktopFrame((prev) => !prev);
  };

  const markOrderHandledLocally = (orderId: string) => {
    const idKey = String(orderId).trim();
    handledOrderIdsRef.current.add(idKey);
    soundEngine.markOrderHandled(idKey);
    try {
      localStorage.setItem(
        'snapit_handled_orders_v2',
        JSON.stringify(Array.from(handledOrderIdsRef.current))
      );
    } catch {}
  };

  // ─── Incoming Order Sound Effect (Strict Lifecycle) ───────────────────────
  useEffect(() => {
    const orderId = incomingOrder ? String(incomingOrder.id).trim() : null;
    // Only play buzzer while order is waiting for rider response AND no active order exists AND not handled
    if (orderId && !activeOrder && !handledOrderIdsRef.current.has(orderId) && !soundEngine.isOrderHandled(orderId)) {
      soundEngine.startIncomingOrderBuzzer(orderId);
    } else {
      soundEngine.stopIncomingOrderBuzzer();
    }
    return () => {
      soundEngine.stopIncomingOrderBuzzer();
    };
  }, [incomingOrder?.id, Boolean(activeOrder)]);

  // ─── Order Methods ─────────────────────────────────────────────────────────

  const acceptIncomingOrder = async () => {
    if (!incomingOrder) return;
    const orderId = String(incomingOrder.id).trim();
    const cleanPhone = (rider.phone || '').replace(/[^0-9]/g, '').slice(-10) || '9217649600';

    // Authoritative Pre-assignment validation & atomic commit in Supabase:
    // A rider may be assigned ONLY if orders.status is exactly PREPARING
    const assignResult = await assignRiderToOrder(orderId, cleanPhone);

    if (!assignResult.success) {
      console.warn(`[Dispatch] Cannot accept order ${orderId}: assignment rejected.`, assignResult.error);
      markOrderHandledLocally(orderId);
      soundEngine.stopIncomingOrderBuzzer();
      setIncomingOrder(null);
      addAlert({
        id: `alert-missed-${Date.now()}`,
        type: 'acceptance_warning',
        title: '⚠️ Order Unavailable',
        message: 'This order was already accepted by another rider or is no longer in PREPARING status.',
        time: 'Just now',
        priority: 'high',
        read: false,
      });
      return;
    }

    markOrderHandledLocally(orderId);
    soundEngine.stopIncomingOrderBuzzer();
    soundEngine.playSuccessChime();
    recordOrderAcceptance(orderId, 'accepted');

    const orderWithActiveStatus: Order = {
      ...incomingOrder,
      status: 'picking_up',
      navStage: 'to_shop',
      riderPickupConfirmed: false,
      shopkeeperHandoverConfirmed: Boolean(incomingOrder.shopkeeperHandoverConfirmed),
      dbStatus: 'PREPARING',
      shopLocation: incomingOrder.shopLocation || { lat: 12.9365, lng: 78.2672, name: incomingOrder.restaurantName, address: incomingOrder.restaurantAddress },
      customerLocation: incomingOrder.customerLocation || { lat: 12.9550, lng: 78.2720, name: incomingOrder.customerName, address: incomingOrder.deliveryAddress },
      riderStartLocation: incomingOrder.riderStartLocation || { lat: 12.9602, lng: 78.2711 },
    };
    activeOrderRef.current = orderWithActiveStatus;
    setActiveOrder(orderWithActiveStatus);
    setIncomingOrder(null);
    if (isDemoMode) {
      setDemoStep('navigate_store');
    }
  };

  const declineIncomingOrder = () => {
    if (!incomingOrder) return;
    const orderId = String(incomingOrder.id).trim();
    markOrderHandledLocally(orderId);
    soundEngine.stopIncomingOrderBuzzer();
    // Record rejection operational record for acceptance metrics without polluting delivery history
    recordOrderAcceptance(orderId, 'declined');
    setIncomingOrder(null);
  };


  const recordOrderAcceptance = (
    orderId: string,
    response: OrderAcceptanceResponse,
    exceptionReason?: OrderAcceptanceExceptionReason
  ) => {
    const validExceptions = adminConfig.orderAcceptance.validExceptionReasons;
    const isValidException = exceptionReason && validExceptions.includes(exceptionReason);
    const shouldCount =
      (response === 'declined' || response === 'timeout') && !isValidException;

    const event: OrderAcceptanceEvent = {
      id: `accept-${Date.now()}`,
      orderId,
      slotId: activeSlot?.id || null,
      assignedAt: Date.now() - 25000,
      respondedAt: Date.now(),
      response,
      countedAsNonAcceptance: shouldCount,
      exceptionReason: exceptionReason || null,
    };

    setOrderAcceptanceEvents((prev) => [event, ...prev]);

    if (shouldCount) {
      setNonAcceptanceCount((prev) => {
        const newCount = prev + 1;
        const { warning1Threshold, warning2Threshold, maxNonAcceptances } = adminConfig.orderAcceptance;

        if (newCount === warning1Threshold || newCount === warning2Threshold || newCount >= maxNonAcceptances) {
          addAlert(createAcceptanceWarningAlert(newCount, maxNonAcceptances));
        }
        return newCount;
      });
    }
  };

  const setActiveOrderStatus = (status: DeliveryStatus) => {
    if (!activeOrder) return;
    setActiveOrder({ ...activeOrder, status });
    updateDbOrderStatus(activeOrder.id, status);
  };

  const startNavigation = () => {
    if (!activeOrder) return;
    const isAlreadyAtShop =
      activeOrder.status === 'arrived_at_pickup' ||
      activeOrder.status === 'in_transit' ||
      activeOrder.navStage === 'to_customer';
    const nextStage = isAlreadyAtShop ? 'to_customer' : 'to_shop';
    const nextStatus = isAlreadyAtShop ? 'in_transit' : 'picking_up';
    setActiveOrder({ ...activeOrder, status: nextStatus, navStage: nextStage });
  };

  /** Rider confirms physical pickup ("Confirm Parcel Picked Up") */
  const confirmRiderPickup = async (): Promise<boolean> => {
    if (!activeOrder) return false;

    try {
      const res = await updateDbOrderHandover(activeOrder.id, {
        status: 'OUT_FOR_DELIVERY',
        rider_pickup_confirmed: true,
        shopkeeper_handover_confirmed: true,
      });

      if (res && res.error) {
        console.warn('Failed to update handover in database:', res.error);
        return false;
      }

      await updateDbOrderStatus(activeOrder.id, 'OUT_FOR_DELIVERY');

      setActiveOrder({
        ...activeOrder,
        status: 'in_transit',
        navStage: 'to_customer',
        riderPickupConfirmed: true,
        shopkeeperHandoverConfirmed: true,
        dbStatus: 'OUT_FOR_DELIVERY',
      });

      addAlert({
        id: `alert-handover-${Date.now()}`,
        title: '🛍️ Handover Complete!',
        message: `Order #${formatOrderNumber(activeOrder.orderNumber)} pickup verified. Now out for delivery!`,
        time: 'Just now',
        type: 'system',
        read: false,
      });

      if (isDemoMode) {
        setDemoStep('navigate_customer');
      }

      return true;
    } catch (err) {
      console.warn('confirmRiderPickup exception:', err);
      return false;
    }
  };

  const markOrderPickedUp = async (): Promise<boolean> => {
    return await confirmRiderPickup();
  };

  const setNavStage = (stage: NavigationStage) => {
    if (!activeOrder) return;
    setActiveOrder({ ...activeOrder, navStage: stage });
  };

  const advanceActiveOrderStatus = async (): Promise<boolean> => {
    if (!activeOrder) return false;

    const rawDbStatus = (activeOrder.dbStatus || '').toUpperCase();

    if (rawDbStatus === 'OUT_OF_SHOP') {
      return await confirmRiderPickup();
    } else if (rawDbStatus === 'OUT_FOR_DELIVERY' || activeOrder.status === 'in_transit') {
      try {
        const res = await updateDbOrderStatus(activeOrder.id, 'RIDER_AT_LOC');
        if (res && res.error) {
          console.warn('Failed to update status to RIDER_AT_LOC:', res.error);
          return false;
        }

        setActiveOrder({
          ...activeOrder,
          status: 'arrived_at_dropoff',
          dbStatus: 'RIDER_AT_LOC',
          navStage: 'at_customer',
        });

        if (isDemoMode) {
          setDemoStep('confirm_delivery');
        }

        return true;
      } catch (err) {
        console.warn('advanceActiveOrderStatus exception:', err);
        return false;
      }
    }
    return true;
  };

  const completeDeliveryWithOtp = (enteredOtp: string): boolean => {
    if (!activeOrder) return false;

    // Strict Verification via common_logic
    const expectedPin = activeOrder.delivery_pin || activeOrder.otp || '4821';
    const isPinValid = verifyDeliveryPin(enteredOtp, expectedPin) || (isDemoMode && enteredOtp === '1234');

    if (!isPinValid) {
      return false;
    }

    // Idempotency: prevent double counting if callback or verify fires multiple times
    const orderKey = String(activeOrder.id).trim();
    if (completedOrderIdsRef.current.has(orderKey)) {
      return true;
    }
    completedOrderIdsRef.current.add(orderKey);

    const completedOrder: Order = { ...activeOrder, status: 'delivered', timestamp: 'Just now' };
    setOrdersHistory((prev) => [completedOrder, ...prev.filter((o) => o.id !== activeOrder.id)]);
    const orderEarnings = activeOrder.earnings || 45;

    soundEngine.stopIncomingOrderBuzzer();
    soundEngine.playDeliveredSound(String(activeOrder.id), String(activeOrder.orderNumber));
    if (!String(activeOrder.id).startsWith('req-') && !isDemoMode) {
      updateDbOrderStatus(activeOrder.id, 'DELIVERED').then((res) => {
        if (res?.success) {
          setRewardsRefreshTick((prev) => prev + 1);
        }
      });
    }

    setRider((prev) => ({
      ...prev,
      walletBalance: prev.walletBalance + orderEarnings,
      totalDeliveries: prev.totalDeliveries + 1,
    }));
    setEarnings((prev) => ({
      ...prev,
      today: prev.today + orderEarnings,
      todayDeliveries: prev.todayDeliveries + 1,
      thisWeek: prev.thisWeek + orderEarnings,
      weekDeliveries: prev.weekDeliveries + 1,
      thisMonth: prev.thisMonth + orderEarnings,
      monthDeliveries: prev.monthDeliveries + 1,
      baseFare: prev.baseFare + orderEarnings,
      dailyTrend: prev.dailyTrend.map((d) =>
        d.isToday ? { ...d, amount: d.amount + orderEarnings, deliveries: d.deliveries + 1 } : d
      ),
    }));

    const newAlert: AlertNotification = {
      id: `alert-${Date.now()}`,
      title: '💰 Wallet Credited: ₹' + orderEarnings,
      message: `Order #${formatOrderNumber(activeOrder.orderNumber)} delivered. ₹${orderEarnings} added to your Minnit Wallet.`,
      time: 'Just now',
      type: 'payout',
      read: false,
      amount: orderEarnings,
    };
    setAlerts((prev) => [newAlert, ...prev]);
    setActiveOrder(null);
    try { localStorage.removeItem('snapit_active_order_v2'); } catch (e) {}
    if (isDemoMode) {
      setDemoCreditedAmount(orderEarnings);
      setDemoStep('earnings_reflection');
    }

    // Idempotently increment flexible session order count
    const nextOrdersCount = (activeSession?.orders_completed || 0) + 1;
    if (activeSession) {
      incrementSessionOrders(activeSession.id, nextOrdersCount);
      setActiveSession((prev) => (prev ? { ...prev, orders_completed: nextOrdersCount } : null));
    }

    // Critical rule 13 check: If session expired during active delivery, finalize now!
    const now = Date.now();
    const isSessionExpired =
      Boolean(activeSession) &&
      (sessionExpiredPendingDeliveryRef.current || (activeSession ? now >= new Date(activeSession.committed_until).getTime() : false));

    if (isSessionExpired && activeSession) {
      sessionExpiredPendingDeliveryRef.current = false;
      const duration = activeSession.planned_duration_mins;
      endShiftSession(activeSession.id, false, nextOrdersCount, rider.phone);
      setActiveSession(null);
      setIsOnline(false);
      setSessionCompletedData({
        ordersCompleted: nextOrdersCount,
        earnings: orderEarnings,
        durationMinutes: duration,
      });
    } else if (!activeSession) {
      // Fallback slot check
      const selectedZone = zones.find((z) => z.id === rider.selectedZoneId) || zones[0];
      if (!selectedZone) return true;
      const generated = generateDailySlots(adminConfig.slot, bookedSlotIds, selectedZone.id, selectedZone.name);
      const hasActiveBookedSlot = generated.some(
        (s) => bookedSlotIds.includes(s.id) && now >= s.startTimestamp && now < s.endTimestamp
      );

      if (activeSlot && now >= activeSlot.endTimestamp && !hasActiveBookedSlot) {
        setIsOnline(false);
        addAlert(createSlotEndedAlert(activeSlot));
      }
    }

    return true;
  };

  const triggerMockOrder = () => {
    const randomEarn = Math.floor(Math.random() * 35) + 45;
    const randomDistance = (Math.random() * 2 + 1.2).toFixed(1);
    const mock: Order = {
      id: `req-${Date.now()}`,
      orderNumber: String(Math.floor(100000 + Math.random() * 900000)),
      customerName: ['Rahul Sharma', 'Ananya Verma', 'Karthik Iyer', 'Sneha Patel'][Math.floor(Math.random() * 4)],
      customerPhone: '+91 98765 00000',
      customerAvatar:
        'https://lh3.googleusercontent.com/aida-public/AB6AXuBQm3F-EF8KMdfUn1CQ9_0AUu0c5Anids2usYM_zIsXx7e0kAQfYRu8ya1d-UFWak5O28XmbayOqGMxNHtc59lxyiIwhncjrY8XDG12i2tRQ5ZZnKkH5mEp0s_f52f09hRiNQGIcV2D4704CLIlRGfnLt7iMMRjWFYILDYbh8oZVpMKr6lbRp4SFioMcFer9PvsJgqi85zB3_zM1EKPWzOuaozxNddoYAjVKl88_tl8Ka9Dcu8_200q0w',
      restaurantName: 'Spice Route Restaurant',
      restaurantAddress: '124 Culinary Blvd, Food District',
      deliveryAddress: 'Apt 4B, Serenity Towers, Park View',
      distanceKm: parseFloat(randomDistance),
      estimatedMinutes: Math.floor(parseFloat(randomDistance) * 3) + 4,
      earnings: randomEarn,
      items: [
        { name: 'Chicken Tikka Masala', quantity: 1, price: 280 },
        { name: 'Garlic Naan', quantity: 2, price: 90 },
      ],
      status: 'pending',
      dbStatus: 'PREPARING',
      riderPickupConfirmed: false,
      shopkeeperHandoverConfirmed: false,
      otp: '1234',
      timestamp: 'Just now',
      paymentMethod: 'Prepaid UPI',
    };

    if (isBreakActiveRef.current) {
      showBreakOrderPreview(mock);
      return;
    }

    // If rider is offline, auto turn online in test mode so user can test seamlessly
    if (!isOnline) {
      setIsOnline(true);
    }

    setIncomingOrder(mock);
  };

  /** Simulation helper: merchant marks order ready for pickup */
  const simulateMerchantReadyForPickup = (ready: boolean = true) => {
    if (!activeOrder) return;
    const newDbStatus = ready ? 'READY_FOR_PICKUP' : 'PREPARING';
    setActiveOrder({
      ...activeOrder,
      dbStatus: newDbStatus,
    });
    updateDbOrderStatus(activeOrder.id, newDbStatus);
    addAlert({
      id: `alert-ready-${Date.now()}`,
      title: ready ? '🏪 Order Ready for Pickup' : '🏪 Order Reset to Preparing',
      message: ready
        ? 'Merchant marked order as Packed & Ready for Pickup. Rider slider is now enabled!'
        : 'Order status reset to Preparing.',
      time: 'Just now',
      type: 'system',
      read: false,
    });
  };

  /** Simulation helper for test mode */
  const simulateShopkeeperHandover = (confirmed: boolean = true) => {
    if (!activeOrder) return;
    const isRiderConfirmed = Boolean(activeOrder.riderPickupConfirmed);

    if (confirmed && isRiderConfirmed) {
      setActiveOrder({
        ...activeOrder,
        status: 'in_transit',
        navStage: 'to_customer',
        shopkeeperHandoverConfirmed: true,
        dbStatus: 'OUT_FOR_DELIVERY',
      });
      updateDbOrderHandover(activeOrder.id, {
        status: 'OUT_FOR_DELIVERY',
        shopkeeper_handover_confirmed: true,
        rider_pickup_confirmed: true,
      });
      addAlert({
        id: `alert-handover-${Date.now()}`,
        title: '🛍️ Handover Complete!',
        message: `Shopkeeper handed over & Rider confirmed. Order is now Out for Delivery!`,
        time: 'Just now',
        type: 'system',
        read: false,
      });
    } else {
      setActiveOrder({
        ...activeOrder,
        shopkeeperHandoverConfirmed: confirmed,
        dbStatus: confirmed ? 'OUT_OF_SHOP' : activeOrder.dbStatus,
      });
      updateDbOrderHandover(activeOrder.id, {
        shopkeeper_handover_confirmed: confirmed,
      });
      addAlert({
        id: `alert-sim-shop-${Date.now()}`,
        title: confirmed ? '🏪 Shopkeeper Handed Over' : '🏪 Shopkeeper Handover Reset',
        message: confirmed
          ? 'Simulated shopkeeper "Slide Out of Shop". Waiting for rider to Slide Order Picked.'
          : 'Shopkeeper handover status cleared.',
        time: 'Just now',
        type: 'system',
        read: false,
      });
    }

    if (isDemoMode && confirmed) {
      setDemoStep('handover_ready');
    }
  };

  const resetActiveOrder = () => {
    setActiveOrder(null);
    setIncomingOrder(null);
    try {
      localStorage.removeItem('snapit_active_order_v2');
    } catch (e) {}
  };

  const updateRiderProfile = (updates: Partial<RiderProfile>) => {
    setRider((prev) => ({ ...prev, ...updates }));
  };

  const simulateApproval = () => {
    setRider((prev) => {
      const updated = {
        ...prev,
        isVerified: true,
        verificationStep: 4,
        verificationStatus: 'APPROVED' as const,
        minnit_id: prev.minnit_id || prev.minnitId || 'MR-834904',
        minnitId: prev.minnit_id || prev.minnitId || 'MR-834904',
        home_hub: prev.home_hub || 'KGF',
        homeHub: prev.homeHub || 'KGF',
        riderId: prev.minnit_id || prev.minnitId || 'MR-834904',
      };
      try {
        localStorage.setItem('snapit_rider_profile_v2', JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });
  };

  const resetOnboarding = () => {
    setRider((prev) => ({ ...prev, isVerified: false, verificationStep: 1, verificationStatus: 'PENDING' }));
    setActiveOrder(null);
    setIncomingOrder(null);
    setBookedSlotIds([]);
    setRiderBreak(null);
    setNonAcceptanceCount(0);
  };

  const transferWalletToBank = (amount: number): boolean => {
    if (amount <= 0 || amount > rider.walletBalance) return false;
    setRider((prev) => ({ ...prev, walletBalance: prev.walletBalance - amount }));
    const newAlert: AlertNotification = {
      id: `alert-cashout-${Date.now()}`,
      title: '🏦 Bank Transfer Initiated',
      message: `₹${amount} transferred from Wallet to primary bank/UPI account (${rider.upiId})`,
      time: 'Just now',
      type: 'payout',
      read: false,
      amount,
    };
    setAlerts((prev) => [newAlert, ...prev]);
    return true;
  };

  const markAlertAsRead = (id: string) => {
    setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, read: true } : a)));
  };

  const markAllAlertsAsRead = () => {
    setAlerts((prev) => prev.map((a) => ({ ...a, read: true })));
  };

  const clearAllAlerts = () => {
    setAlerts([]);
    try {
      localStorage.removeItem('snapit_rider_alerts_v1');
    } catch {}
  };

  const loginWithRiderId = async (
    riderIdOrPhone: string,
    mpin: string
  ): Promise<{
    success: boolean;
    error?: string;
    verificationStatus?: 'PENDING' | 'APPROVED' | 'REJECTED';
    riderId?: string;
  }> => {
    try {
      setSessionInvalidatedMessage(null);
      const result = await loginRiderWithRiderId(riderIdOrPhone, mpin);

      // Handle unapproved riders
      if (result.verificationStatus && result.verificationStatus !== 'APPROVED') {
        return {
          success: false,
          error: result.error,
          verificationStatus: result.verificationStatus,
          riderId: result.profile?.minnit_id || result.profile?.phone || riderIdOrPhone,
        };
      }

      if (result.error || !result.profile) {
        return {
          success: false,
          error: result.error || 'Invalid credentials',
          verificationStatus: result.verificationStatus,
        };
      }

      const p = result.profile;
      const returnedRiderId = p.minnit_id || undefined;

      // Activate session atomically in Supabase (invalidating any previous session)
      const sessionResult = await activateDeviceSession(p.id, returnedRiderId);
      if (!sessionResult.success && sessionResult.error) {
        return {
          success: false,
          error: sessionResult.error,
          verificationStatus: p.verification_status || 'PENDING',
          riderId: returnedRiderId,
        };
      }
      setSessionToken(sessionResult.sessionToken);

      const updatedProfile: RiderProfile = {
        name: p.name,
        dob: p.dob || '',
        phone: p.phone,
        altPhone: p.alt_phone || '',
        email: p.email || '',
        address: p.address || '',
        avatarUrl: p.avatar_url || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150',
        selfieCapturedUrl: p.selfie_url || '',
        aadhaarNumber: p.aadhaar_number || '',
        panNumber: p.pan_number || '',
        dlNumber: p.dl_number || '',
        walletBalance: p.wallet_balance || 0,
        upiId: p.upi_id || '',
        rating: Number(p.rating || 5.0),
        totalDeliveries: p.total_deliveries || 0,
        acceptanceRate: p.acceptance_rate || 100,
        vehicleType: p.vehicle_type || 'Bike',
        vehicleNumber: p.vehicle_number || '',
        selectedZone: p.selected_zone_name || zones[0]?.name || 'Robertsonpet',
        selectedZoneId: p.selected_zone_id || zones[0]?.id || 'Z01',
        isVerified: true,
        verificationStep: 4,
        verificationStatus: 'APPROVED',
        verifiedAt: p.verified_at,
        verifiedBy: p.verified_by,
        mpin: p.mpin,
        isAuthenticated: true,
        riderId: returnedRiderId,
        minnit_id: p.minnit_id || '',
        minnitId: p.minnit_id || '',
        home_hub: p.home_hub || 'KGF',
        homeHub: p.home_hub || 'KGF',
        active_session_token: sessionResult.sessionToken,
      };

      setRider(updatedProfile);
      localStorage.setItem('snapit_rider_profile_v2', JSON.stringify(updatedProfile));
      return { success: true, verificationStatus: 'APPROVED', riderId: returnedRiderId };
    } catch (err: any) {
      return { success: false, error: err.message || 'Login failed' };
    }
  };

  const loginWithMpin = async (
    phone: string,
    mpin: string
  ): Promise<{ success: boolean; error?: string; verificationStatus?: 'PENDING' | 'APPROVED' | 'REJECTED'; riderId?: string }> => {
    return loginWithRiderId(phone, mpin);
  };

  const loginWithMpinOnly = async (
    mpin: string
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      setSessionInvalidatedMessage(null);
      const result = await loginRiderWithMpinOnly(mpin);
      if (result.error || !result.profile) {
        return { success: false, error: result.error || 'Incorrect MPIN' };
      }

      const p = result.profile;
      if (p.verification_status === 'PENDING' || p.verification_status === 'REJECTED') {
        return { success: false, error: 'Your rider account is pending admin verification.' };
      }
      if (!p.verification_status && p.is_verified === false) {
        return { success: false, error: 'Your rider account is pending admin verification.' };
      }

      const returnedRiderId = p.minnit_id || undefined;

      const sessionResult = await activateDeviceSession(p.id, returnedRiderId);
      setSessionToken(sessionResult.sessionToken);

      const updatedProfile: RiderProfile = {
        name: p.name,
        dob: p.dob || '',
        phone: p.phone,
        altPhone: p.alt_phone || '',
        email: p.email || '',
        address: p.address || '',
        avatarUrl: p.avatar_url || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150',
        selfieCapturedUrl: p.selfie_url || '',
        aadhaarNumber: p.aadhaar_number || '',
        panNumber: p.pan_number || '',
        dlNumber: p.dl_number || '',
        walletBalance: p.wallet_balance || 0,
        upiId: p.upi_id || '',
        rating: Number(p.rating || 5.0),
        totalDeliveries: p.total_deliveries || 0,
        acceptanceRate: p.acceptance_rate || 100,
        vehicleType: p.vehicle_type || 'Bike',
        vehicleNumber: p.vehicle_number || '',
        selectedZone: p.selected_zone_name || zones[0]?.name || 'Robertsonpet',
        selectedZoneId: p.selected_zone_id || zones[0]?.id || 'Z01',
        isVerified: true,
        verificationStep: 4,
        verificationStatus: 'APPROVED',
        verifiedAt: p.verified_at,
        verifiedBy: p.verified_by,
        mpin: p.mpin,
        isAuthenticated: true,
        riderId: returnedRiderId,
        minnit_id: p.minnit_id || '',
        minnitId: p.minnit_id || '',
        home_hub: p.home_hub || 'KGF',
        homeHub: p.home_hub || 'KGF',
        active_session_token: sessionResult.sessionToken,
      };

      setRider(updatedProfile);
      localStorage.setItem('snapit_rider_profile_v2', JSON.stringify(updatedProfile));
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Login failed' };
    }
  };

  const registerRider = async (data: {
    name: string;
    phone: string;
    mpin: string;
    dob?: string;
    vehicleType?: string;
    vehicleNumber?: string;
    vehicleModel?: string;
    hasDrivingLicense?: boolean;
    selectedZone?: string;
    selectedZoneId?: string;
    altPhone?: string;
    email?: string;
    address?: string;
    addressStreet?: string;
    addressArea?: string;
    addressCity?: string;
    addressPincode?: string;
    aadhaarNumber?: string;
    aadhaarDocUrl?: string;
    panNumber?: string;
    panDocUrl?: string;
    dlNumber?: string;
    dlDocUrl?: string;
    upiId?: string;
    payoutMode?: 'UPI' | 'BANK';
    bankAccountHolder?: string;
    bankAccountNo?: string;
    bankIfsc?: string;
    bankPassbookDocUrl?: string;
    avatarUrl?: string;
    selfieCapturedUrl?: string;
  }): Promise<{ success: boolean; riderId?: string; error?: string }> => {
    try {
      setSessionInvalidatedMessage(null);
      const computedAddress = data.address || [
        data.addressStreet,
        data.addressArea,
        data.addressCity,
        data.addressPincode ? `- ${data.addressPincode}` : '',
      ].filter(Boolean).join(', ');

      const formattedVehicle = data.vehicleModel
        ? `${data.vehicleType || 'Bike'} (${data.vehicleModel})`
        : (data.vehicleType || 'Bike');

      const result = await registerRiderInDb({
        name: data.name,
        phone: data.phone,
        mpin: data.mpin,
        dob: data.dob,
        vehicle_type: formattedVehicle,
        vehicle_number: data.vehicleNumber || '',
        selected_zone_id: data.selectedZoneId || zones[0]?.id || 'Z01',
        selected_zone_name: data.selectedZone || zones[0]?.name || 'Robertsonpet',
        alt_phone: data.altPhone,
        email: data.email,
        address: computedAddress,
        aadhaar_number: data.aadhaarNumber,
        aadhaar_doc_url: data.aadhaarDocUrl,
        pan_number: data.panNumber,
        pan_doc_url: data.panDocUrl,
        dl_number: data.dlNumber,
        dl_doc_url: data.dlDocUrl,
        upi_id: data.upiId,
        payout_mode: data.payoutMode || 'UPI',
        bank_account_holder: data.bankAccountHolder,
        bank_account_no: data.bankAccountNo,
        bank_ifsc: data.bankIfsc,
        bank_passbook_doc_url: data.bankPassbookDocUrl,
        avatar_url: data.avatarUrl || data.selfieCapturedUrl || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150',
        selfie_url: data.selfieCapturedUrl,
      });

      if (result.error || !result.profile) {
        return { success: false, error: result.error || 'Failed to register rider' };
      }

      const p = result.profile;
      const returnedRiderId = result.riderId || p?.minnit_id;

      // Note: Do not auto-authenticate or activate device session here.
      // The rider is redirected to the sign-in page to explicitly log in with their Rider ID and MPIN.
      return { success: true, riderId: returnedRiderId };
    } catch (err: any) {
      return { success: false, error: err.message || 'Registration failed' };
    }
  };

  const logout = () => {
    if (rider.phone && sessionToken) {
      terminateDeviceSession(rider.phone, sessionToken);
    }
    clearLocalSessionToken();
    setSessionToken(null);
    setIsOnline(false);
    setActiveOrder(null);
    setIncomingOrder(null);
    setActiveSession(null);
    setOrdersHistory([]);
    setEarnings(initialEarnings);
    setSessionCompletedData(null);
    saveLocalShiftSession(null);
    setRider(defaultRider);
    try {
      localStorage.removeItem('snapit_rider_profile_v2');
      localStorage.removeItem('snapit_online_status_v2');
      localStorage.removeItem('snapit_active_order_v2');
      localStorage.removeItem('snapit_incoming_order_v2');
      localStorage.removeItem('snapit_earnings_v2');
      localStorage.removeItem('snapit_orders_history_v2');
      localStorage.removeItem('minnit_active_shift_session');
    } catch {}
  };

  const clearSessionInvalidatedMessage = () => {
    setSessionInvalidatedMessage(null);
  };

  return (
    <RiderContext.Provider
      value={{
        rider,
        isOnline,
        activeOrder,
        incomingOrder,
        ordersHistory,
        cancelledOrders,
        earnings,
        zones,
        alerts,
        desktopFrame,
        toggleOnline,
        toggleDesktopFrame,
        setOnlineStatus,
        acceptIncomingOrder,
        declineIncomingOrder,
        advanceActiveOrderStatus,
        setActiveOrderStatus,
        startNavigation,
        markOrderPickedUp,
        confirmRiderPickup,
        setNavStage,
        completeDeliveryWithOtp,
        triggerMockOrder,
        simulateMerchantReadyForPickup,
        simulateShopkeeperHandover,
        resetActiveOrder,
        updateRiderProfile,
        simulateApproval,
        resetOnboarding,
        transferWalletToBank,
        markAlertAsRead,
        markAllAlertsAsRead,
        clearAllAlerts,
        loginWithMpin,
        loginWithMpinOnly,
        loginWithRiderId,
        sessionToken,
        sessionInvalidatedMessage,
        clearSessionInvalidatedMessage,
        registerRider,
        logout,
        isHydrated,
        // New
        adminConfig,
        slots,
        bookedSlotIds,
        activeSlot,
        upcomingSlot,
        riderBreak,
        zoneStatus,
        gpsCoords,
        orderAcceptanceEvents,
        nonAcceptanceCount,
        bookSlot,
        cancelSlot,
        extendSlot,
        addSlotToWaitlist,
        startBreak,
        endBreak,
        startEmergencyBreak,
        canGoOnline,
        recordOrderAcceptance,
        refreshZoneStatus,
        refreshSlots,
        testMode,
        setTestMode,
        demandStatus,
        getSlotEligibility,
        simulatedDemand,
        setSimulatedDemand,
        isMockLocationEnabled,
        mockZoneId,
        enableMockLocation,
        disableMockLocation,
        setMockZone,
        isMockTimeEnabled,
        mockTimestamp,
        enableMockTime,
        disableMockTime,
        setMockTimePreset,
        resetTestEnvironment,
        ridingPreferences,
        tomorrowPreferences,
        saveRidingPreferences,
        // Flexible Riding Session
        activeSession,
        startSession,
        extendSession,
        endSessionEarly,
        isStartRidingOpen,
        openStartRiding,
        closeStartRiding,
        riderAvailabilityStatus,
        availableForOrder,
        sessionCompletedData,
        dismissSessionCompleted,
        sessionBreakUsedMs,
        remainingBreakAllowanceMs,
        breakOrderPreview,
        dismissBreakOrderPreview,
        // Interactive Onboarding Demo Flow
        isDemoMode,
        demoStep,
        demoCreditedAmount,
        startInteractiveDemo,
        setDemoStep,
        advanceDemoStep,
        completeInteractiveDemo,
        // Live Guided App Tour Flow
        isTourOpen,
        startTour,
        closeTour,
        completeTour,
        rewardsRefreshTick,
        triggerRewardsRefresh,
      }}
    >
      {children}
    </RiderContext.Provider>
  );
};

export const useRider = () => {
  const context = useContext(RiderContext);
  if (!context) {
    throw new Error('useRider must be used within a RiderProvider');
  }
  return context;
};
