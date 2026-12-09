'use client';

import React, { useState, useEffect } from 'react';
import { useRider } from '@/context/RiderContext';
import { AppShell } from '@/components/layout/AppShell';
import { SelfieCamera } from '@/components/onboarding/SelfieCamera';
import { DocumentUploadCard } from '@/components/onboarding/DocumentUploadCard';
import { ZoneSelectCard } from '@/components/onboarding/ZoneSelectCard';
import {
  ArrowLeft,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  Hourglass,
  Check,
  AlertCircle,
  FileCheck,
  Lock,
  Phone,
  Eye,
  EyeOff,
  HelpCircle,
  X,
  Copy,
  UserCheck,
  Sparkles,
  RefreshCw,
  XCircle,
  Clock,
  Radio,
  Zap,
  Bike,
  Info,
  CreditCard,
  ExternalLink,
  MapPin,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import {
  validateIndianMobile,
  isValidIndianMobile,
  extract10DigitPhone,
  handlePhoneKeyDown,
  validateAlternativePhone,
} from '@/utils/phoneValidation';
import { validateEmail } from '@/utils/emailValidation';

export default function OnboardingPage() {
  const {
    rider,
    zones,
    updateRiderProfile,
    simulateApproval,
    registerRider,
    loginWithRiderId,
    sessionInvalidatedMessage,
    clearSessionInvalidatedMessage,
    setOnlineStatus,
    startTour,
  } = useRider();
  const [step, setStep] = useState<
    'splash' | 'signin' | 'personal' | 'selfie' | 'vehicle' | 'payout' | 'kyc' | 'zone' | 'reg_waiting' | 'approved' | 'rejected' | 'reg_success' | 'status'
  >('splash');
  
  // Login form state
  const [loginRiderId, setLoginRiderId] = useState('');
  const [loginMpin, setLoginMpin] = useState('');
  const [showLoginMpin, setShowLoginMpin] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [showForgotModal, setShowForgotModal] = useState(false);

  // Registration success & verification state
  const [registeredRiderId, setRegisteredRiderId] = useState('');
  const [registeredPhone, setRegisteredPhone] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);
  const [statusCheckNotice, setStatusCheckNotice] = useState('');
  const [isSubmittingReg, setIsSubmittingReg] = useState(false);
  const [regError, setRegError] = useState('');
  const [copiedId, setCopiedId] = useState(false);

  // Step 1: Personal Details
  const [fullName, setFullName] = useState(rider.name || '');
  const [dob, setDob] = useState(rider.dob || '');
  const [dobError, setDobError] = useState('');
  const [phone, setPhone] = useState(extract10DigitPhone(rider.phone));
  const [confirmPhone, setConfirmPhone] = useState(extract10DigitPhone(rider.phone));
  const [phoneError, setPhoneError] = useState('');
  const [confirmPhoneError, setConfirmPhoneError] = useState('');
  const [email, setEmail] = useState(rider.email || '');
  const [emailError, setEmailError] = useState('');
  const [altPhone, setAltPhone] = useState(extract10DigitPhone(rider.altPhone));
  const [altPhoneError, setAltPhoneError] = useState('');
  const [personalError, setPersonalError] = useState('');

  // Residential Address breakdown
  const [addressStreet, setAddressStreet] = useState(rider.addressStreet || '');
  const [addressArea, setAddressArea] = useState(rider.addressArea || '');
  const [addressCity, setAddressCity] = useState(rider.addressCity || 'KGF');
  const [addressPincode, setAddressPincode] = useState(rider.addressPincode || '');

  // MPIN Setup
  const [createMpin, setCreateMpin] = useState('');
  const [confirmMpin, setConfirmMpin] = useState('');
  const [showRegMpin, setShowRegMpin] = useState(false);

  // Aadhaar Details (Collected in Step 1)
  const [aadhaarNumber, setAadhaarNumber] = useState(rider.aadhaarNumber || '');
  const [aadhaarDocUrl, setAadhaarDocUrl] = useState(rider.aadhaarDoc || '');

  // Step 2: Live Selfie
  const [capturedSelfie, setCapturedSelfie] = useState<string>(rider.selfieCapturedUrl || '');

  // Step 3: Vehicle Details
  const [hasDrivingLicense, setHasDrivingLicense] = useState<boolean>(rider.hasDrivingLicense ?? true);
  const [vehicleType, setVehicleType] = useState<string>(() => {
    if (rider.vehicleType?.toLowerCase().includes('electric')) return 'Electric Scooter';
    return 'Motorcycle';
  });
  const [vehicleModel, setVehicleModel] = useState(rider.vehicleModel || '');
  const [vehicleNumber, setVehicleNumber] = useState(rider.vehicleNumber || '');
  const [dlNumber, setDlNumber] = useState(rider.dlNumber || '');
  const [dlDocUrl, setDlDocUrl] = useState(rider.dlDoc || '');
  const [vehicleError, setVehicleError] = useState('');

  // Step 4: Payout Settlement & Tax Details
  const [panNumber, setPanNumber] = useState(rider.panNumber || '');
  const [payoutMode, setPayoutMode] = useState<'UPI' | 'BANK'>(rider.payoutMode || 'UPI');
  const [upiId, setUpiId] = useState(rider.upiId || '');
  const [bankAccountHolder, setBankAccountHolder] = useState(rider.bankAccountHolder || '');
  const [bankAccountNo, setBankAccountNo] = useState(rider.bankAccountNo || '');
  const [bankIfsc, setBankIfsc] = useState(rider.bankIfsc || '');
  const [bankPassbookDocUrl, setBankPassbookDocUrl] = useState(rider.bankPassbookDoc || '');
  const [payoutError, setPayoutError] = useState('');

  // Step 5: Preferred Operating Zone
  const [selectedZoneId, setSelectedZoneId] = useState<string>('');

  useEffect(() => {
    if (zones && zones.length > 0) {
      if (!selectedZoneId || !zones.some((z) => z.id === selectedZoneId)) {
        setSelectedZoneId(zones[0].id);
      }
    }
  }, [zones, selectedZoneId]);

  const router = useRouter();
 
  // Check if rider requested specific step via URL
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const urlParams = new URLSearchParams(window.location.search);
    const requestedStep = urlParams.get('step');

    if (requestedStep === 'status') {
      setStep('reg_waiting');
      if (rider.phone) setRegisteredPhone(rider.phone);
      if (rider.minnit_id || rider.minnitId || rider.riderId) {
        setRegisteredRiderId(rider.minnit_id || rider.minnitId || rider.riderId || '');
      }
      return;
    }

    if (requestedStep === 'signin') {
      setStep('signin');
      return;
    }

    if (requestedStep === 'register') {
      setStep('personal');
      return;
    }
  }, [rider.phone, rider.minnit_id, rider.minnitId, rider.riderId]);

  // Automatically transition from splash screen to signin after 2 seconds (or reg_waiting if rider already has registered profile)
  useEffect(() => {
    if (step === 'splash') {
      const hasRegisteredPendingProfile = Boolean(
        rider.phone &&
        (rider.minnit_id || rider.minnitId || rider.riderId) &&
        rider.isVerified === false
      );
      if (hasRegisteredPendingProfile) {
        setRegisteredPhone(rider.phone);
        setRegisteredRiderId(rider.minnit_id || rider.minnitId || rider.riderId || '');
        setStep('reg_waiting');
        return;
      }
      const timer = setTimeout(() => {
        setStep('signin');
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [step, rider.phone, rider.isVerified, rider.minnit_id, rider.minnitId, rider.riderId]);

  // Handle Login with Minnit ID + MPIN
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    if (clearSessionInvalidatedMessage) clearSessionInvalidatedMessage();

    const cleanInput = loginRiderId.trim();
    if (!cleanInput) {
      setLoginError('Please enter your Minnit ID.');
      return;
    }

    if (!loginMpin || loginMpin.length < 4) {
      setLoginError('Please enter your 4-digit MPIN.');
      return;
    }

    setIsLoggingIn(true);
    const result = await loginWithRiderId(cleanInput, loginMpin);
    setIsLoggingIn(false);

    if (!result.success) {
      if (result.verificationStatus === 'PENDING') {
        setRegisteredRiderId(result.riderId || cleanInput);
        setStep('reg_waiting');
        return;
      }
      if (result.verificationStatus === 'REJECTED') {
        setRegisteredRiderId(result.riderId || cleanInput);
        setRejectionReason(result.error || 'Your registration could not be approved at this time.');
        setStep('rejected');
        return;
      }
      setLoginError(result.error || 'Incorrect Minnit ID or MPIN. Please try again.');
      return;
    }

    router.push('/');
  };

  // ── 1. Real-Time Verification Status Subscription ──
  useEffect(() => {
    const targetPhone = registeredPhone || phone.replace(/[^0-9]/g, '') || rider.phone;
    const targetId = registeredRiderId || rider.minnit_id || rider.minnitId || rider.riderId;

    if (step !== 'reg_waiting') return;
    if (!targetPhone && !targetId) return;

    console.log('⚡ [Rider Realtime] Listening for approval on rider_profiles:', { targetPhone, targetId });

    const channel = supabase
      .channel(`rider-approval-watch-${targetPhone || targetId}-${Date.now()}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'rider_profiles',
          filter: targetPhone ? `phone=eq.${targetPhone}` : `id=eq.${targetId}`,
        },
        (payload: any) => {
          console.log('⚡ [Rider Realtime] Approval event received:', payload.new);
          const newStatus = payload.new?.verification_status;
          const isVerified = payload.new?.is_verified;

          if (payload.new?.minnit_id && !registeredRiderId) {
            setRegisteredRiderId(payload.new.minnit_id);
          }

          if (newStatus === 'APPROVED' || isVerified === true) {
            setStep('approved');
          } else if (newStatus === 'REJECTED') {
            setRejectionReason(payload.new?.rejection_reason || 'Documents could not be verified.');
            setStep('rejected');
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [step, registeredPhone, registeredRiderId, phone, rider.minnit_id, rider.minnitId, rider.phone, rider.riderId]);

  // ── 2. Periodic Status Polling Fallback (Every 6 seconds) ──
  useEffect(() => {
    if (step !== 'reg_waiting') return;
    const targetPhone = registeredPhone || phone.replace(/[^0-9]/g, '') || rider.phone;
    const targetId = registeredRiderId || rider.minnit_id || rider.minnitId || rider.riderId;
    if (!targetPhone && !targetId) return;

    const pollTimer = setInterval(async () => {
      try {
        let query = supabase.from('rider_profiles').select('*');
        if (targetPhone) {
          query = query.eq('phone', targetPhone);
        } else {
          query = query.or(`id.eq.${targetId},minnit_id.eq.${targetId}`);
        }

        const { data } = await query.maybeSingle();
        if (data) {
          if (data.minnit_id && !registeredRiderId) {
            setRegisteredRiderId(data.minnit_id);
          }
          if (data.verification_status === 'APPROVED' || data.is_verified === true) {
            setStep('approved');
          } else if (data.verification_status === 'REJECTED') {
            setRejectionReason(data.rejection_reason || 'Documents could not be verified.');
            setStep('rejected');
          }
        }
      } catch (err) {
        // Silent poll error
      }
    }, 6000);

    return () => clearInterval(pollTimer);
  }, [step, registeredPhone, registeredRiderId, phone, rider.minnit_id, rider.minnitId, rider.phone, rider.riderId]);

  // ── 3. Manual Check Status Action ──
  const handleManualCheckStatus = async () => {
    setIsCheckingStatus(true);
    setStatusCheckNotice('');
    const targetPhone = registeredPhone || phone.replace(/[^0-9]/g, '') || rider.phone;
    const targetId = registeredRiderId || rider.minnit_id || rider.minnitId || rider.riderId;

    try {
      let query = supabase.from('rider_profiles').select('*');
      if (targetPhone) {
        query = query.eq('phone', targetPhone);
      } else if (targetId) {
        query = query.or(`id.eq.${targetId},minnit_id.eq.${targetId}`);
      }

      const { data, error } = await query.maybeSingle();
      setIsCheckingStatus(false);

      if (error) {
        setStatusCheckNotice("We couldn't update your verification status. Please check your connection and try again.");
        return;
      }

      if (!data) {
        setStatusCheckNotice('Rider profile is being initialized...');
        return;
      }

      if (data.minnit_id && !registeredRiderId) {
        setRegisteredRiderId(data.minnit_id);
      }

      if (data.verification_status === 'APPROVED' || data.is_verified === true) {
        setStep('approved');
      } else if (data.verification_status === 'REJECTED') {
        setRejectionReason(data.rejection_reason || 'Documents could not be verified.');
        setStep('rejected');
      } else {
        setStatusCheckNotice('Still under review by Minnit Admin. Please wait.');
        setTimeout(() => setStatusCheckNotice(''), 4000);
      }
    } catch (err) {
      setIsCheckingStatus(false);
      setStatusCheckNotice("We couldn't update your verification status. Please check your connection and try again.");
    }
  };

  // Age calculation helper (in completed years)
  const calculateAge = (birthDateString: string): number => {
    if (!birthDateString) return 0;
    const birthDate = new Date(birthDateString);
    if (isNaN(birthDate.getTime())) return 0;
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  };

  const handleDobChange = (val: string) => {
    setDob(val);
    if (val) {
      const age = calculateAge(val);
      if (age < 18) {
        setDobError('Entered DOB is less than 18 years. You must be at least 18 years of age to register.');
      } else {
        setDobError('');
      }
    } else {
      setDobError('');
    }
  };

  // Controlled Indian phone input handlers
  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = e.target.value;

    // Digits only: reject non-numeric characters (block letters, spaces, symbols, +)
    if (/[^\d]/.test(rawVal)) {
      setPhoneError('Only numeric digits (0–9) are allowed.');
      return;
    }

    // Maximum 10 digits: stop accepting input after 10 digits
    if (rawVal.length > 10) {
      return;
    }

    setPhone(rawVal);
    setPersonalError('');

    if (rawVal.length === 10) {
      const validation = validateIndianMobile(rawVal, false);
      if (!validation.isValid) {
        setPhoneError(validation.error || 'Invalid mobile number.');
      } else {
        setPhoneError('');
      }
    } else {
      setPhoneError('');
    }

    if (altPhone) {
      if (rawVal === altPhone) {
        setAltPhoneError('Alternative phone number cannot be the same as primary phone number.');
      } else if (altPhoneError === 'Alternative phone number cannot be the same as primary phone number.') {
        setAltPhoneError('');
      }
    }
  };

  const handleConfirmPhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = e.target.value;

    // Digits only: reject non-numeric characters
    if (/[^\d]/.test(rawVal)) {
      setConfirmPhoneError('Only numeric digits (0–9) are allowed.');
      return;
    }

    // Maximum 10 digits
    if (rawVal.length > 10) {
      return;
    }

    setConfirmPhone(rawVal);
    setPersonalError('');

    if (rawVal.length === 10) {
      const validation = validateIndianMobile(rawVal, false);
      if (!validation.isValid) {
        setConfirmPhoneError(validation.error || 'Invalid mobile number.');
      } else if (phone && rawVal !== phone) {
        setConfirmPhoneError('Phone numbers do not match.');
      } else {
        setConfirmPhoneError('');
      }
    } else {
      setConfirmPhoneError('');
    }
  };

  const handlePhonePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    setPhoneError('Copy-pasting is disabled. Please enter 10 digits manually.');
    setPersonalError('Copy-pasting phone number is disabled. Please enter digits manually.');
  };

  const handleConfirmPhonePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    setConfirmPhoneError('Copy-pasting is disabled. Please enter 10 digits manually.');
    setPersonalError('Copy-pasting phone number is disabled. Please enter digits manually.');
  };

  const handlePhoneBlur = () => {
    if (phone) {
      const validation = validateIndianMobile(phone, false);
      if (!validation.isValid) {
        setPhoneError(validation.error || 'Please enter a valid 10-digit mobile number.');
      } else {
        setPhoneError('');
      }
      if (altPhone && altPhone === phone) {
        setAltPhoneError('Alternative phone number cannot be the same as primary phone number.');
      }
    }
  };

  const handleConfirmPhoneBlur = () => {
    if (confirmPhone) {
      const validation = validateIndianMobile(confirmPhone, false);
      if (!validation.isValid) {
        setConfirmPhoneError(validation.error || 'Please enter a valid 10-digit mobile number.');
      } else if (phone && confirmPhone !== phone) {
        setConfirmPhoneError('Phone numbers do not match.');
      } else {
        setConfirmPhoneError('');
      }
    }
  };

  // Controlled Email input handlers
  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setEmail(val);
    setPersonalError('');

    if (emailError) {
      const validation = validateEmail(val.trim());
      if (validation.isValid) {
        setEmailError('');
      }
    }
  };

  const handleEmailBlur = () => {
    const trimmed = email.trim();
    if (trimmed) {
      const validation = validateEmail(trimmed);
      if (!validation.isValid) {
        setEmailError(validation.error || 'Please enter a valid email address.');
      } else {
        setEmailError('');
      }
    } else {
      setEmailError('Email address is required.');
    }
  };

  // Controlled Alternative Phone input handlers
  const handleAltPhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = e.target.value;

    // Digits only: reject non-numeric characters (block letters, spaces, symbols, +)
    if (/[^\d]/.test(rawVal)) {
      setAltPhoneError('Only numeric digits (0–9) are allowed.');
      return;
    }

    // Maximum 10 digits
    if (rawVal.length > 10) {
      return;
    }

    setAltPhone(rawVal);
    setPersonalError('');

    if (!rawVal) {
      setAltPhoneError('');
      return;
    }

    if (rawVal.length === 10) {
      const validation = validateAlternativePhone(rawVal, phone);
      if (!validation.isValid) {
        setAltPhoneError(validation.error || 'Invalid alternative mobile number.');
      } else {
        setAltPhoneError('');
      }
    } else {
      if (altPhoneError && !altPhoneError.includes('Only numeric')) {
        setAltPhoneError('');
      }
    }
  };

  const handleAltPhoneKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // Allow navigation / editing keys
    if (
      [
        'Backspace',
        'Delete',
        'Tab',
        'Escape',
        'Enter',
        'ArrowLeft',
        'ArrowRight',
        'ArrowUp',
        'ArrowDown',
        'Home',
        'End',
      ].includes(e.key)
    ) {
      return;
    }

    // Allow Ctrl/Cmd combinations (Ctrl+A, Ctrl+C, Ctrl+V, Cmd+V)
    if (e.ctrlKey || e.metaKey) {
      return;
    }

    // Block any non-numeric key
    if (!/^[0-9]$/.test(e.key)) {
      e.preventDefault();
      setAltPhoneError('Only numeric digits (0–9) are allowed.');
      return;
    }

    // Stop accepting input after 10 digits (if no text selected to overwrite)
    const target = e.currentTarget;
    const hasSelection =
      target.selectionStart !== null &&
      target.selectionEnd !== null &&
      target.selectionStart !== target.selectionEnd;

    if (target.value.length >= 10 && !hasSelection) {
      e.preventDefault();
    }
  };

  const handleAltPhonePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text') || '';
    // Extract 10 digits only, stripping country codes, spaces, letters, special characters
    let digits = extract10DigitPhone(pasted);
    if (!digits) {
      digits = pasted.replace(/\D/g, '').slice(0, 10);
    } else {
      digits = digits.slice(0, 10);
    }

    setAltPhone(digits);
    setPersonalError('');

    if (!digits) {
      setAltPhoneError('');
      return;
    }

    if (digits.length === 10) {
      const validation = validateAlternativePhone(digits, phone);
      if (!validation.isValid) {
        setAltPhoneError(validation.error || 'Invalid alternative mobile number.');
      } else {
        setAltPhoneError('');
      }
    } else {
      setAltPhoneError('Please enter a complete 10-digit mobile number.');
    }
  };

  const handleAltPhoneBlur = () => {
    if (altPhone) {
      const validation = validateAlternativePhone(altPhone, phone);
      if (!validation.isValid) {
        setAltPhoneError(validation.error || 'Please enter a valid 10-digit mobile number.');
      } else {
        setAltPhoneError('');
      }
    } else {
      setAltPhoneError('');
    }
  };

  // Validate Step 1: Personal Details
  const handlePersonalSubmit = () => {
    setPersonalError('');
    setDobError('');
    setPhoneError('');
    setConfirmPhoneError('');
    setEmailError('');
    setAltPhoneError('');

    if (!fullName.trim()) {
      setPersonalError('Please enter your full name as per government ID.');
      return;
    }

    if (!dob) {
      setPersonalError('Please select your Date of Birth.');
      return;
    }

    const age = calculateAge(dob);
    if (age < 18) {
      setPersonalError('Entered DOB is less than 18 years. Riders must be at least 18 years of age to register.');
      setDobError('Entered DOB is less than 18 years. Riders must be at least 18 years of age to register.');
      return;
    }

    const primaryValidation = validateIndianMobile(phone, false);
    if (!primaryValidation.isValid) {
      setPersonalError(primaryValidation.error || 'Please enter a valid 10-digit primary mobile number.');
      setPhoneError(primaryValidation.error || 'Please enter a valid 10-digit primary mobile number.');
      return;
    }

    const confirmValidation = validateIndianMobile(confirmPhone, false);
    if (!confirmValidation.isValid) {
      setPersonalError(confirmValidation.error || 'Please enter a valid 10-digit confirmation number.');
      setConfirmPhoneError(confirmValidation.error || 'Please enter a valid 10-digit confirmation number.');
      return;
    }

    if (phone !== confirmPhone) {
      setPersonalError('Phone numbers do not match! Please verify the confirmation number.');
      setConfirmPhoneError('Phone numbers do not match.');
      return;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setPersonalError('Email address is required.');
      setEmailError('Email address is required.');
      return;
    }

    const emailValidation = validateEmail(trimmedEmail);
    if (!emailValidation.isValid) {
      setPersonalError(emailValidation.error || 'Please enter a valid email address.');
      setEmailError(emailValidation.error || 'Please enter a valid email address.');
      return;
    }

    const trimmedAltPhone = altPhone.trim();
    if (trimmedAltPhone) {
      const altValidation = validateAlternativePhone(trimmedAltPhone, phone);
      if (!altValidation.isValid) {
        setPersonalError(altValidation.error || 'Please enter a valid alternative mobile number.');
        setAltPhoneError(altValidation.error || 'Please enter a valid alternative mobile number.');
        return;
      }
    }

    if (!addressStreet.trim()) {
      setPersonalError('Please enter your house/flat number and street name.');
      return;
    }

    if (!addressArea.trim()) {
      setPersonalError('Please enter your area or locality.');
      return;
    }

    if (!addressCity.trim()) {
      setPersonalError('Please enter your city.');
      return;
    }

    const cleanPincode = addressPincode.replace(/[^0-9]/g, '');
    if (!cleanPincode || cleanPincode.length !== 6) {
      setPersonalError('Please enter a valid 6-digit pincode.');
      return;
    }

    if (!createMpin || createMpin.length < 4) {
      setPersonalError('Please create a 4-digit login MPIN.');
      return;
    }

    if (createMpin !== confirmMpin) {
      setPersonalError('Create MPIN and Confirm MPIN do not match!');
      return;
    }

    const cleanAadhaar = aadhaarNumber.replace(/[^0-9]/g, '');
    if (!cleanAadhaar || cleanAadhaar.length !== 12) {
      setPersonalError('Please enter a valid 12-digit Aadhaar Card number.');
      return;
    }

    const fullAddress = `${addressStreet.trim()}, ${addressArea.trim()}, ${addressCity.trim()} - ${cleanPincode}`;

    updateRiderProfile({
      name: fullName,
      dob,
      phone: phone,
      email: trimmedEmail,
      altPhone: trimmedAltPhone || undefined,
      address: fullAddress,
      addressStreet: addressStreet.trim(),
      addressArea: addressArea.trim(),
      addressCity: addressCity.trim(),
      addressPincode: cleanPincode,
      mpin: createMpin,
      aadhaarNumber: cleanAadhaar,
      aadhaarDoc: aadhaarDocUrl || undefined,
    });

    setStep('selfie');
  };

  // Validate Step 3: Vehicle Details
  const handleVehicleSubmit = () => {
    setVehicleError('');

    if (vehicleType !== 'Bicycle') {
      if (!vehicleModel.trim()) {
        setVehicleError('Please enter your vehicle model (e.g. TVS Victor).');
        return;
      }

      if (!vehicleNumber.trim()) {
        setVehicleError('Please enter your vehicle registration number (e.g. KA 08 EJ 1234).');
        return;
      }

      if (!dlNumber.trim()) {
        setVehicleError('Please enter your Driving Licence (DL) number.');
        return;
      }

      if (!dlDocUrl) {
        setVehicleError('Please upload your Driving Licence (DL) document.');
        return;
      }
    }

    updateRiderProfile({
      hasDrivingLicense: vehicleType === 'Bicycle' ? Boolean(dlNumber.trim() || dlDocUrl) : true,
      vehicleType,
      vehicleModel: vehicleModel.trim(),
      vehicleNumber: vehicleNumber.toUpperCase().trim(),
      dlNumber: dlNumber.toUpperCase().trim(),
      dlDoc: dlDocUrl || undefined,
    });

    setStep('payout');
  };

  // Validate Step 4: Payout Settlement & Tax (PAN)
  const handlePayoutSubmit = () => {
    setPayoutError('');

    const cleanPan = panNumber.trim().toUpperCase();
    if (!cleanPan || cleanPan.length !== 10) {
      setPayoutError('Please enter a valid 10-character alphanumeric PAN Card Number (e.g. ABCDE1234F).');
      return;
    }

    if (payoutMode === 'UPI') {
      const cleanUpi = upiId.trim();
      if (!cleanUpi || !cleanUpi.includes('@')) {
        setPayoutError('Please enter a valid UPI ID (e.g. ravi@okaxis or 9876543210@upi).');
        return;
      }
      updateRiderProfile({
        panNumber: cleanPan,
        payoutMode: 'UPI',
        upiId: cleanUpi,
      });
    } else {
      if (!bankAccountHolder.trim()) {
        setPayoutError('Please enter the Account Holder Name as shown in Bank Passbook.');
        return;
      }
      const cleanAcc = bankAccountNo.replace(/[^0-9]/g, '');
      if (!cleanAcc || cleanAcc.length < 9 || cleanAcc.length > 18) {
        setPayoutError('Please enter a valid 9 to 18 digits bank account number.');
        return;
      }
      const cleanIfsc = bankIfsc.trim().toUpperCase();
      if (!cleanIfsc || cleanIfsc.length !== 11) {
        setPayoutError('Please enter a valid 11-character IFSC Code (e.g. SBIN0001234).');
        return;
      }
      updateRiderProfile({
        panNumber: cleanPan,
        payoutMode: 'BANK',
        bankAccountHolder: bankAccountHolder.trim(),
        bankAccountNo: cleanAcc,
        bankIfsc: cleanIfsc,
        bankPassbookDoc: bankPassbookDocUrl || undefined,
      });
    }

    setStep('zone');
  };

  // Submit Step 5: Preferred Operating Zone
  const handleZoneSubmit = async () => {
    setRegError('');

    if (!selectedZoneId) {
      setRegError('Please select a preferred operating delivery zone.');
      return;
    }

    // Registration protection: Re-validate required primary phone number
    const primaryValidation = validateIndianMobile(phone, false);
    if (!primaryValidation.isValid) {
      setRegError(primaryValidation.error || 'Invalid primary mobile number. Must be a valid 10-digit Indian mobile number.');
      return;
    }

    setIsSubmittingReg(true);
    const matchedZone = zones.find((z) => z.id === selectedZoneId) || zones[0];
    const cleanPhone1 = phone.replace(/[^0-9]/g, '');

    const resolvedVehicleType = vehicleType;
    const resolvedVehicleNumber = vehicleNumber.toUpperCase().trim();

    const cleanPincode = addressPincode.replace(/[^0-9]/g, '');
    const fullAddress = `${addressStreet.trim()}, ${addressArea.trim()}, ${addressCity.trim()} - ${cleanPincode}`;

    const cleanAccNo = bankAccountNo.replace(/[^0-9]/g, '');
    const cleanIfscCode = bankIfsc.trim().toUpperCase();

    const result = await registerRider({
      name: fullName,
      phone: cleanPhone1,
      email: email.trim(),
      altPhone: altPhone.trim() || undefined,
      mpin: createMpin,
      dob,
      hasDrivingLicense: vehicleType === 'Bicycle' ? Boolean(dlNumber.trim() || dlDocUrl) : true,
      vehicleType: resolvedVehicleType,
      vehicleModel: vehicleModel.trim(),
      vehicleNumber: resolvedVehicleNumber,
      selectedZoneId: matchedZone?.id || zones[0]?.id || 'Z01',
      selectedZone: matchedZone?.name || zones[0]?.name || 'Robertsonpet',
      address: fullAddress,
      addressStreet: addressStreet.trim(),
      addressArea: addressArea.trim(),
      addressCity: addressCity.trim(),
      addressPincode: cleanPincode,
      aadhaarNumber: aadhaarNumber.replace(/[^0-9]/g, ''),
      aadhaarDocUrl,
      panNumber: panNumber.trim().toUpperCase(),
      dlNumber: dlNumber.trim().toUpperCase(),
      dlDocUrl: dlDocUrl || undefined,
      payoutMode,
      upiId: payoutMode === 'UPI' ? upiId.trim() : (cleanAccNo ? `bank:${cleanAccNo}` : `${cleanPhone1}@upi`),
      bankAccountHolder: bankAccountHolder.trim(),
      bankAccountNo: cleanAccNo,
      bankIfsc: cleanIfscCode,
      bankPassbookDocUrl: bankPassbookDocUrl || undefined,
      selfieCapturedUrl: capturedSelfie,
    });
    setIsSubmittingReg(false);

    if (!result.success) {
      setRegError(result.error || 'Failed to save rider profile in Supabase. Please try again.');
      return;
    }

    setRegisteredRiderId(result.riderId || '');
    setRegisteredPhone(cleanPhone1);
    setStep('reg_waiting');
  };

  const handleStartFreshRegistration = () => {
    setFullName('');
    setDob('');
    setPhone('');
    setConfirmPhone('');
    setEmail('');
    setEmailError('');
    setAltPhone('');
    setAltPhoneError('');
    setAddressStreet('');
    setAddressArea('');
    setAddressCity('KGF');
    setAddressPincode('');
    setCreateMpin('');
    setConfirmMpin('');
    setAadhaarNumber('');
    setAadhaarDocUrl('');
    setVehicleType('Motorcycle');
    setVehicleModel('');
    setVehicleNumber('');
    setDlNumber('');
    setDlDocUrl('');
    setPayoutMode('UPI');
    setUpiId('');
    setBankAccountHolder('');
    setBankAccountNo('');
    setBankIfsc('');
    setBankPassbookDocUrl('');
    setPanNumber('');
    setCapturedSelfie('');
    setPersonalError('');
    setDobError('');
    setVehicleError('');
    setPayoutError('');
    setRegError('');
    setStep('personal');
  };

  const handleCopyRiderId = () => {
    if (!registeredRiderId) return;
    try {
      navigator.clipboard.writeText(registeredRiderId);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2500);
    } catch {}
  };

  // Admin Approval Simulator
  const handleSimulateApprove = () => {
    simulateApproval();
    router.push('/');
  };

  return (
    <AppShell showHeader={false} showNav={false} noPadding={true}>
      <div className="min-h-screen bg-background flex flex-col justify-between relative overflow-hidden p-5">
        
        {/* SCREEN 1: SPLASH SCREEN (CLEAN LOGO ONLY, EXACTLY AT THE CENTRE) */}
        {step === 'splash' && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-background p-6 animate-scale-up">
            <img
              src="/images/minnit_logo_main.png"
              alt="Minnit"
              className="w-64 max-w-[80%] h-auto object-contain select-none filter drop-shadow-sm animate-pulse-soft"
              style={{ imageRendering: 'auto' }}
            />
          </div>
        )}

        {/* SCREEN 2: SIGN-IN */}
        {step === 'signin' && (
          <div className="flex-1 flex flex-col justify-between max-w-sm mx-auto w-full py-4 sm:py-6 animate-fade-in">
            <div className="w-full flex items-center mb-2">
              <button
                type="button"
                onClick={() => {
                  if (typeof window !== 'undefined' && window.history.length > 1) {
                    window.history.back();
                  } else {
                    setStep('splash');
                  }
                }}
                className="w-10 h-10 rounded-full bg-white flex items-center justify-center shadow-sm border border-slate-200 active:scale-95 transition-all cursor-pointer"
                aria-label="Back"
              >
                <ArrowLeft className="w-5 h-5 text-on-surface" />
              </button>
            </div>

            <div className="flex flex-col items-center text-center my-auto">
              {/* Crisp Minnit Brand Logo (High-Res, No Pixelation) */}
              <div className="mb-4 flex items-center justify-center">
                <img
                  src="/images/minnit_logo_main.png"
                  alt="Minnit"
                  className="w-48 max-w-[200px] h-auto object-contain select-none"
                  style={{ imageRendering: 'auto' }}
                />
              </div>

              <h2 className="text-2xl font-black text-on-surface mb-1.5 tracking-tight">
                Sign in to your account
              </h2>
              <p className="text-xs text-secondary mb-4">
                Start delivering with Minnit in your city today
              </p>

              {/* Login Form */}
              <form onSubmit={handleLoginSubmit} className="w-full bg-white rounded-3xl p-5 shadow-soft border border-slate-200/80 space-y-4 text-left mb-3">
                {/* Minnit ID */}
                <div>
                  <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5 mb-1.5">
                    <UserCheck className="w-3.5 h-3.5 text-primary" />
                    <span>Minnit ID</span>
                  </label>
                  <input
                    type="text"
                    value={loginRiderId}
                    onChange={(e) => setLoginRiderId(e.target.value)}
                    placeholder="e.g. 835705 or MR-835705"
                    autoCapitalize="characters"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm font-mono font-bold text-slate-900 outline-none focus:border-primary focus:bg-white shadow-inner uppercase placeholder:normal-case placeholder:font-normal placeholder:text-slate-400"
                  />
                </div>

                {/* MPIN */}
                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-primary" />
                      <span>4-Digit Login MPIN</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowForgotModal(true)}
                      className="text-[11px] font-bold text-primary hover:underline"
                    >
                      Forgot MPIN?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showLoginMpin ? 'text' : 'password'}
                      value={loginMpin}
                      onChange={(e) => setLoginMpin(e.target.value.replace(/[^0-9]/g, '').slice(0, 4))}
                      placeholder="••••"
                      maxLength={4}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-center text-lg font-mono tracking-widest font-bold text-slate-900 outline-none focus:border-primary focus:bg-white shadow-inner"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginMpin(!showLoginMpin)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showLoginMpin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Session Invalidation Alert (logged out on another phone) */}
                {sessionInvalidatedMessage && (
                  <div className="flex items-start gap-2.5 bg-amber-50 text-amber-900 p-3 rounded-2xl border border-amber-200 text-xs font-medium leading-relaxed animate-shake">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                    <span>{sessionInvalidatedMessage}</span>
                  </div>
                )}

                {/* Login Error */}
                {loginError && (
                  <div className="flex items-center gap-2 bg-red-50 text-red-700 p-2.5 rounded-xl border border-red-200 text-xs font-semibold">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{loginError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isLoggingIn || !loginRiderId.trim() || loginMpin.length < 4}
                  className="w-full py-3.5 bg-gradient-to-r from-primary to-primary-container text-white font-bold text-xs rounded-xl shadow-lift hover:opacity-95 active:scale-98 transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  <Lock className="w-4 h-4" />
                  <span>{isLoggingIn ? 'Verifying...' : 'Sign In with Minnit ID'}</span>
                </button>
              </form>

              {/* Register Profile Option */}
              <div className="w-full text-center">
                <div className="relative flex py-2 items-center">
                  <div className="flex-grow border-t border-slate-200"></div>
                  <span className="flex-shrink mx-3 text-[11px] font-bold text-slate-400 uppercase">New to Minnit?</span>
                  <div className="flex-grow border-t border-slate-200"></div>
                </div>

                <button
                  onClick={handleStartFreshRegistration}
                  className="w-full py-3.5 bg-white border border-primary text-primary font-bold text-xs rounded-2xl shadow-soft hover:bg-primary/5 active:scale-98 transition-all flex items-center justify-center gap-2 mt-1"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Register Profile</span>
                </button>
              </div>
            </div>

            <p className="text-[11px] text-secondary text-center leading-relaxed">
              By continuing, you agree to Minnit&apos;s{' '}
              <a href="#" className="text-primary underline">Terms of Service</a> and{' '}
              <a href="#" className="text-primary underline">Privacy Policy</a>
            </p>
          </div>
        )}

        {/* STEP 1: PERSONAL DETAILS */}
        {step === 'personal' && (
          <div className="flex-1 flex flex-col justify-between max-w-sm mx-auto w-full py-4 animate-fade-in">
            <div>
              <div className="flex justify-between items-center mb-3">
                <button
                  type="button"
                  onClick={() => setStep('signin')}
                  className="w-9 h-9 rounded-full bg-white flex items-center justify-center border border-slate-200"
                >
                  <ArrowLeft className="w-4 h-4 text-on-surface" />
                </button>
                <span className="text-xs font-bold text-secondary bg-slate-200/80 px-3 py-1 rounded-full">
                  Step 1 of 5: Personal Details
                </span>
              </div>

              <h1 className="text-xl font-black text-on-surface">Personal Information</h1>
              <p className="text-xs text-secondary mt-0.5">
                Fill in your basic information, residential address, and Aadhaar card.
              </p>
              <div className="w-full h-1 bg-slate-200 rounded-full mt-3 overflow-hidden">
                <div className="h-full bg-primary rounded-full w-1/5" />
              </div>
            </div>

            {/* Personal Info Form */}
            <div className="flex-1 overflow-y-auto no-scrollbar py-4 space-y-3.5">
              {/* Full Name */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-on-surface">Full Name</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="As per Aadhaar/PAN"
                  className="w-full bg-white border border-slate-200 rounded-xl p-3 text-xs font-semibold text-on-surface outline-none focus:border-primary"
                />
              </div>

              {/* Date of Birth (DOB) - 18+ Validation */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-on-surface">
                  Date of Birth (DOB) <span className="text-primary">*</span>
                  <span className="text-[10px] text-slate-400 font-normal ml-1.5">(18+ years required)</span>
                </label>
                <input
                  type="date"
                  value={dob}
                  max={new Date().toISOString().split('T')[0]}
                  onChange={(e) => handleDobChange(e.target.value)}
                  className={`w-full bg-white border rounded-xl p-3 text-xs font-semibold text-on-surface outline-none ${
                    dobError ? 'border-red-400 focus:border-red-500' : 'border-slate-200 focus:border-primary'
                  }`}
                />
                {dobError && (
                  <p className="text-[11px] font-semibold text-red-600 flex items-center gap-1 mt-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{dobError}</span>
                  </p>
                )}
              </div>

              {/* Primary Phone Number */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-on-surface">
                  Primary Phone Number <span className="text-primary">*</span>
                </label>
                <div className="flex items-center gap-2">
                  <div className="flex items-center justify-center px-3 py-3 bg-slate-100 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-700 select-none shrink-0 shadow-2xs">
                    +91
                  </div>
                  <input
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={10}
                    value={phone}
                    onChange={handlePhoneChange}
                    onKeyDown={(e) =>
                      handlePhoneKeyDown(e, () => {
                        setPhoneError('Copy-pasting is disabled. Please enter 10 digits manually.');
                        setPersonalError('Copy-pasting phone number is disabled. Please enter digits manually.');
                      })
                    }
                    onPaste={handlePhonePaste}
                    onBlur={handlePhoneBlur}
                    placeholder="Enter 10-digit mobile number"
                    className={`flex-1 min-w-0 bg-white border rounded-xl p-3 text-xs font-mono font-semibold text-on-surface outline-none ${
                      phoneError ? 'border-red-400 focus:border-red-500' : 'border-slate-200 focus:border-primary'
                    }`}
                  />
                </div>
                {phoneError && (
                  <p className="text-[11px] font-semibold text-red-600 flex items-center gap-1 mt-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{phoneError}</span>
                  </p>
                )}
              </div>

              {/* Confirm Phone Number */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-on-surface">
                  Confirm Phone Number <span className="text-primary">*</span>
                </label>
                <div className="flex items-center gap-2">
                  <div className="flex items-center justify-center px-3 py-3 bg-slate-100 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-700 select-none shrink-0 shadow-2xs">
                    +91
                  </div>
                  <input
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={10}
                    value={confirmPhone}
                    onChange={handleConfirmPhoneChange}
                    onKeyDown={(e) =>
                      handlePhoneKeyDown(e, () => {
                        setConfirmPhoneError('Copy-pasting is disabled. Please enter 10 digits manually.');
                        setPersonalError('Copy-pasting phone number is disabled. Please enter digits manually.');
                      })
                    }
                    onPaste={handleConfirmPhonePaste}
                    onBlur={handleConfirmPhoneBlur}
                    placeholder="Re-enter 10-digit number"
                    className={`flex-1 min-w-0 bg-white border rounded-xl p-3 text-xs font-mono font-semibold text-on-surface outline-none ${
                      confirmPhoneError ? 'border-red-400 focus:border-red-500' : 'border-slate-200 focus:border-primary'
                    }`}
                  />
                </div>
                {confirmPhoneError && (
                  <p className="text-[11px] font-semibold text-red-600 flex items-center gap-1 mt-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{confirmPhoneError}</span>
                  </p>
                )}
              </div>

              {/* Email Address */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-on-surface">
                  Email Address <span className="text-primary">*</span>
                </label>
                <input
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={email}
                  onChange={handleEmailChange}
                  onBlur={handleEmailBlur}
                  placeholder="Enter your email address"
                  className={`w-full bg-white border rounded-xl p-3 text-xs font-semibold text-on-surface outline-none ${
                    emailError ? 'border-red-400 focus:border-red-500' : 'border-slate-200 focus:border-primary'
                  }`}
                />
                {emailError && (
                  <p className="text-[11px] font-semibold text-red-600 flex items-center gap-1 mt-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{emailError}</span>
                  </p>
                )}
              </div>

              {/* Alternative Phone Number (Optional) */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-on-surface">
                  Alternative Phone Number <span className="text-[10px] text-slate-400 font-normal ml-1.5">(Optional)</span>
                </label>
                <div className="flex items-center gap-2">
                  <div className="flex items-center justify-center px-3 py-3 bg-slate-100 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-700 select-none shrink-0 shadow-2xs">
                    +91
                  </div>
                  <input
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={10}
                    value={altPhone}
                    onChange={handleAltPhoneChange}
                    onKeyDown={handleAltPhoneKeyDown}
                    onPaste={handleAltPhonePaste}
                    onBlur={handleAltPhoneBlur}
                    placeholder="Enter 10-digit mobile number"
                    className={`flex-1 min-w-0 bg-white border rounded-xl p-3 text-xs font-mono font-semibold text-on-surface outline-none ${
                      altPhoneError ? 'border-red-400 focus:border-red-500' : 'border-slate-200 focus:border-primary'
                    }`}
                  />
                </div>
                {altPhoneError && (
                  <p className="text-[11px] font-semibold text-red-600 flex items-center gap-1 mt-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{altPhoneError}</span>
                  </p>
                )}
              </div>

              {/* Residential Address Fields */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-2.5">
                <label className="text-xs font-bold text-slate-800 block">
                  Residential Address
                </label>

                <div className="space-y-1">
                  <span className="text-[10px] font-bold text-secondary block">Flat / House No., Street Address *</span>
                  <input
                    type="text"
                    value={addressStreet}
                    onChange={(e) => setAddressStreet(e.target.value)}
                    placeholder="e.g. No. 42, 3rd Cross Street"
                    className="w-full bg-white border border-slate-200 rounded-xl p-2.5 text-xs font-semibold text-on-surface outline-none focus:border-primary"
                  />
                </div>

                <div className="space-y-1">
                  <span className="text-[10px] font-bold text-secondary block">Area / Locality *</span>
                  <input
                    type="text"
                    value={addressArea}
                    onChange={(e) => setAddressArea(e.target.value)}
                    placeholder="e.g. Robertsonpet, Marikuppam"
                    className="w-full bg-white border border-slate-200 rounded-xl p-2.5 text-xs font-semibold text-on-surface outline-none focus:border-primary"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold text-secondary block">City *</span>
                    <input
                      type="text"
                      value={addressCity}
                      onChange={(e) => setAddressCity(e.target.value)}
                      placeholder="e.g. KGF"
                      className="w-full bg-white border border-slate-200 rounded-xl p-2.5 text-xs font-semibold text-on-surface outline-none focus:border-primary"
                    />
                  </div>

                  <div className="space-y-1">
                    <span className="text-[10px] font-bold text-secondary block">Pincode *</span>
                    <input
                      type="tel"
                      maxLength={6}
                      value={addressPincode}
                      onChange={(e) => setAddressPincode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                      placeholder="e.g. 563122"
                      className="w-full bg-white border border-slate-200 rounded-xl p-2.5 text-xs font-mono font-semibold text-on-surface outline-none focus:border-primary"
                    />
                  </div>
                </div>
              </div>

              {/* ── AADHAAR CARD DETAILS & UPLOAD ── */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <FileCheck className="w-3.5 h-3.5 text-primary" />
                    <span>Aadhaar Card Verification</span>
                  </label>
                  <span className="text-[10px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                    Mandatory
                  </span>
                </div>

                <div className="space-y-1">
                  <span className="text-[10px] font-bold text-secondary block">
                    12-Digit Aadhaar Number <span className="text-primary">*</span>
                  </span>
                  <input
                    type="tel"
                    maxLength={12}
                    value={aadhaarNumber}
                    onChange={(e) => setAadhaarNumber(e.target.value.replace(/[^0-9]/g, '').slice(0, 12))}
                    placeholder="e.g. 1234 5678 9012"
                    className="w-full bg-white border border-slate-200 rounded-xl p-2.5 text-xs font-mono font-bold text-on-surface outline-none focus:border-primary tracking-wider"
                  />
                </div>

                <DocumentUploadCard
                  title="Aadhaar Card Document"
                  subtitle="Front & Back scan/photo (JPG/PNG/PDF)"
                  documentType="aadhaar"
                  riderPhone={phone}
                  onFileUploaded={(url) => setAadhaarDocUrl(url)}
                  required={true}
                />
              </div>

              {/* ── CREATE & CONFIRM MPIN SLOTS ── */}
              <div className="p-3.5 bg-primary/5 border border-primary/20 rounded-2xl space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-primary flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" />
                    <span>Create Login MPIN</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowRegMpin(!showRegMpin)}
                    className="text-[11px] font-bold text-primary flex items-center gap-1"
                  >
                    {showRegMpin ? 'Hide' : 'Show'}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-[10px] font-bold text-secondary block mb-1">Create MPIN *</span>
                    <input
                      type={showRegMpin ? 'text' : 'password'}
                      value={createMpin}
                      onChange={(e) => setCreateMpin(e.target.value.replace(/[^0-9]/g, '').slice(0, 4))}
                      placeholder="••••"
                      maxLength={4}
                      className="w-full bg-white border border-slate-200 rounded-xl p-2.5 text-center text-sm font-mono tracking-widest font-bold text-slate-900 outline-none focus:border-primary"
                    />
                  </div>

                  <div>
                    <span className="text-[10px] font-bold text-secondary block mb-1">Confirm MPIN *</span>
                    <input
                      type={showRegMpin ? 'text' : 'password'}
                      value={confirmMpin}
                      onChange={(e) => setConfirmMpin(e.target.value.replace(/[^0-9]/g, '').slice(0, 4))}
                      placeholder="••••"
                      maxLength={4}
                      className="w-full bg-white border border-slate-200 rounded-xl p-2.5 text-center text-sm font-mono tracking-widest font-bold text-slate-900 outline-none focus:border-primary"
                    />
                  </div>
                </div>
              </div>

              {/* Validation alert */}
              {personalError && (
                <div className="flex items-center gap-2 bg-red-50 text-red-700 p-3 rounded-xl border border-red-200 text-xs font-semibold">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{personalError}</span>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handlePersonalSubmit}
              className="w-full py-4 bg-primary text-white font-bold text-xs rounded-2xl shadow-lift hover:bg-primary/90 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Proceed to Live Selfie</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* STEP 2: DEDICATED LIVE SELFIE CAMERA PAGE */}
        {step === 'selfie' && (
          <div className="flex-1 flex flex-col justify-between max-w-sm mx-auto w-full py-4 animate-fade-in">
            <div>
              <div className="flex justify-between items-center mb-3">
                <button
                  type="button"
                  onClick={() => setStep('personal')}
                  className="w-9 h-9 rounded-full bg-white flex items-center justify-center border border-slate-200 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4 text-on-surface" />
                </button>
                <span className="text-xs font-bold text-secondary bg-slate-200/80 px-3 py-1 rounded-full">
                  Step 2 of 5: Live Selfie
                </span>
              </div>

              <h1 className="text-xl font-black text-on-surface">Capture Live Photo</h1>
              <p className="text-xs text-secondary mt-0.5">
                Take a clear front-facing selfie for rider badge and instant facial ID verification.
              </p>
              <div className="w-full h-1 bg-slate-200 rounded-full mt-3 overflow-hidden">
                <div className="h-full bg-primary rounded-full w-2/5" />
              </div>
            </div>

            {/* Dedicated Camera Viewport Component */}
            <div className="py-4 my-auto">
              <SelfieCamera
                initialPhotoUrl={capturedSelfie}
                riderPhone={phone}
                onPhotoCaptured={(url) => {
                  setCapturedSelfie(url);
                  updateRiderProfile({ selfieCapturedUrl: url, avatarUrl: url });
                }}
              />
            </div>

            <button
              type="button"
              onClick={() => {
                if (!capturedSelfie) {
                  const sample =
                    'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=400';
                  setCapturedSelfie(sample);
                  updateRiderProfile({ selfieCapturedUrl: sample, avatarUrl: sample });
                }
                setStep('vehicle');
              }}
              className="w-full py-4 bg-primary text-white font-bold text-xs rounded-2xl shadow-lift hover:bg-primary/90 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Continue to Vehicle Details</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* STEP 3: DEDICATED VEHICLE DETAILS & LICENCE CATEGORY */}
        {step === 'vehicle' && (
          <div className="flex-1 flex flex-col justify-between max-w-sm mx-auto w-full py-4 animate-fade-in">
            <div>
              <div className="flex justify-between items-center mb-3">
                <button
                  type="button"
                  onClick={() => setStep('selfie')}
                  className="w-9 h-9 rounded-full bg-white flex items-center justify-center border border-slate-200 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4 text-on-surface" />
                </button>
                <span className="text-xs font-bold text-secondary bg-slate-200/80 px-3 py-1 rounded-full">
                  Step 3 of 5: Vehicle Details
                </span>
              </div>

              <h1 className="text-xl font-black text-on-surface">Vehicle & Licence Details</h1>
              <p className="text-xs text-secondary mt-0.5">
                Select your vehicle type and licensing category.
              </p>
              <div className="w-full h-1 bg-slate-200 rounded-full mt-3 overflow-hidden">
                <div className="h-full bg-primary rounded-full w-3/5" />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto no-scrollbar py-4 space-y-4">
              <div className="space-y-3.5 animate-fade-in pt-1">
                {/* Vehicle Type */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-on-surface">Vehicle Type</label>
                  <select
                    value={vehicleType}
                    onChange={(e) => {
                      setVehicleType(e.target.value);
                      setVehicleError('');
                    }}
                    className="w-full bg-white border border-slate-200 rounded-xl p-3 text-xs font-semibold text-on-surface outline-none focus:border-primary"
                  >
                    <option value="Motorcycle">Motorcycle</option>
                    <option value="Electric Scooter">Electric Scooter</option>
                  </select>
                </div>

                {/* Vehicle Model Name */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-on-surface">
                    Vehicle Model {vehicleType !== 'Bicycle' && <span className="text-primary">*</span>}
                  </label>
                  <input
                    type="text"
                    value={vehicleModel}
                    onChange={(e) => {
                      setVehicleModel(e.target.value);
                      setVehicleError('');
                    }}
                    placeholder="TVS Victor"
                    className="w-full bg-white border border-slate-200 rounded-xl p-3 text-xs font-semibold text-on-surface placeholder:text-slate-400 outline-none focus:border-primary"
                  />
                </div>

                {/* Vehicle Number Plate */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-on-surface">
                    Vehicle Registration Number {vehicleType !== 'Bicycle' && <span className="text-primary">*</span>}
                  </label>
                  <input
                    type="text"
                    value={vehicleNumber}
                    onChange={(e) => {
                      setVehicleNumber(e.target.value.toUpperCase());
                      setVehicleError('');
                    }}
                    placeholder="KA 08 EJ 1234"
                    className="w-full bg-white border border-slate-200 rounded-xl p-3 text-xs font-mono font-bold text-on-surface outline-none focus:border-primary uppercase tracking-wider"
                  />
                </div>

                {/* DL Number Input */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-on-surface">
                    Driving Licence (DL) Number {vehicleType !== 'Bicycle' && <span className="text-primary">*</span>}
                  </label>
                  <input
                    type="text"
                    value={dlNumber}
                    onChange={(e) => {
                      setDlNumber(e.target.value.toUpperCase());
                      setVehicleError('');
                    }}
                    placeholder="e.g. KA08 20210001234"
                    className="w-full bg-white border border-slate-200 rounded-xl p-3 text-xs font-mono font-bold text-on-surface outline-none focus:border-primary uppercase tracking-wider"
                  />
                </div>

                {/* DL Document Upload */}
                <div className="space-y-1.5">
                  <DocumentUploadCard
                    title="Driving Licence (DL) Document"
                    subtitle={vehicleType === 'Bicycle' ? 'Front & Back scan/photo (Optional)' : 'Front & Back scan/photo (JPG/PNG/PDF)'}
                    documentType="dl"
                    riderPhone={phone}
                    onFileUploaded={(url) => {
                      setDlDocUrl(url);
                      setVehicleError('');
                    }}
                    required={vehicleType !== 'Bicycle'}
                  />
                </div>
              </div>

              {vehicleError && (
                <div className="flex items-center gap-2 bg-red-50 text-red-700 p-3 rounded-xl border border-red-200 text-xs font-semibold">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{vehicleError}</span>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleVehicleSubmit}
              className="w-full py-4 bg-primary text-white font-bold text-xs rounded-2xl shadow-lift hover:bg-primary/90 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Continue to Payout Details</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* STEP 4: PAYOUT SETTLEMENT & TAX (PAN) */}
        {step === 'payout' && (
          <div className="flex-1 flex flex-col justify-between max-w-sm mx-auto w-full py-4 animate-fade-in">
            <div>
              <div className="flex justify-between items-center mb-3">
                <button
                  type="button"
                  onClick={() => setStep('vehicle')}
                  className="w-9 h-9 rounded-full bg-white flex items-center justify-center border border-slate-200 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4 text-on-surface" />
                </button>
                <span className="text-xs font-bold text-secondary bg-slate-200/80 px-3 py-1 rounded-full">
                  Step 4 of 5: Payout Settlement
                </span>
              </div>

              <h1 className="text-xl font-black text-on-surface">Payout Settlement</h1>
              <p className="text-xs text-secondary mt-0.5">
                Enter your PAN number and choose your preferred earnings cashout method.
              </p>
              <div className="w-full h-1 bg-slate-200 rounded-full mt-3 overflow-hidden">
                <div className="h-full bg-primary rounded-full w-4/5" />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto no-scrollbar py-4 space-y-4">
              {/* ── PAN CARD DETAILS (OUTSIDE TOGGLE, MANDATORY, NO UPLOAD) ── */}
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-primary" />
                    <span>Permanent Account Number (PAN)</span>
                  </label>
                  <span className="text-[10px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                    Required for Tax
                  </span>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700">
                    PAN Card Number <span className="text-primary">*</span>
                  </label>
                  <input
                    type="text"
                    maxLength={10}
                    value={panNumber}
                    onChange={(e) => setPanNumber(e.target.value.toUpperCase().slice(0, 10))}
                    placeholder="e.g. ABCDE1234F"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-mono font-bold text-slate-900 outline-none focus:border-primary focus:bg-white uppercase tracking-wider"
                  />
                  <p className="text-[10px] text-slate-400">
                    10-character alphanumeric PAN for TDS compliance and weekly payout processing. No document upload required.
                  </p>
                </div>
              </div>

              {/* ── PAYOUT METHOD TOGGLE (UPI VS BANK) ── */}
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-black text-slate-900">
                    <CreditCard className="w-4 h-4 text-emerald-600" />
                    <span>Select Payout Method</span>
                  </div>
                  <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded-full">
                    Direct Settlement
                  </span>
                </div>

                {/* Tab switcher: UPI vs Bank */}
                <div className="flex bg-slate-100 p-1 rounded-xl gap-1">
                  <button
                    type="button"
                    onClick={() => setPayoutMode('UPI')}
                    className={`flex-1 py-2.5 text-center rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      payoutMode === 'UPI'
                        ? 'bg-white text-emerald-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    UPI ID (Instant)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPayoutMode('BANK')}
                    className={`flex-1 py-2.5 text-center rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      payoutMode === 'BANK'
                        ? 'bg-white text-emerald-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Bank Account
                  </button>
                </div>

                {payoutMode === 'UPI' ? (
                  <div className="space-y-2 pt-1">
                    <label className="text-[11px] font-bold text-slate-700">
                      UPI ID for Cashout <span className="text-emerald-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value.toLowerCase())}
                      placeholder="e.g. ravi@okaxis or 9876543210@upi"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-mono font-semibold text-slate-900 outline-none focus:border-emerald-600 focus:bg-white"
                    />
                    <p className="text-[10px] text-slate-400">
                      Deliveries and weekly bonuses are credited directly to this UPI ID.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3 pt-1">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-700">
                        Account Holder Name <span className="text-emerald-600">*</span>
                      </label>
                      <input
                        type="text"
                        value={bankAccountHolder}
                        onChange={(e) => setBankAccountHolder(e.target.value)}
                        placeholder="As shown in Bank Passbook"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold text-slate-900 outline-none focus:border-emerald-600 focus:bg-white"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-700">
                        Bank Account Number <span className="text-emerald-600">*</span>
                      </label>
                      <input
                        type="text"
                        value={bankAccountNo}
                        onChange={(e) => setBankAccountNo(e.target.value.replace(/[^0-9]/g, ''))}
                        placeholder="9 to 18 digits account number"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-mono font-bold text-slate-900 outline-none focus:border-emerald-600 focus:bg-white"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-700">
                        IFSC Code <span className="text-emerald-600">*</span>
                      </label>
                      <input
                        type="text"
                        maxLength={11}
                        value={bankIfsc}
                        onChange={(e) => setBankIfsc(e.target.value.toUpperCase())}
                        placeholder="e.g. SBIN0001234"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-mono font-bold text-slate-900 outline-none focus:border-emerald-600 focus:bg-white uppercase tracking-wider"
                      />
                    </div>

                    {/* Optional Bank Passbook / Cheque photo upload */}
                    <div className="space-y-1.5 pt-1">
                      <DocumentUploadCard
                        title="Bank Passbook / Cheque"
                        subtitle="Photo of passbook or cheque (Optional)"
                        documentType="bank"
                        riderPhone={phone}
                        onFileUploaded={(url) => setBankPassbookDocUrl(url)}
                      />
                    </div>

                    <p className="text-[10px] text-slate-400">
                      Direct NEFT/IMPS earnings settlement to your bank account.
                    </p>
                  </div>
                )}
              </div>

              {payoutError && (
                <div className="flex items-center gap-2 bg-red-50 text-red-700 p-3 rounded-xl border border-red-200 text-xs font-semibold">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{payoutError}</span>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handlePayoutSubmit}
              className="w-full py-4 bg-primary text-white font-bold text-xs rounded-2xl shadow-lift hover:bg-primary/90 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Proceed to Select Preferred Zone</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* STEP 5: SELECT YOUR PREFERRED OPERATING ZONE */}
        {step === 'zone' && (
          <div className="flex-1 flex flex-col justify-between max-w-sm mx-auto w-full py-4 animate-fade-in">
            <div>
              <div className="flex justify-between items-center mb-3">
                <button
                  type="button"
                  onClick={() => setStep('payout')}
                  className="w-9 h-9 rounded-full bg-white flex items-center justify-center border border-slate-200 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4 text-on-surface" />
                </button>
                <span className="text-xs font-bold text-secondary bg-slate-200/80 px-3 py-1 rounded-full">
                  Step 5 of 5: Select Preferred Zone
                </span>
              </div>

              <h1 className="text-xl font-black text-on-surface">Select Your Preferred Zone</h1>
              <p className="text-xs text-secondary mt-0.5">
                Choose the primary delivery zone where you want to accept orders.
              </p>
              <div className="w-full h-1 bg-slate-200 rounded-full mt-3 overflow-hidden">
                <div className="h-full bg-primary rounded-full w-full" />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto no-scrollbar py-4 space-y-3">
              {zones.length === 0 ? (
                <div className="p-8 text-center bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
                  <div className="w-8 h-8 rounded-full border-2 border-emerald-600 border-t-transparent animate-spin mx-auto" />
                  <p className="text-xs text-slate-500 font-medium">Loading live operating zones...</p>
                </div>
              ) : (
                zones.map((z) => {
                  const isSelected = selectedZoneId === z.id;
                  return (
                    <div
                      key={z.id}
                      onClick={() => setSelectedZoneId(z.id)}
                      className={`p-4 rounded-2xl border transition-all cursor-pointer relative overflow-hidden ${
                        isSelected
                          ? 'bg-primary/5 border-primary ring-1 ring-primary shadow-xs'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold ${
                              isSelected
                                ? 'bg-primary text-white'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            <MapPin className="w-5 h-5" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="text-sm font-black text-slate-900">{z.name}</h3>
                              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                                {z.demand === 'HIGH' ? '🔥 High Demand' : z.demand}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5">{z.radius} • Est. {z.estDailyEarnings}</p>
                          </div>
                        </div>

                        <div
                          className={`w-6 h-6 rounded-full flex items-center justify-center transition-all ${
                            isSelected
                              ? 'bg-primary text-white shadow-xs'
                              : 'border-2 border-slate-300'
                          }`}
                        >
                          {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}

              {/* Informative note */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-[11px] text-slate-600 leading-relaxed flex items-start gap-2">
                <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <span>
                  You can always switch your operating zone later from Rider Settings based on active order demand.
                </span>
              </div>

              {regError && (
                <div className="flex items-center gap-2 bg-red-50 text-red-700 p-3 rounded-xl border border-red-200 text-xs font-semibold">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{regError}</span>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleZoneSubmit}
              disabled={isSubmittingReg}
              className="w-full py-4 bg-gradient-to-r from-primary to-primary-container text-white font-bold text-xs rounded-2xl shadow-lift hover:opacity-95 active:scale-98 transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              <span>{isSubmittingReg ? 'Saving Registration...' : 'Submit Application for Approval'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* ── SCREEN: REGISTRATION SUCCESSFUL / WAITING FOR ADMIN VERIFICATION ── */}
        {(step === 'reg_waiting' || step === 'reg_success' || step === 'status') ? (
          <div className="flex-1 flex flex-col justify-between max-w-sm mx-auto w-full py-6 animate-fade-in">
            <div className="flex flex-col items-center text-center mt-3">
              {/* Radar pulse status icon */}
              <div className="relative w-20 h-20 mb-4 flex items-center justify-center">
                <div className="absolute inset-0 bg-amber-500/20 rounded-full animate-ping opacity-75" />
                <div className="relative z-10 w-16 h-16 bg-gradient-to-tr from-amber-500 to-amber-600 rounded-full flex items-center justify-center shadow-lg shadow-amber-500/30 text-white">
                  <Hourglass className="w-8 h-8 animate-pulse" />
                </div>
              </div>

              {/* Status Badge */}
              <div className="inline-flex items-center gap-1.5 bg-amber-50 text-amber-800 text-xs font-black uppercase px-4 py-1.5 rounded-full border border-amber-200 mb-3 shadow-2xs">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
                <span>Verification Pending</span>
              </div>

              <h1 className="text-2xl font-black text-slate-900 tracking-tight">
                Registration Submitted
              </h1>
              <p className="text-xs text-slate-500 mt-1.5 max-w-[290px] leading-relaxed">
                Your profile is currently under review by the Minnit Admin Team. You will receive an SMS update once your registration is approved.
              </p>
            </div>

            {/* Clean Verification Status Tracker Card (Row by Row) */}
            <div className="bg-white rounded-3xl p-5 shadow-soft border border-slate-200/90 my-auto text-left space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200/70 flex items-center justify-center text-amber-600">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-black text-slate-900 leading-none">Application Status</h3>
                    <p className="text-[10px] text-slate-400 mt-0.5">Live verification progress</p>
                  </div>
                </div>
                <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full">
                  Under Review
                </span>
              </div>

              <div className="space-y-2 pt-1">
                {/* 1. Selfie Uploaded */}
                <div className="flex items-center justify-between p-2.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-7 h-7 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 leading-tight">Selfie Uploaded</p>
                      <p className="text-[10px] text-slate-500">Live facial photo submitted</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md shrink-0">
                    Completed
                  </span>
                </div>

                {/* 2. Vehicle Details */}
                <div className="flex items-center justify-between p-2.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-7 h-7 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 leading-tight">Vehicle Details</p>
                      <p className="text-[10px] text-slate-500">Model & registration recorded</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md shrink-0">
                    Completed
                  </span>
                </div>

                {/* 3. KYC Documents */}
                <div className="flex items-center justify-between p-2.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-7 h-7 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 leading-tight">KYC Documents</p>
                      <p className="text-[10px] text-slate-500">Aadhaar & PAN entered</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md shrink-0">
                    Completed
                  </span>
                </div>

                {/* 4. Admin Review */}
                <div className="flex items-center justify-between p-2.5 rounded-2xl bg-amber-50 border border-amber-300/80 shadow-2xs">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-7 h-7 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 animate-pulse">
                      <Hourglass className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-amber-950 leading-tight">Admin Review</p>
                      <p className="text-[10px] text-amber-800">Verification in progress</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-black text-amber-800 bg-amber-100/90 border border-amber-300 px-2 py-0.5 rounded-md shrink-0 animate-pulse">
                    In Progress
                  </span>
                </div>
              </div>
            </div>

            {/* Explore Rider UI Action Button */}
            <div className="space-y-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  try {
                    sessionStorage.setItem('minnit_exploring_ui', 'true');
                    sessionStorage.setItem('minnit_start_tour_on_home', 'true');
                    localStorage.removeItem('minnit_active_shift_session');
                    localStorage.removeItem('snapit_online_status_v2');
                    localStorage.removeItem('snapit_active_order_v2');
                    localStorage.removeItem('snapit_incoming_order_v2');
                    localStorage.removeItem('snapit_earnings_v2');
                    localStorage.removeItem('snapit_orders_history_v2');
                    localStorage.removeItem('snapit_handled_orders_v2');
                    localStorage.removeItem('snapit_cancelled_orders_v2');
                    localStorage.removeItem('snapit_rider_break_v1');
                  } catch {}

                  setOnlineStatus(false);
                  updateRiderProfile({
                    isAuthenticated: true,
                    isVerified: false,
                    verificationStatus: 'PENDING',
                    walletBalance: 0,
                    totalDeliveries: 0,
                    riderId: '',
                    minnit_id: '',
                    minnitId: '',
                  });
                  startTour();
                  router.push('/');
                }}
                className="w-full py-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-sm rounded-2xl shadow-lift hover:opacity-95 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-emerald-200" />
                <span>Explore Rider UI</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <p className="text-[10px] text-slate-400 text-center leading-tight">
                Preview the delivery dashboard and features while awaiting admin activation.
              </p>

              <button
                type="button"
                onClick={() => {
                  handleStartFreshRegistration();
                  setStep('signin');
                }}
                className="w-full text-center text-xs font-bold text-slate-500 hover:text-slate-800 transition-colors pt-1 cursor-pointer"
              >
                Sign In with another Rider ID
              </button>
            </div>
          </div>
        ) : null}

        {/* ── SCREEN: APPROVED CONFIRMATION (REAL-TIME TRANSITION) ── */}
        {step === 'approved' && (
          <div className="flex-1 flex flex-col justify-between max-w-sm mx-auto w-full py-6 animate-scale-up">
            <div className="flex flex-col items-center text-center mt-3">
              {/* Celebration Icon */}
              <div className="relative w-20 h-20 mb-4 flex items-center justify-center">
                <div className="absolute inset-0 bg-emerald-500/20 rounded-full animate-ping opacity-75" />
                <div className="relative z-10 w-16 h-16 bg-gradient-to-tr from-emerald-600 to-teal-500 rounded-full flex items-center justify-center shadow-lg shadow-emerald-500/30 text-white">
                  <ShieldCheck className="w-8 h-8 stroke-[2.5]" />
                </div>
              </div>

              <div className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-800 text-[11px] font-black uppercase px-3.5 py-1 rounded-full border border-emerald-200 mb-2 shadow-2xs">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                <span>Account Verified</span>
              </div>

              <h1 className="text-2xl font-black text-slate-900 tracking-tight">
                You&apos;re Approved! 🎉
              </h1>
              <p className="text-xs text-slate-500 mt-1 max-w-[280px] leading-relaxed">
                Your Minnit Rider account has been successfully verified by the Minnit Admin Team.
              </p>
            </div>

            {/* Approved Account Card */}
            <div className="bg-white rounded-3xl p-6 shadow-soft border border-slate-200/90 my-auto text-center space-y-4">
              <div>
                <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                  Ready for Delivery Cockpit
                </p>
                <div className="mt-2 py-3.5 px-4 bg-emerald-50/90 rounded-2xl border-2 border-emerald-500/40 flex items-center justify-center shadow-inner">
                  <span className="text-3xl font-black font-mono tracking-widest text-emerald-700">
                    {registeredRiderId || rider.minnit_id || rider.minnitId || rider.riderId || 'MR-XXXXXX'}
                  </span>
                </div>
              </div>

              <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200/80 text-left space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <Lock className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Log In with Your Credentials</span>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  You can now log in using your <strong className="text-slate-900 font-bold">Minnit ID</strong> and your <strong className="text-slate-900 font-bold">4-digit MPIN</strong>.
                </p>
              </div>
            </div>

            {/* Action CTA: Continue to Login */}
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  try {
                    sessionStorage.setItem('minnit_first_login_after_approval', 'true');
                  } catch {}
                  setLoginRiderId(registeredRiderId || rider.minnit_id || rider.minnitId || rider.riderId || '');
                  setLoginMpin('');
                  setLoginError('');
                  setStep('signin');
                }}
                className="w-full py-4 bg-gradient-to-r from-primary to-primary-container hover:opacity-95 text-white font-black text-sm rounded-2xl shadow-lg shadow-primary/25 border border-primary ring-2 ring-primary/20 transition-all active:scale-98 flex items-center justify-center gap-2 cursor-pointer uppercase tracking-wider"
              >
                <span>Continue to Login</span>
                <ArrowRight className="w-4 h-4 stroke-[3]" />
              </button>

              <p className="text-[10px] text-center text-slate-400">
                Click above to proceed to the Minnit rider sign-in screen.
              </p>
            </div>
          </div>
        )}

        {/* ── SCREEN: REJECTED RIDER FLOW ── */}
        {step === 'rejected' && (
          <div className="flex-1 flex flex-col justify-between max-w-sm mx-auto w-full py-6 animate-fade-in">
            <div className="flex flex-col items-center text-center mt-3">
              <div className="w-16 h-16 rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 mb-4 shadow-sm">
                <XCircle className="w-8 h-8" />
              </div>

              <div className="inline-flex items-center gap-1.5 bg-rose-50 text-rose-700 text-[11px] font-black uppercase px-3.5 py-1 rounded-full border border-rose-200 mb-2">
                <span>Verification Not Approved</span>
              </div>

              <h1 className="text-xl font-black text-slate-900 tracking-tight">
                Application Not Approved
              </h1>
              <p className="text-xs text-slate-500 mt-1.5 max-w-[280px] leading-relaxed">
                Your Minnit Rider registration could not be approved at this time.
              </p>
            </div>

            <div className="bg-white rounded-3xl p-5 shadow-soft border border-slate-200/90 my-auto space-y-3.5">
              {rejectionReason && (
                <div className="bg-rose-50 rounded-2xl p-3 border border-rose-200 text-left">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-rose-500">Notice from Admin Team</p>
                  <p className="text-xs font-semibold text-rose-800 mt-0.5 leading-relaxed">{rejectionReason}</p>
                </div>
              )}

              <p className="text-xs text-slate-600 leading-relaxed">
                Please contact the Minnit Admin Support team for further assistance or to update your submitted identification documents.
              </p>

              <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200 text-xs space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-bold">Helpline:</span>
                  <a href="tel:+918000012345" className="text-slate-900 font-mono font-bold hover:underline">+91 80000 12345</a>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-bold">Support Email:</span>
                  <a href="mailto:riders@minnit.in" className="text-primary font-bold hover:underline">riders@minnit.in</a>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setLoginRiderId('');
                setLoginMpin('');
                setLoginError('');
                setStep('signin');
              }}
              className="w-full py-3.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition-all cursor-pointer"
            >
              Back to Sign In
            </button>
          </div>
        )}

        {/* FORGOT MPIN MODAL */}
        {showForgotModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
            <div className="bg-white rounded-3xl max-w-sm w-full p-5 shadow-2xl border border-slate-200 space-y-4 animate-scale-up relative">
              <button
                onClick={() => setShowForgotModal(false)}
                className="absolute top-4 right-4 w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 hover:bg-slate-200"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center">
                <HelpCircle className="w-6 h-6" />
              </div>

              <div>
                <h3 className="text-base font-black text-slate-900">Forgot your MPIN?</h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Direct SMS OTP reset will be configured soon. For now, please contact Minnit Rider Support to reset your MPIN.
                </p>
              </div>

              <div className="bg-slate-50 rounded-2xl p-3 border border-slate-200 text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-500 font-bold">Helpline:</span>
                  <span className="text-slate-900 font-mono font-bold">+91 80000 12345</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-bold">Support Email:</span>
                  <span className="text-primary font-bold">riders@minnit.in</span>
                </div>
              </div>

              <button
                onClick={() => setShowForgotModal(false)}
                className="w-full py-3 bg-slate-900 text-white font-bold text-xs rounded-xl hover:bg-slate-800 transition-all"
              >
                Got It
              </button>
            </div>
          </div>
        )}


      </div>
    </AppShell>
  );
}
