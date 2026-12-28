import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { GameEngine } from './game/engine';
import { GameRenderer } from './game/renderer';
import { GameScreen, SaveData, GrowthStage, ChickenGender, ChickenSkinId, BadgeItem, EmoteId, CombArmorType, DeathCause } from './game/types';
import { DeathMessage, pickDeathMessage } from './game/deathMessages';
import { loadSaveData, saveSaveData, clearSaveData } from './game/storage';
import { getSampleById } from './game/samples';
import { audio } from './game/audio';
import { LEVELS } from './game/levels';
import { getBadgesWithStatus, VALID_BADGE_IDS } from './game/quests';
import {
  incrementDailyChallengeProgress,
  normalizeDailyChallengesSave,
  getDailyChallengesWithStatus,
  DAILY_ALL_CLEAR_BONUS_COINS,
  recordCompletedDailyChallenges,
} from './game/dailyChallenges';
import { isValidCombArmor, UNLOCKABLE_COMB_ARMORS } from './game/combArmor';
import { EMOTES, getNewlyUnlockedEmotes, getUnlockedEmotes, isEmoteUnlocked } from './game/emotes';
import { BOBBY_PELLET_MAP, createInitialBobbyState, refreshBobbyRestock } from './game/bobby';
import type { BobbyPelletType } from './game/types';
import { GameHUD } from './components/GameHUD';
import { GameModals } from './components/GameModals';
import { TouchControls } from './components/TouchControls';
import { AdInterstitialModal, AdInterstitialRequest } from './components/AdInterstitialModal';
import { StorybookModal } from './components/StorybookModal';

import { onAuthStateChanged, signOut, applyActionCode, updateProfile, User } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { ArrowLeft, LogOut, Maximize2, Minimize2, X } from 'lucide-react';
import { auth, db, OperationType, handleFirestoreError } from './game/firebase';
import { AuthModal } from './components/AuthModal';
import { ProfileCustomizerModal } from './components/ProfileCustomizerModal';
import {
  UserProfileCustomization,
  DEFAULT_PROFILE_CUSTOMIZATION,
  sanitizeProfileCustomization,
} from './game/profile';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const rendererRef = useRef<GameRenderer | null>(null);
  const reqAnimRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(performance.now());
  const introProgressRef = useRef<number>(0);
  const endingProgressRef = useRef<number>(0);

  const [saveData, setSaveData] = useState<SaveData>(loadSaveData);
  const saveDataRef = useRef<SaveData>(saveData);
  saveDataRef.current = saveData;
  const [screen, setScreen] = useState<GameScreen>('MENU');
  const [activeLevelId, setActiveLevelId] = useState<number>(1);
  const [coinsEarned, setCoinsEarned] = useState<number>(0);
  const levelCoinsTrackedRef = useRef<number>(0);
  const [evolutionStage, setEvolutionStage] = useState<GrowthStage | null>(null);
  const [playerHealth, setPlayerHealth] = useState<number>(3);
  const [playerStage, setPlayerStage] = useState<GrowthStage>('baby');
  const [playerPoisonTimer, setPlayerPoisonTimer] = useState<number>(0);
  const [playerPoisonMaxDuration, setPlayerPoisonMaxDuration] = useState<number>(0);
  const [playerPoisonKind, setPlayerPoisonKind] = useState<'venom' | 'toxic_waste' | 'reptilian_venom'>('venom');
  const [emoteTrayOpen, setEmoteTrayOpen] = useState<boolean>(false);
  const [activePlayerEmote, setActivePlayerEmote] = useState<EmoteId | null>(null);
  const [playerOnRaft, setPlayerOnRaft] = useState<boolean>(false);
  const [activeHasShield, setActiveHasShield] = useState<boolean>(false);
  const [playerHasAxe, setPlayerHasAxe] = useState<boolean>(false);
  const [playerSelectedItem, setPlayerSelectedItem] = useState<'sword' | 'axe' | 'brush' | 'sampler'>('sword');
  // Refs to prevent redundant React state updates every animation frame
  const hudSyncRef = useRef({
    emote: null as EmoteId | null,
    onRaft: false,
    hasShield: false,
    hasAxe: false,
    selectedItem: 'sword' as 'sword' | 'axe' | 'brush' | 'sampler',
    poison: 0,
    poisonMax: 0,
    poisonKind: 'venom' as 'venom' | 'toxic_waste' | 'reptilian_venom',
  });
  const [showTouchControls, setShowTouchControls] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 1024;
  });
  const [hideMobileUI, setHideMobileUI] = useState<boolean>(false);
  const userToggledTouchRef = useRef<boolean>(false);
  const containerRef = useRef<HTMLElement | null>(null);

  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [immersiveFullscreen, setImmersiveFullscreen] = useState<boolean>(false);
  const [fullscreenTip, setFullscreenTip] = useState<string | null>(null);
  const fullscreenTipTimerRef = useRef<number | null>(null);
  const [activeAdRequest, setActiveAdRequest] = useState<AdInterstitialRequest | null>(null);
  const activeAdRef = useRef<AdInterstitialRequest | null>(null);
  activeAdRef.current = activeAdRequest;
  const adRequestSeqRef = useRef<number>(0);
  const lastAdAtRef = useRef<number>(0);

  // Firebase Authentication & Verification Gate
  // Note: user.reload() mutates auth.currentUser in-place, so we track isEmailVerified separately
  // to guarantee React re-renders and exits AuthModal immediately upon verification.
  const [currentUser, setCurrentUser] = useState<User | null>(() => auth.currentUser);
  const [isEmailVerified, setIsEmailVerified] = useState<boolean>(() => Boolean(auth.currentUser?.emailVerified));
  const [allowUnverifiedLocalPlay, setAllowUnverifiedLocalPlay] = useState<boolean>(false);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const syncedUidRef = useRef<string | null>(null);
  const hasGameAccess = Boolean(currentUser && (isEmailVerified || allowUnverifiedLocalPlay));
  const [hasPlayedMenuIntro, setHasPlayedMenuIntro] = useState<boolean>(false);
  const [isMenuIntroPlaying, setIsMenuIntroPlaying] = useState<boolean>(false);
  const [showProfileModal, setShowProfileModal] = useState<boolean>(false);
  const [lastDeathMessage, setLastDeathMessage] = useState<DeathMessage>(() => pickDeathMessage('generic'));
  const [restartLoadingKind, setRestartLoadingKind] = useState<'reincarnation' | 'restart' | 'retry' | 'replay' | 'respawn'>('reincarnation');
  // Smooth black fade & un-fade transition (Post-Boss -> Sam's Shop, and Level 45 completion -> Farmer Jed's Shed)
  const [blackFadePhase, setBlackFadePhase] = useState<'idle' | 'fading_out' | 'holding' | 'fading_in'>('idle');
  const [pendingPostBossNextLevel, setPendingPostBossNextLevel] = useState<number | null>(null);
  const [farmerAlreadyDefeatedFinale, setFarmerAlreadyDefeatedFinale] = useState<boolean>(false);
  const blackFadeTimersRef = useRef<number[]>([]);
  const blackFadeActiveRef = useRef<boolean>(false);
  const transitionToPostBossShopRef = useRef<(nextLvl: number) => void>(() => {});
  const transitionToFarmerJedShedRef = useRef<() => void>(() => {});
  const transitionToToBeContinuedRef = useRef<(alreadyDefeated?: boolean) => void>(() => {});

  useEffect(() => {
    return () => {
      blackFadeTimersRef.current.forEach(t => window.clearTimeout(t));
      blackFadeTimersRef.current = [];
    };
  }, []);

  // Trigger the cinematic opening intro + epic fanfare once upon entering Main Menu after login
  useEffect(() => {
    if (hasGameAccess && screen === 'MENU' && !hasPlayedMenuIntro) {
      setHasPlayedMenuIntro(true);
      setIsMenuIntroPlaying(true);
    }
  }, [hasGameAccess, screen, hasPlayedMenuIntro]);

  const syncUserProfile = useCallback(async (user: User) => {
    if (!user.emailVerified) return;
    if (syncedUidRef.current === user.uid) return;
    try {
      await user.getIdToken(true).catch(() => {});
      const userDocRef = doc(db, 'users', user.uid);
      const snap = await getDoc(userDocRef);
      if (snap.exists()) {
        const remote = snap.data();
        setSaveData(prev => {
          const mergedProfile = sanitizeProfileCustomization({
            displayName: typeof remote.displayName === 'string' && remote.displayName.trim().length > 0
              ? remote.displayName
              : (prev.displayName || user.displayName || ''),
            profileAvatarPixels: remote.profileAvatarPixels !== undefined ? remote.profileAvatarPixels : prev.profileAvatarPixels,
            profileNameStyle: remote.profileNameStyle !== undefined ? remote.profileNameStyle : prev.profileNameStyle,
            profileFrameStyle: remote.profileFrameStyle !== undefined ? remote.profileFrameStyle : prev.profileFrameStyle,
            profileTitle: remote.profileTitle !== undefined ? remote.profileTitle : prev.profileTitle,
            profileBio: remote.profileBio !== undefined ? remote.profileBio : prev.profileBio,
            profileBannerTheme: remote.profileBannerTheme !== undefined ? remote.profileBannerTheme : prev.profileBannerTheme,
          });
          const mergedSave: SaveData = {
            ...prev,
            ...mergedProfile,
            unlockedLevel: typeof remote.unlockedLevel === 'number'
              ? Math.max(prev.unlockedLevel, Math.max(1, Math.min(60, Math.round(remote.unlockedLevel))))
              : prev.unlockedLevel,
            totalCoins: typeof remote.totalCoins === 'number' ? remote.totalCoins : prev.totalCoins,
            gender: remote.gender === 'hen' ? 'hen' : (remote.gender === 'rooster' ? 'rooster' : prev.gender),
            armor: 'none',
            comb_armor: isValidCombArmor(remote.comb_armor) ? remote.comb_armor : prev.comb_armor,
            sword: remote.sword === 'iron' || remote.sword === 'netherite' ? 'iron' : (prev.sword === 'iron' ? 'iron' : 'none'),
            selectedSkin: remote.selectedSkin || prev.selectedSkin,
            unlockedArmors: [],
            unlockedCombArmors: Array.isArray(remote.unlockedCombArmors)
              ? Array.from(new Set(['copper_crest', ...remote.unlockedCombArmors.filter((c: unknown) => typeof c === 'string' && UNLOCKABLE_COMB_ARMORS.includes(c as Exclude<CombArmorType, 'none'>))])) as CombArmorType[]
              : prev.unlockedCombArmors,
            unlockedSwords: Array.isArray(remote.unlockedSwords) && (remote.unlockedSwords.includes('iron') || remote.unlockedSwords.includes('netherite'))
              ? ['iron']
              : prev.unlockedSwords,
            unlockedBadges: Array.isArray(remote.unlockedBadges)
              ? Array.from(new Set([...(prev.unlockedBadges || []), ...remote.unlockedBadges.filter((b: unknown) => typeof b === 'string')]))
                  .filter(b => VALID_BADGE_IDS.has(b))
              : (prev.unlockedBadges || []).filter(b => VALID_BADGE_IDS.has(b)),
            hasShield: remote.hasShield !== undefined ? Boolean(remote.hasShield) : prev.hasShield,
            hasAxe: remote.hasAxe !== undefined ? Boolean(remote.hasAxe) : prev.hasAxe,
            hasBrush: remote.hasBrush !== undefined ? Boolean(remote.hasBrush) : prev.hasBrush,
            hasSampler: remote.hasSampler !== undefined ? Boolean(remote.hasSampler) : prev.hasSampler,
            discoveredSamples: Array.isArray(remote.discoveredSamples)
              ? Array.from(new Set([...(prev.discoveredSamples || []), ...remote.discoveredSamples.filter((s: unknown) => typeof s === 'string')])).slice(0, 70)
              : prev.discoveredSamples,
            sampleInventory: (remote.sampleInventory && typeof remote.sampleInventory === 'object' && !Array.isArray(remote.sampleInventory))
              ? Object.fromEntries(
                  Object.entries(remote.sampleInventory as Record<string, unknown>)
                    .filter(([k, v]) => typeof k === 'string' && typeof v === 'number' && v > 0)
                    .slice(0, 70)
                    .map(([k, v]) => [k, Math.floor(v as number)])
                )
              : prev.sampleInventory,
            samplesSoldCount: typeof remote.samplesSoldCount === 'number'
              ? Math.max(prev.samplesSoldCount || 0, Math.floor(remote.samplesSoldCount))
              : prev.samplesSoldCount,
            hasCompletedGame: remote.hasCompletedGame !== undefined ? Boolean(remote.hasCompletedGame) : prev.hasCompletedGame,
          };
          saveSaveData(mergedSave);
          return mergedSave;
        });
      } else {
        // Write initial cloud profile
        await setDoc(userDocRef, {
          userId: user.uid,
          email: user.email || '',
          displayName: (user.displayName || '').slice(0, 140),
          profileAvatarPixels: DEFAULT_PROFILE_CUSTOMIZATION.profileAvatarPixels,
          profileNameStyle: DEFAULT_PROFILE_CUSTOMIZATION.profileNameStyle,
          profileFrameStyle: DEFAULT_PROFILE_CUSTOMIZATION.profileFrameStyle,
          profileTitle: DEFAULT_PROFILE_CUSTOMIZATION.profileTitle,
          profileBio: DEFAULT_PROFILE_CUSTOMIZATION.profileBio,
          profileBannerTheme: DEFAULT_PROFILE_CUSTOMIZATION.profileBannerTheme,
          unlockedLevel: 1,
          totalCoins: 0,
          gender: 'rooster',
          armor: 'none',
          comb_armor: 'none',
          unlockedCombArmors: ['copper_crest'],
          sword: 'none',
          selectedSkin: 'classic',
          hasShield: false,
          hasCompletedGame: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      }
      syncedUidRef.current = user.uid;
    } catch (err) {
      console.error('Failed to sync save with Firestore:', err);
    }
  }, []);

  // Listen to Firebase Auth state changes & handle any in-URL verification oobCode
  useEffect(() => {
    let active = true;

    const handlePossibleOobCode = async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const mode = params.get('mode');
        const oobCode = params.get('oobCode');
        if (mode === 'verifyEmail' && oobCode) {
          await applyActionCode(auth, oobCode);
          if (auth.currentUser) {
            await auth.currentUser.getIdToken(true).catch(() => {});
            await auth.currentUser.reload();
            if (active && auth.currentUser.emailVerified) {
              setCurrentUser(auth.currentUser);
              setIsEmailVerified(true);
              setAllowUnverifiedLocalPlay(false);
              setScreen('MENU');
              await syncUserProfile(auth.currentUser);
            }
          }
          const cleanUrl = window.location.pathname + window.location.hash;
          window.history.replaceState({}, document.title, cleanUrl);
        }
      } catch (err) {
        console.warn('Email verification link check:', err);
      }
    };

    void handlePossibleOobCode();

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!active) return;

      if (user && !user.emailVerified) {
        // Always refresh cached user state from server in case user verified before returning/reloading
        try {
          await user.getIdToken(true).catch(() => {});
          await user.reload();
        } catch {
          // Ignore network reload errors on initial boot
        }
      }

      if (!active) return;
      const verified = Boolean(user?.emailVerified);
      setCurrentUser(user);
      setIsEmailVerified(verified);
      setAuthLoading(false);

      if (user && verified) {
        setAllowUnverifiedLocalPlay(false);
        await syncUserProfile(user);
      } else {
        syncedUidRef.current = null;
        if (!user) {
          setAllowUnverifiedLocalPlay(false);
        }
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [syncUserProfile]);

  const handleAuthSuccess = useCallback(async (user: User) => {
    setCurrentUser(user);
    const verified = Boolean(user.emailVerified);
    setIsEmailVerified(verified);
    if (verified) {
      setAllowUnverifiedLocalPlay(false);
      setScreen('MENU');
      await syncUserProfile(user);
    }
  }, [syncUserProfile]);

  const handleLogOut = useCallback(async () => {
    try {
      await signOut(auth);
      syncedUidRef.current = null;
      setCurrentUser(null);
      setIsEmailVerified(false);
      setAllowUnverifiedLocalPlay(false);
      setHasPlayedMenuIntro(false);
      setIsMenuIntroPlaying(false);
      setShowProfileModal(false);
      audio.stopEpicIntroFanfare(0.15);
      setScreen('MENU');
    } catch (err) {
      console.error('Logout error:', err);
    }
  }, []);

  const resizeCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { alpha: false }) || canvas.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = false;
    }
    if (engineRef.current) {
      engineRef.current.resize(width, height);
    }
  }, []);

  const showTimedFullscreenTip = useCallback((msg: string) => {
    setFullscreenTip(msg);
    if (fullscreenTipTimerRef.current) {
      window.clearTimeout(fullscreenTipTimerRef.current);
    }
    fullscreenTipTimerRef.current = window.setTimeout(() => {
      setFullscreenTip(null);
    }, 5500);
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    audio.unlock();

    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
      mozFullScreenElement?: Element | null;
      mozCancelFullScreen?: () => Promise<void> | void;
    };
    const nativeFsElement = document.fullscreenElement || doc.webkitFullscreenElement || doc.mozFullScreenElement;
    const currentlyActive = Boolean(nativeFsElement || immersiveFullscreen || isFullscreen);

    if (currentlyActive) {
      if (nativeFsElement) {
        try {
          if (document.exitFullscreen) await document.exitFullscreen();
          else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
          else if (doc.mozCancelFullScreen) await doc.mozCancelFullScreen();
        } catch {
          // Ignore exit errors
        }
      }
      try {
        (window.screen?.orientation as { unlock?: () => void } | undefined)?.unlock?.();
      } catch {
        // Ignore orientation unlock errors
      }
      setImmersiveFullscreen(false);
      setIsFullscreen(false);
      setFullscreenTip(null);
      window.setTimeout(resizeCanvas, 60);
      return;
    }

    const targetEl = (containerRef.current || document.documentElement) as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
      mozRequestFullScreen?: () => Promise<void> | void;
      msRequestFullscreen?: () => Promise<void> | void;
    };

    let enteredNative = false;
    try {
      if (targetEl.requestFullscreen) {
        try {
          await targetEl.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
        } catch {
          await targetEl.requestFullscreen();
        }
        enteredNative = true;
      } else if (targetEl.webkitRequestFullscreen) {
        await targetEl.webkitRequestFullscreen();
        enteredNative = true;
      } else if (targetEl.mozRequestFullScreen) {
        await targetEl.mozRequestFullScreen();
        enteredNative = true;
      } else if (targetEl.msRequestFullscreen) {
        await targetEl.msRequestFullscreen();
        enteredNative = true;
      }
    } catch {
      enteredNative = false;
    }

    if (enteredNative) {
      setImmersiveFullscreen(false);
      setIsFullscreen(true);
      const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      if (isTouch) {
        try {
          await (window.screen?.orientation as { lock?: (mode: string) => Promise<void> } | undefined)?.lock?.('landscape');
        } catch {
          // Orientation lock is optional and unsupported on some devices
        }
      }
    } else {
      // iOS Safari / iOS Chrome fallback: native Fullscreen API is unavailable on iPhone
      setImmersiveFullscreen(true);
      setIsFullscreen(true);
      try {
        window.scrollTo(0, 1);
      } catch {
        // Ignore scroll errors
      }
      const nav = navigator as Navigator & { standalone?: boolean };
      const isStandalone = window.matchMedia?.('(display-mode: standalone)')?.matches || Boolean(nav.standalone);
      if (!isStandalone) {
        showTimedFullscreenTip('EXPANDED VIEW ACTIVE! ON IPHONE, TAP SHARE → ADD TO HOME SCREEN FOR EDGE-TO-EDGE FULLSCREEN.');
      }
    }

    window.setTimeout(resizeCanvas, 60);
    window.setTimeout(resizeCanvas, 260);
  }, [immersiveFullscreen, isFullscreen, resizeCanvas, showTimedFullscreenTip]);

  // Detect touch device & sync native fullscreen state
  useEffect(() => {
    const isMobileOrTouch = () =>
      'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 1024;

    const checkTouch = () => {
      if (!userToggledTouchRef.current && isMobileOrTouch()) {
        setShowTouchControls(true);
      }
    };
    checkTouch();

    const handleFirstTouch = () => {
      if (!userToggledTouchRef.current) {
        setShowTouchControls(true);
      }
    };

    const handleFullscreenChange = () => {
      const doc = document as Document & {
        webkitFullscreenElement?: Element | null;
        mozFullScreenElement?: Element | null;
      };
      const nativeActive = Boolean(document.fullscreenElement || doc.webkitFullscreenElement || doc.mozFullScreenElement);
      setIsFullscreen(nativeActive || immersiveFullscreen);
      window.setTimeout(resizeCanvas, 60);
    };

    const handleOrientation = () => {
      checkTouch();
      window.setTimeout(resizeCanvas, 80);
    };

    window.addEventListener('touchstart', handleFirstTouch, { passive: true });
    window.addEventListener('resize', handleOrientation);
    window.addEventListener('orientationchange', handleOrientation);
    window.screen?.orientation?.addEventListener?.('change', handleOrientation);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);

    return () => {
      window.removeEventListener('touchstart', handleFirstTouch);
      window.removeEventListener('resize', handleOrientation);
      window.removeEventListener('orientationchange', handleOrientation);
      window.screen?.orientation?.removeEventListener?.('change', handleOrientation);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
    };
  }, [immersiveFullscreen, resizeCanvas]);

  // Debounced localStorage + Firestore sync refs (keeps heavy JSON.stringify & network writes off the 60fps coin-pickup hot path)
  const pendingLocalSaveRef = useRef<SaveData | null>(null);
  const localSaveTimerRef = useRef<number | null>(null);
  const pendingFirestoreSaveRef = useRef<SaveData | null>(null);
  const firestoreSyncTimerRef = useRef<number | null>(null);

  const flushLocalSave = useCallback(() => {
    if (localSaveTimerRef.current !== null) {
      window.clearTimeout(localSaveTimerRef.current);
      localSaveTimerRef.current = null;
    }
    if (pendingLocalSaveRef.current) {
      const toFlush = pendingLocalSaveRef.current;
      pendingLocalSaveRef.current = null;
      saveSaveData(toFlush);
    }
  }, []);

  const flushFirestoreSave = useCallback((next: SaveData) => {
    if (!auth.currentUser || !auth.currentUser.emailVerified) return;
    const uid = auth.currentUser.uid;
    const safeArmor = 'none';
    const safeCombArmor = isValidCombArmor(next.comb_armor) ? next.comb_armor : 'none';
    const safeSword = next.sword === 'iron' ? 'iron' : 'none';
    const safeGender = next.gender === 'hen' ? 'hen' : 'rooster';
    const safeLevel = Math.max(1, Math.min(60, Math.round(Number(next.unlockedLevel) || 1)));
    const safeCoins = Math.max(0, Math.floor(Number(next.totalCoins) || 0));
    const safeUnlockedArmors: string[] = [];
    const safeUnlockedCombArmors = Array.from(
      new Set(['copper_crest', ...(next.unlockedCombArmors || []).filter(c => UNLOCKABLE_COMB_ARMORS.includes(c as Exclude<CombArmorType, 'none'>))])
    ).slice(0, 10);
    const safeUnlockedSwords = (next.unlockedSwords || []).includes('iron') || safeSword === 'iron' ? ['iron'] : [];
    const safeUnlockedBadges = Array.from(new Set((next.unlockedBadges || []).filter(b => typeof b === 'string' && VALID_BADGE_IDS.has(b))));
    const safeProfile = sanitizeProfileCustomization({
      displayName: next.displayName || auth.currentUser.displayName || '',
      profileAvatarPixels: next.profileAvatarPixels,
      profileNameStyle: next.profileNameStyle,
      profileFrameStyle: next.profileFrameStyle,
      profileTitle: next.profileTitle,
      profileBio: next.profileBio,
      profileBannerTheme: next.profileBannerTheme,
    });
    setDoc(doc(db, 'users', uid), {
      userId: uid,
      email: (auth.currentUser.email || '').slice(0, 256),
      displayName: safeProfile.displayName,
      profileAvatarPixels: safeProfile.profileAvatarPixels,
      profileNameStyle: safeProfile.profileNameStyle,
      profileFrameStyle: safeProfile.profileFrameStyle,
      profileTitle: safeProfile.profileTitle,
      profileBio: safeProfile.profileBio,
      profileBannerTheme: safeProfile.profileBannerTheme,
      unlockedLevel: safeLevel,
      totalCoins: safeCoins,
      gender: safeGender,
      armor: safeArmor,
      comb_armor: safeCombArmor,
      sword: safeSword,
      selectedSkin: String(next.selectedSkin || 'classic').slice(0, 64),
      unlockedArmors: safeUnlockedArmors,
      unlockedCombArmors: safeUnlockedCombArmors,
      unlockedSwords: safeUnlockedSwords,
      unlockedBadges: safeUnlockedBadges,
      hasShield: Boolean(next.hasShield),
      hasAxe: Boolean(next.hasAxe),
      hasBrush: Boolean(next.hasBrush),
      hasSampler: Boolean(next.hasSampler),
      discoveredSamples: Array.from(new Set((next.discoveredSamples || []).filter(s => typeof s === 'string' && s.length > 0 && s.length <= 32))).slice(0, 70),
      sampleInventory: Object.fromEntries(
        Object.entries(next.sampleInventory || {})
          .filter(([k, v]) => typeof k === 'string' && k.length > 0 && k.length <= 32 && typeof v === 'number' && v > 0)
          .slice(0, 70)
          .map(([k, v]) => [k, Math.min(999999, Math.floor(v))])
      ),
      samplesSoldCount: Math.max(0, Math.min(1000000, Math.floor(Number(next.samplesSoldCount) || 0))),
      hasCompletedGame: Boolean(next.hasCompletedGame),
      updatedAt: new Date().toISOString()
    }, { merge: true }).catch(err => console.error('Firestore save sync error:', err));
  }, []);

  useEffect(() => {
    const flushPending = () => {
      flushLocalSave();
      if (firestoreSyncTimerRef.current !== null) {
        window.clearTimeout(firestoreSyncTimerRef.current);
        firestoreSyncTimerRef.current = null;
      }
      if (pendingFirestoreSaveRef.current) {
        const toFlush = pendingFirestoreSaveRef.current;
        pendingFirestoreSaveRef.current = null;
        flushFirestoreSave(toFlush);
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') flushPending();
    };
    window.addEventListener('pagehide', flushPending);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('pagehide', flushPending);
      document.removeEventListener('visibilitychange', handleVisibility);
      flushPending();
      engineRef.current?.destroy();
    };
  }, [flushFirestoreSave, flushLocalSave]);

  // Update in-memory ref immediately and debounce both localStorage serialization and Firestore writes
  const updateSaveData = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSaveData(prev => {
      const rawNext = updater(prev);
      if (rawNext === prev) return prev;
      const dailyRec = recordCompletedDailyChallenges(
        rawNext.dailyChallenges,
        rawNext.dailyQuestCompletionCounts,
        rawNext.dailyQuestCompletedDates
      );
      const next: SaveData = dailyRec.changed
        ? {
            ...rawNext,
            dailyQuestCompletionCounts: dailyRec.counts,
            dailyQuestCompletedDates: dailyRec.dates,
          }
        : rawNext;
      saveDataRef.current = next;
      pendingLocalSaveRef.current = next;
      if (localSaveTimerRef.current !== null) {
        window.clearTimeout(localSaveTimerRef.current);
      }
      localSaveTimerRef.current = window.setTimeout(() => {
        localSaveTimerRef.current = null;
        if (pendingLocalSaveRef.current) {
          const payload = pendingLocalSaveRef.current;
          pendingLocalSaveRef.current = null;
          saveSaveData(payload);
        }
      }, 250);
      if (auth.currentUser && auth.currentUser.emailVerified) {
        pendingFirestoreSaveRef.current = next;
        if (firestoreSyncTimerRef.current !== null) {
          window.clearTimeout(firestoreSyncTimerRef.current);
        }
        firestoreSyncTimerRef.current = window.setTimeout(() => {
          firestoreSyncTimerRef.current = null;
          if (pendingFirestoreSaveRef.current) {
            const payload = pendingFirestoreSaveRef.current;
            pendingFirestoreSaveRef.current = null;
            flushFirestoreSave(payload);
          }
        }, 1200);
      }
      return next;
    });
  }, [flushFirestoreSave]);

  const recordEmoteUse = useCallback((emoteId: EmoteId) => {
    updateSaveData(prev => {
      const prevCounts = prev.emoteUseCounts || {};
      return {
        ...prev,
        emoteUseCounts: {
          ...prevCounts,
          [emoteId]: (prevCounts[emoteId] || 0) + 1,
        },
      };
    });
  }, [updateSaveData]);

  // Save custom Adventurer profile (pixel avatar, username, extra details & styles)
  const handleSaveProfile = useCallback(async (profile: UserProfileCustomization) => {
    if (!auth.currentUser) return;
    const sanitized = sanitizeProfileCustomization(profile);

    // Update local save state & localStorage immediately (single Firestore write below avoids double billing)
    setSaveData(prev => {
      const next: SaveData = {
        ...prev,
        ...sanitized,
      };
      saveSaveData(next);
      return next;
    });

    // Keep Firebase Auth displayName synchronized when user provides a username
    if (sanitized.displayName) {
      try {
        await updateProfile(auth.currentUser, { displayName: sanitized.displayName });
        setCurrentUser(auth.currentUser);
      } catch (err) {
        console.warn('Could not update Auth displayName:', err);
      }
    }

    // Explicitly persist to Firestore for email-verified accounts with structured error handling
    if (auth.currentUser.emailVerified) {
      const uid = auth.currentUser.uid;
      const path = `users/${uid}`;
      try {
        await setDoc(doc(db, 'users', uid), {
          userId: uid,
          email: (auth.currentUser.email || '').slice(0, 256),
          displayName: sanitized.displayName,
          profileAvatarPixels: sanitized.profileAvatarPixels,
          profileNameStyle: sanitized.profileNameStyle,
          profileFrameStyle: sanitized.profileFrameStyle,
          profileTitle: sanitized.profileTitle,
          profileBio: sanitized.profileBio,
          profileBannerTheme: sanitized.profileBannerTheme,
          updatedAt: new Date().toISOString(),
        }, { merge: true });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    }
  }, []);

  // Super Secret & Hero Badges Discovery Watcher
  const [foundBadge, setFoundBadge] = useState<BadgeItem | null>(null);
  const [stationaryJumps, setStationaryJumps] = useState(0);
  const [showUncoverButton, setShowUncoverButton] = useState(false);

  useEffect(() => {
    const badges = getBadgesWithStatus(saveData);
    const previouslyUnlocked = new Set(saveData.unlockedBadges || []);
    const newlyUnlocked = badges.find(b => b.unlocked && !previouslyUnlocked.has(b.id));

    if (newlyUnlocked) {
      setFoundBadge(newlyUnlocked);
      audio.playBadgeUnlock();
      updateSaveData(prev => ({
        ...prev,
        unlockedBadges: [...(prev.unlockedBadges || []), newlyUnlocked.id]
      }));
    }
  }, [saveData, updateSaveData]);

  // Initialize or update Background Music based on level
  const updateMusicForLevel = useCallback((levelId: number) => {
    const level = LEVELS.find(l => l.id === levelId);
    if (!level) return;
    if (levelId === 30 || level.cockatrice) {
      const cockatrice = engineRef.current?.level.cockatrice;
      const isBossNormalized = Boolean(
        cockatrice && cockatrice.state === 'defeated' &&
        ((cockatrice.defeatSubState === 'exploding_ashes' && (cockatrice.defeatTimer ?? 0) >= 0.55) ||
          cockatrice.defeatSubState === 'fly_away' ||
          cockatrice.defeatSubState === 'escaped')
      );
      if (isBossNormalized) {
        // "when we defeat the boss the music changes into the same music from level 1"
        audio.playMusic('coop', 1.2);
      } else {
        audio.playMusic('boss', 0.85);
      }
    } else if (levelId === 60 || level.reptilianBoss) {
      const rb = engineRef.current?.level.reptilianBoss;
      if (rb && rb.state === 'defeated') {
        audio.playMusic('victory', 1.1);
      } else if (rb && rb.activated) {
        audio.playMusic('reptilian_boss', 0.85);
      } else {
        audio.playMusic(level.theme, 0.95);
      }
    } else if (levelId === 6) {
      // "Dont change the level music at level 6 just make it the same"
      audio.playMusic('coop', 0.95);
    } else {
      audio.playMusic(level.theme, 0.95);
    }
  }, []);

  // Ref to always invoke the latest initLevelEngine cleanly for seamless adult-replay auto-advancing
  const initLevelEngineRef = useRef<(levelId: number) => void>(() => {});

  // Initialize Engine for Level
  const initLevelEngine = useCallback((levelId: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    levelCoinsTrackedRef.current = 0;

    if (!rendererRef.current) {
      rendererRef.current = new GameRenderer(canvas);
    }

    // Tear down any previous engine instance & flush pending local save before starting the new level
    engineRef.current?.destroy();
    flushLocalSave();

    setPlayerPoisonTimer(0);
    setPlayerPoisonMaxDuration(0);
    setPlayerPoisonKind('venom');
    hudSyncRef.current.poison = 0;
    hudSyncRef.current.poisonMax = 0;
    hudSyncRef.current.poisonKind = 'venom';

    const currentSave = { ...saveDataRef.current };
    const enteredWorld = LEVELS.find(l => l.id === levelId)?.world;
    if (enteredWorld && enteredWorld >= 1 && enteredWorld <= 10) {
      updateSaveData(prev => {
        const existing = prev.discoveredWorlds || [];
        if (existing.includes(enteredWorld)) return prev;
        return {
          ...prev,
          discoveredWorlds: [...existing, enteredWorld],
        };
      });
    }
    currentSave.armor = 'none';
    currentSave.unlockedArmors = [];
    // When starting a new run or entering level 1, only reset equipment if player is not an evolved chicken!
    const isEvolvedRevisit = (currentSave.unlockedLevel || 1) >= 10;
    if (levelId === 1 && !isEvolvedRevisit) {
      currentSave.sword = 'none';
      currentSave.hasShield = false;
    }

    // Levels 1-29 and 32+: no sword equipped. Level 30 uses the Iron Sword (delivered by Sam on first clear).
    if (levelId < 30 || levelId > 31) {
      currentSave.sword = 'none';
    }

    // In Level 30 before defeating the Cockatrice, player begins bare so Silkie Sam can fly in
    // and bestow the Royal Shield and forged Iron Sword!
    if (levelId === 30 && !currentSave.hasCompletedGame) {
      currentSave.preBossSword = 'none';
      currentSave.sword = 'none';
      currentSave.hasShield = false;
      updateSaveData(prev => ({
        ...prev,
        armor: 'none',
        sword: 'none',
        preBossSword: 'none',
        hasShield: false,
      }));
    }

    engineRef.current = new GameEngine(
      levelId,
      currentSave,
      canvas.width,
      canvas.height,
      {
        onStatsUpdate: (health, coins, stage, _armor, sword, hasShield) => {
          setPlayerHealth(health);
          setCoinsEarned(coins);
          setPlayerStage(stage);
          const coinDelta = coins > levelCoinsTrackedRef.current ? coins - levelCoinsTrackedRef.current : 0;
          if (coinDelta > 0) {
            levelCoinsTrackedRef.current = coins;
          }
          if (coinDelta > 0 || sword !== undefined || hasShield !== undefined) {
            const safeSword = sword === 'iron' ? 'iron' : (sword === 'none' ? 'none' : undefined);
            updateSaveData(prev => ({
              ...prev,
              armor: 'none',
              sword: safeSword !== undefined ? safeSword : prev.sword,
              unlockedSwords: safeSword === 'iron' ? ['iron'] : prev.unlockedSwords,
              hasShield: hasShield !== undefined ? hasShield : prev.hasShield,
              dailyChallenges:
                coinDelta > 0
                  ? incrementDailyChallengeProgress(prev.dailyChallenges, 'coins_collected', coinDelta)
                  : prev.dailyChallenges,
            }));
          }
        },
        onLevelClear: (completedLevelId, earnedCoins) => {
          flushLocalSave();
          updateSaveData(prev => {
            const nextLvl = Math.min(60, Math.max(prev.unlockedLevel, completedLevelId + 1));
            return {
              ...prev,
              unlockedLevel: nextLvl,
              totalCoins: prev.totalCoins + earnedCoins,
              hasCompletedGame: prev.hasCompletedGame || completedLevelId >= 30,
              hasFinishedEntireGame: prev.hasFinishedEntireGame || completedLevelId >= 60,
              armor: 'none',
              sword: engineRef.current?.swordType === 'iron' && completedLevelId === 30 ? 'iron' : 'none',
              hasShield: engineRef.current?.hasShield || (completedLevelId < 31 ? prev.hasShield : false),
              dailyChallenges: incrementDailyChallengeProgress(prev.dailyChallenges, 'levels_cleared', 1),
            };
          });
          setCoinsEarned(earnedCoins);

          // Route evolution milestones (9 -> 10 Juvenile, 19 -> 20 Adult) directly to EVOLUTION,
          // and all other cleared stages directly to LEVEL_CLEAR (no percentage loading modal)
          if (completedLevelId === 9) {
            setActiveLevelId(10);
            setEvolutionStage('juvenile');
            audio.playEvolution();
            setScreen('EVOLUTION');
          } else if (completedLevelId === 19) {
            setActiveLevelId(20);
            setEvolutionStage('adult');
            audio.playEvolution();
            setScreen('EVOLUTION');
          } else {
            setScreen('LEVEL_CLEAR');
          }
        },
        onEvolution: (stage) => {
          flushLocalSave();
          const nextLvl = Math.min(60, levelId + 1);
          const latestSave = saveDataRef.current;
          const isAdultPlayer = engineRef.current?.player.stage === 'adult' || (latestSave.unlockedLevel || 1) >= 20;
          const isSeamlessAdultReplay = Boolean(
            isAdultPlayer &&
            (latestSave.hasFinishedEntireGame ||
              (latestSave.hasCompletedGame &&
                ((latestSave.unlockedLevel || 1) >= 60 || levelId < (latestSave.unlockedLevel || 1))))
          );

          updateSaveData(prev => {
            return {
              ...prev,
              unlockedLevel: Math.max(prev.unlockedLevel, nextLvl),
              totalCoins: prev.totalCoins + (engineRef.current?.coinsEarnedThisLevel || 0),
              armor: 'none',
              sword: engineRef.current?.swordType === 'iron' && levelId === 30 ? 'iron' : 'none',
            };
          });

          if (isSeamlessAdultReplay && levelId < 60) {
            queueMicrotask(() => {
              initLevelEngineRef.current(nextLvl);
              setScreen('PLAYING');
            });
            return;
          }

          setActiveLevelId(nextLvl);
          setEvolutionStage(stage);
          audio.playEvolution();
          setScreen('EVOLUTION');
        },
        onGameOver: (cause?: DeathCause) => {
          const actualCause: DeathCause = cause || 'generic';
          if (actualCause !== 'generic') {
            updateSaveData(prev => {
              const seen = prev.deathCausesEncountered || [];
              if (seen.includes(actualCause)) return prev;
              return {
                ...prev,
                deathCausesEncountered: [...seen, actualCause],
              };
            });
          }
          setLastDeathMessage(pickDeathMessage(actualCause));
          setScreen('DEATH_LOADING');
        },
        onVictory: (earnedCoins) => {
          updateSaveData(prev => ({
            ...prev,
            unlockedLevel: Math.min(60, Math.max(prev.unlockedLevel, levelId === 45 ? 46 : levelId + 1)),
            totalCoins: prev.totalCoins + earnedCoins,
            hasCompletedGame: true,
            hasFinishedEntireGame: prev.hasFinishedEntireGame || levelId >= 60,
            dailyChallenges: incrementDailyChallengeProgress(prev.dailyChallenges, 'levels_cleared', 1),
          }));
          setCoinsEarned(earnedCoins);
          if (levelId >= 60) {
            if (saveDataRef.current.hasDefeatedFarmerBoss) {
              // Farmer Jed is already defeated — fade smoothly to black and display "THE END"
              transitionToToBeContinuedRef.current(true);
            } else {
              // First clear of all 60 levels -> fade to black and return to Farmer Jed's Shed (Level 1) for the rematch!
              transitionToFarmerJedShedRef.current();
            }
          } else {
            setScreen('LEVEL_CLEAR');
          }
        },
        onActionStat: (statType) => {
          updateSaveData(prev => {
            const currentStats = prev.stats || {};
            let nextDaily = prev.dailyChallenges;
            if (statType === 'levelsClearedWithoutDamage') {
              nextDaily = incrementDailyChallengeProgress(nextDaily, 'flawless_clears', 1);
            } else if (statType === 'projectilesDeflected') {
              nextDaily = incrementDailyChallengeProgress(nextDaily, 'projectiles_deflected', 1);
            }
            if (statType === 'lightningStrikes') {
              return {
                ...prev,
                dailyChallenges: nextDaily,
                lightningStrikeCount: (prev.lightningStrikeCount || 0) + 1,
              };
            }
            if (statType === 'visitedCoopEvolved') {
              return {
                ...prev,
                dailyChallenges: nextDaily,
                stats: {
                  ...currentStats,
                  visitedCoopEvolved: true
                }
              };
            }
            const currentVal = typeof currentStats[statType] === 'number'
              ? (currentStats[statType] as number)
              : 0;
            return {
              ...prev,
              dailyChallenges: nextDaily,
              stats: {
                ...currentStats,
                [statType]: currentVal + 1
              }
            };
          });
        },
        onSaveDataUpdate: (patch) => {
          updateSaveData(prev => {
            const prevChestCount = prev.openedChestIds?.length || 0;
            const nextChestCount = patch.openedChestIds ? patch.openedChestIds.length : prevChestCount;
            const chestsOpenedDelta = Math.max(0, nextChestCount - prevChestCount);
            return {
              ...prev,
              ...patch,
              dailyChallenges:
                chestsOpenedDelta > 0
                  ? incrementDailyChallengeProgress(prev.dailyChallenges, 'chests_opened', chestsOpenedDelta)
                  : prev.dailyChallenges,
            };
          });
        },
        onEnemyEncountered: (enemyId) => {
          updateSaveData(prev => {
            const current = prev.encounteredEnemies || [];
            if (current.includes(enemyId)) return prev;
            return {
              ...prev,
              encounteredEnemies: [...current, enemyId],
            };
          });
        },
        onEnemyDefeated: (enemyId) => {
          updateSaveData(prev => {
            const currentEncountered = prev.encounteredEnemies || [];
            const nextEncountered = currentEncountered.includes(enemyId)
              ? currentEncountered
              : [...currentEncountered, enemyId];
            const currentCounts = prev.enemyDefeatCounts || {};
            return {
              ...prev,
              encounteredEnemies: nextEncountered,
              enemyDefeatCounts: {
                ...currentCounts,
                [enemyId]: (currentCounts[enemyId] || 0) + 1,
              },
              dailyChallenges: incrementDailyChallengeProgress(prev.dailyChallenges, 'enemies_defeated', 1),
            };
          });
        },
        onFarmerBossDefeated: () => {
          transitionToToBeContinuedRef.current(false);
        },
        onStationaryJump: (count) => {
          setStationaryJumps(count);
          if (count >= 100) {
            setShowUncoverButton(true);
          }
        },
      }
    );

    setActiveLevelId(levelId);
    setStationaryJumps(0);
    setShowUncoverButton(false);
    setCoinsEarned(0);
    setPlayerHealth(engineRef.current.player.health);
    setPlayerStage(engineRef.current.player.stage);
    setPlayerOnRaft(Boolean(engineRef.current.player.onRaft));
    setActiveHasShield(Boolean(engineRef.current.hasShield));
    updateMusicForLevel(levelId);
  }, [updateSaveData, updateMusicForLevel, flushLocalSave]);

  initLevelEngineRef.current = initLevelEngine;

  const handleBestiarySoundPlayed = useCallback((soundKey: string) => {
    if (!soundKey) return;
    updateSaveData(prev => {
      const existing = prev.bestiarySoundsPlayed || [];
      if (existing.includes(soundKey)) return prev;
      return {
        ...prev,
        bestiarySoundsPlayed: [...existing, soundKey],
      };
    });
  }, [updateSaveData]);

  const pendingRestartActionRef = useRef<'level' | 'new_run' | 'respawn'>('level');

  // Execute a brand new run (invoked after heavenly reincarnation loading finishes)
  const executeStartNewRun = useCallback(() => {
    updateSaveData(prev => ({
      ...prev,
      armor: 'none',
      sword: 'none',
      hasShield: false,
      unlockedLevel: 1,
      hasCompletedGame: false,
      hasFinishedEntireGame: false,
      hasDefeatedFarmerBoss: false,
      hasBrush: false,
      collectedCoinIds: [],
      activatedCheckpointIds: [],
      openedChestIds: [],
      defeatedWorldEnemyIds: [],
      levelCoinsCollected: {},
      hasVisitedShop: false,
      hasSeenSamLevel1Joke: false,
      hasClaimedBossReward: false,
      hasClaimedReptilianReward: false,
      shopClosedUntil: Date.now() + 2 * 60 * 60 * 1000,
    }));
    setActiveLevelId(1);
    setScreen('INTRO_CINEMATIC');
    introProgressRef.current = 0;
    audio.stopMusic();
    audio.playEggCrack();
  }, [updateSaveData]);

  // Handle Starting a New Run: show heavenly "reincarnation processing..." loading screen first
  const handleStartNewRun = useCallback(() => {
    pendingRestartActionRef.current = 'new_run';
    setRestartLoadingKind('reincarnation');
    setScreen('RESTART_LOADING');
  }, []);

  // Handle Game Start
  const handleStartGame = useCallback((levelId = 1, watchIntro = false) => {
    updateSaveData(prev => ({
      ...prev,
      gamePlayCount: (prev.gamePlayCount || 0) + 1,
      ...(levelId === 1 && (prev.unlockedLevel || 1) < 10
        ? { armor: 'none' as const, sword: 'none' as const, hasShield: false }
        : {}),
    }));
    if (watchIntro && !saveData.hasSeenIntro) {
      setScreen('INTRO_CINEMATIC');
      introProgressRef.current = 0;
      audio.stopMusic();
      audio.playEggCrack();
      updateSaveData(prev => ({ 
        ...prev, 
        hasSeenIntro: true, 
        armor: 'none', 
        sword: 'none', 
        hasShield: false,
        hasCompletedGame: false,
        hasFinishedEntireGame: false,
        hasDefeatedFarmerBoss: false,
        hasBrush: false,
        collectedCoinIds: [],
        activatedCheckpointIds: [],
        openedChestIds: [],
        defeatedWorldEnemyIds: [],
        levelCoinsCollected: {},
        hasVisitedShop: false,
        hasSeenSamLevel1Joke: false,
        hasClaimedBossReward: false,
        hasClaimedReptilianReward: false,
      }));
    } else {
      setActiveLevelId(levelId);
      initLevelEngine(levelId);
      setScreen('PLAYING');
    }
  }, [saveData.hasSeenIntro, initLevelEngine, updateSaveData]);

  // Gender selection handler - immediately equips chosen gender in save data
  const handleSelectGender = useCallback((gender: ChickenGender) => {
    updateSaveData(prev => ({
      ...prev,
      gender,
    }));
    audio.playChest();
  }, [updateSaveData]);

  // Reusable smooth black fade-to-black -> switch scene -> un-fade transition
  const runBlackFadeTransition = useCallback((onAtBlack: () => void, onFadeInStart?: () => void) => {
    if (blackFadeActiveRef.current) return;
    blackFadeActiveRef.current = true;
    blackFadeTimersRef.current.forEach(t => window.clearTimeout(t));
    blackFadeTimersRef.current = [];

    setBlackFadePhase('fading_out');

    const t1 = window.setTimeout(() => {
      setBlackFadePhase('holding');
      onAtBlack();
    }, 620);

    const t2 = window.setTimeout(() => {
      setBlackFadePhase('fading_in');
      onFadeInStart?.();
    }, 880);

    const t3 = window.setTimeout(() => {
      setBlackFadePhase('idle');
      blackFadeActiveRef.current = false;
    }, 1680);

    blackFadeTimersRef.current = [t1, t2, t3];
  }, []);

  // Smoothly fade to solid black, open Sam's Shop, then smoothly un-fade once already inside the shop
  const transitionToPostBossShop = useCallback((nextLvl: number) => {
    runBlackFadeTransition(() => {
      setPendingPostBossNextLevel(nextLvl);
      setScreen('SHOP');
    });
  }, [runBlackFadeTransition]);

  transitionToPostBossShopRef.current = transitionToPostBossShop;

  // Smoothly fade to solid black, return to Farmer Jed's Shed (Level 1), then smoothly un-fade once back!
  const transitionToFarmerJedShed = useCallback(() => {
    runBlackFadeTransition(
      () => {
        setPendingPostBossNextLevel(null);
        initLevelEngineRef.current(1);
        if (engineRef.current) {
          engineRef.current.isPaused = true;
        }
        setScreen('PLAYING');
      },
      () => {
        if (engineRef.current) {
          engineRef.current.isPaused = false;
          engineRef.current.addFloatingText(
            "★ ALL 60 LEVELS COMPLETE! BACK AT FARMER JED'S SHED! ★",
            engineRef.current.player.x + engineRef.current.player.width / 2 + 60,
            engineRef.current.player.y - 34,
            '#fde047'
          );
        }
      }
    );
  }, [runBlackFadeTransition]);

  transitionToFarmerJedShedRef.current = transitionToFarmerJedShed;

  // Smoothly fade to solid black, show the "THE END" sign screen after defeating stronger Farmer Jed, then un-fade
  const transitionToToBeContinued = useCallback((alreadyDefeated: boolean = false) => {
    runBlackFadeTransition(() => {
      setPendingPostBossNextLevel(null);
      setFarmerAlreadyDefeatedFinale(alreadyDefeated);
      if (engineRef.current) {
        engineRef.current.isPaused = true;
      }
      setScreen('TO_BE_CONTINUED');
    });
  }, [runBlackFadeTransition]);

  transitionToToBeContinuedRef.current = transitionToToBeContinued;

  // Continue from Sam's Shop into the next level after the post-boss shop visit
  const handleContinueFromPostBossShop = useCallback(() => {
    const targetLvl = pendingPostBossNextLevel;
    setPendingPostBossNextLevel(null);
    if (!targetLvl) {
      setScreen('MENU');
      return;
    }
    const latestSave = saveDataRef.current;
    if (latestSave.hasFinishedEntireGame) {
      initLevelEngine(targetLvl);
      setScreen('PLAYING');
    } else {
      setActiveLevelId(targetLvl);
      setScreen('WORLD_LOADING');
    }
  }, [pendingPostBossNextLevel, initLevelEngine]);

  // Next level handler
  const handleNextLevel = useCallback(() => {
    const latestSave = saveDataRef.current;
    const isAdultPlayer = engineRef.current?.player.stage === 'adult' || (latestSave.unlockedLevel || 1) >= 20;
    const isSeamlessAdultReplay = Boolean(
      isAdultPlayer &&
      (latestSave.hasFinishedEntireGame ||
        (latestSave.hasCompletedGame &&
          ((latestSave.unlockedLevel || 1) >= 60 || activeLevelId < (latestSave.unlockedLevel || 1))))
    );

    // If clicking "CONTINUE ADVENTURE!" on the EVOLUTION screen, show the 1% -> 100% world loading screen first (unless adult replay)!
    if (screen === 'EVOLUTION') {
      if (isSeamlessAdultReplay) {
        initLevelEngine(activeLevelId);
        setScreen('PLAYING');
      } else {
        setScreen('WORLD_LOADING');
      }
      return;
    }

    const rawNextLvl = activeLevelId + 1;
    // If the Cockatrice boss (Level 30) was already defeated in this run, skip Level 30 unless the player presses New Run!
    const nextLvl = (rawNextLvl === 30 && latestSave.hasCompletedGame) ? 31 : rawNextLvl;

    // After defeating the Boss (Level 30) and heading to the next level (Level 31),
    // automatically fade to black -> enter Sam's Shop -> un-fade before entering Level 31!
    if (activeLevelId === 30 && nextLvl === 31) {
      transitionToPostBossShop(nextLvl);
      return;
    }

    if (nextLvl > 60) {
      if (latestSave.hasDefeatedFarmerBoss) {
        transitionToToBeContinued(true);
      } else {
        transitionToFarmerJedShed();
      }
    } else if (isSeamlessAdultReplay) {
      // Skip Evolution and Next World Loading screens when repeating as an adult!
      initLevelEngine(nextLvl);
      setScreen('PLAYING');
    } else if (nextLvl === 10) {
      setActiveLevelId(10);
      setEvolutionStage('juvenile');
      audio.playEvolution();
      setScreen('EVOLUTION');
    } else if (nextLvl === 20) {
      setActiveLevelId(20);
      setEvolutionStage('adult');
      audio.playEvolution();
      setScreen('EVOLUTION');
    } else {
      const currWorld = LEVELS.find(l => l.id === activeLevelId)?.world;
      const nextWorld = LEVELS.find(l => l.id === nextLvl)?.world;
      if (nextWorld && currWorld && nextWorld !== currWorld) {
        setActiveLevelId(nextLvl);
        setScreen('WORLD_LOADING');
      } else {
        initLevelEngine(nextLvl);
        setScreen('PLAYING');
      }
    }
  }, [screen, activeLevelId, initLevelEngine, transitionToPostBossShop, transitionToFarmerJedShed, transitionToToBeContinued]);

  const handleFinishWorldLoading = useCallback(() => {
    initLevelEngine(activeLevelId);
    setScreen('PLAYING');
  }, [activeLevelId, initLevelEngine]);

  // Finish death loading transition -> reveal Game Over modal
  const handleFinishDeathLoading = useCallback(() => {
    setScreen('GAME_OVER');
  }, []);

  // Finish heavenly reincarnation loading screen -> perform the requested restart
  const handleFinishRestartLoading = useCallback(() => {
    const action = pendingRestartActionRef.current;
    if (action === 'new_run') {
      executeStartNewRun();
    } else if (action === 'respawn' && activeLevelId === 30 && engineRef.current) {
      engineRef.current.respawnAtSamSpot();
      setScreen('PLAYING');
    } else if (action === 'respawn' && activeLevelId === 60 && engineRef.current?.level.reptilianBoss) {
      engineRef.current.respawnAtReptilianRealm();
      setScreen('PLAYING');
    } else {
      initLevelEngine(activeLevelId);
      setScreen('PLAYING');
    }
  }, [activeLevelId, executeStartNewRun, initLevelEngine]);

  // Explicit Restart Stage handler (Pause Menu "RESTART STAGE" / Quick Restart R) -> shows the updated restarting loading screen
  const handleRestartLevel = useCallback(() => {
    pendingRestartActionRef.current = 'level';
    setRestartLoadingKind('restart');
    setScreen('RESTART_LOADING');
  }, []);

  // Game Over Retry handler -> shows the updated restarting loading screen
  const handleRetryLevel = useCallback(() => {
    pendingRestartActionRef.current = 'level';
    setRestartLoadingKind('retry');
    setScreen('RESTART_LOADING');
  }, []);

  // Level Clear Replay handler -> shows the updated restarting loading screen
  const handleReplayLevel = useCallback(() => {
    pendingRestartActionRef.current = 'level';
    setRestartLoadingKind('replay');
    setScreen('RESTART_LOADING');
  }, []);

  // Respawn handler -> shows heavenly reincarnation loading screen (Level 30 returns to Sam's weapon spot; Level 60 returns straight to Reptilian's Realm with countdown!)
  const handleRespawn = useCallback(() => {
    const inReptilianRealm =
      activeLevelId === 60 &&
      Boolean(engineRef.current?.level.reptilianBoss?.activated) &&
      engineRef.current?.level.reptilianBoss?.state !== 'defeated';
    pendingRestartActionRef.current = activeLevelId === 30 || inReptilianRealm ? 'respawn' : 'level';
    setRestartLoadingKind('reincarnation');
    setScreen('RESTART_LOADING');
  }, [activeLevelId]);

  // Level select handler
  const handleSelectLevel = useCallback((lvlId: number) => {
    updateSaveData(prev => ({
      ...prev,
      gamePlayCount: (prev.gamePlayCount || 0) + 1,
    }));
    initLevelEngine(lvlId);
    setScreen('PLAYING');
  }, [initLevelEngine, updateSaveData]);

  // Bobby's Earnings: atomic pellet shop, bag consumption, payout, and 2-hour restock
  const handleCheckBobbyRestock = useCallback((): boolean => {
    const cur = saveDataRef.current.bobbyState || createInitialBobbyState();
    const res = refreshBobbyRestock(cur, Date.now());
    if (!res.restocked) return false;
    updateSaveData(prev => {
      const base = prev.bobbyState || createInitialBobbyState();
      const refreshed = refreshBobbyRestock(base, Date.now());
      if (!refreshed.restocked) return prev;
      return { ...prev, bobbyState: refreshed.state };
    });
    return true;
  }, [updateSaveData]);

  const handleBuyBobbyPellet = useCallback((
    type: BobbyPelletType,
    mode: 'one' | 'all'
  ): { bought: number; reason?: 'no_stock' | 'no_coins' } => {
    const spec = BOBBY_PELLET_MAP[type];
    const now = Date.now();
    const curSave = saveDataRef.current;
    const baseState = refreshBobbyRestock(curSave.bobbyState || createInitialBobbyState(now), now).state;
    const stockAvail = baseState.stock[type] || 0;
    if (stockAvail <= 0) return { bought: 0, reason: 'no_stock' };
    const maxAfford = Math.floor((curSave.totalCoins || 0) / spec.cost);
    if (maxAfford <= 0) return { bought: 0, reason: 'no_coins' };
    const qty = mode === 'all' ? Math.min(stockAvail, maxAfford) : 1;

    // Update ref synchronously so even blazing-fast rapid clicks never double-spend or go negative
    const nextCoins = curSave.totalCoins - qty * spec.cost;
    const nextBobby = {
      ...baseState,
      stock: { ...baseState.stock, [type]: Math.max(0, stockAvail - qty) },
      owned: { ...baseState.owned, [type]: (baseState.owned[type] || 0) + qty },
    };
    saveDataRef.current = { ...curSave, totalCoins: nextCoins, bobbyState: nextBobby };

    updateSaveData(prev => {
      const freshState = refreshBobbyRestock(prev.bobbyState || createInitialBobbyState(now), now).state;
      const freshStock = freshState.stock[type] || 0;
      const freshAfford = Math.floor((prev.totalCoins || 0) / spec.cost);
      const actualQty = mode === 'all' ? Math.min(freshStock, freshAfford) : (freshStock > 0 && freshAfford > 0 ? 1 : 0);
      if (actualQty <= 0) return prev;
      return {
        ...prev,
        totalCoins: prev.totalCoins - actualQty * spec.cost,
        bobbyState: {
          ...freshState,
          stock: { ...freshState.stock, [type]: Math.max(0, freshStock - actualQty) },
          owned: { ...freshState.owned, [type]: (freshState.owned[type] || 0) + actualQty },
        },
      };
    });
    return { bought: qty };
  }, [updateSaveData]);

  const handleConsumeOwnedBobbyPellet = useCallback((type: BobbyPelletType): boolean => {
    const now = Date.now();
    const curSave = saveDataRef.current;
    const baseState = refreshBobbyRestock(curSave.bobbyState || createInitialBobbyState(now), now).state;
    const owned = baseState.owned[type] || 0;
    if (owned <= 0) return false;

    const nextBobby = {
      ...baseState,
      owned: { ...baseState.owned, [type]: owned - 1 },
    };
    saveDataRef.current = { ...curSave, bobbyState: nextBobby };

    updateSaveData(prev => {
      const fresh = refreshBobbyRestock(prev.bobbyState || createInitialBobbyState(now), now).state;
      const freshOwned = fresh.owned[type] || 0;
      if (freshOwned <= 0) return prev;
      return {
        ...prev,
        bobbyState: {
          ...fresh,
          owned: { ...fresh.owned, [type]: freshOwned - 1 },
        },
      };
    });
    return true;
  }, [updateSaveData]);

  const handleAwardBobbyCoins = useCallback((type: BobbyPelletType, coins: number) => {
    const safeCoins = Math.max(0, Math.floor(coins));
    if (safeCoins <= 0) return;
    const now = Date.now();
    updateSaveData(prev => {
      const fresh = refreshBobbyRestock(prev.bobbyState || createInitialBobbyState(now), now).state;
      return {
        ...prev,
        totalCoins: prev.totalCoins + safeCoins,
        bobbyState: {
          ...fresh,
          totalFed: (fresh.totalFed || 0) + 1,
          totalEarned: (fresh.totalEarned || 0) + safeCoins,
        },
      };
    });
  }, [updateSaveData]);

  // Daily Challenge reward claim handlers (zero advertisements!)
  const handleClaimDailyChallenge = useCallback((challengeId: string, rewardCoins: number) => {
    let didClaim = false;
    updateSaveData(prev => {
      const normalized = normalizeDailyChallengesSave(prev.dailyChallenges);
      const summary = getDailyChallengesWithStatus(normalized);
      const target = summary.challenges.find(c => c.id === challengeId);
      if (!target || !target.completed || target.claimed) return prev;
      didClaim = true;
      return {
        ...prev,
        totalCoins: prev.totalCoins + rewardCoins,
        dailyChallenges: {
          ...normalized,
          claimedIds: [...normalized.claimedIds, challengeId],
        },
      };
    });
    if (didClaim) {
      audio.playCoin();
    }
  }, [updateSaveData]);

  const handleClaimDailyAllBonus = useCallback(() => {
    let didClaim = false;
    updateSaveData(prev => {
      const normalized = normalizeDailyChallengesSave(prev.dailyChallenges);
      const summary = getDailyChallengesWithStatus(normalized);
      if (!summary.canClaimAllBonus) return prev;
      didClaim = true;
      return {
        ...prev,
        totalCoins: prev.totalCoins + DAILY_ALL_CLEAR_BONUS_COINS,
        dailyChallenges: {
          ...normalized,
          bonusClaimed: true,
        },
      };
    });
    if (didClaim) {
      audio.playPowerUp();
    }
  }, [updateSaveData]);

  // Keep audio engine synced with persisted mute and volume settings without forcing unlock on boot
  useEffect(() => {
    audio.setSfxVolume(saveData.sfxVolume ?? 1);
    audio.setMusicVolume(saveData.musicVolume ?? 1);
    audio.setSoundEnabled(saveData.soundEnabled, false);
    audio.setMusicEnabled(saveData.musicEnabled, false);
  }, [saveData.sfxVolume, saveData.musicVolume, saveData.soundEnabled, saveData.musicEnabled]);

  // Audio toggles & master volume sliders
  const handleToggleSound = useCallback(() => {
    const next = !saveData.soundEnabled;
    const restoredVol = next && (saveData.sfxVolume ?? 1) <= 0 ? 0.7 : (saveData.sfxVolume ?? 1);
    audio.setSfxVolume(restoredVol);
    audio.setSoundEnabled(next, next);
    updateSaveData(prev => ({ ...prev, soundEnabled: next, sfxVolume: restoredVol }));
  }, [saveData.soundEnabled, saveData.sfxVolume, updateSaveData]);

  const handleToggleMusic = useCallback(() => {
    const next = !saveData.musicEnabled;
    const restoredVol = next && (saveData.musicVolume ?? 1) <= 0 ? 0.7 : (saveData.musicVolume ?? 1);
    audio.setMusicVolume(restoredVol);
    audio.setMusicEnabled(next, next);
    updateSaveData(prev => ({ ...prev, musicEnabled: next, musicVolume: restoredVol }));
  }, [saveData.musicEnabled, saveData.musicVolume, updateSaveData]);

  const handleSfxVolumeChange = useCallback((volume: number) => {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 1));
    const enabled = clamped > 0;
    audio.setSfxVolume(clamped);
    audio.setSoundEnabled(enabled, enabled);
    updateSaveData(prev => ({ ...prev, sfxVolume: clamped, soundEnabled: enabled }));
  }, [updateSaveData]);

  const handleMusicVolumeChange = useCallback((volume: number) => {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 1));
    const enabled = clamped > 0;
    audio.setMusicVolume(clamped);
    audio.setMusicEnabled(enabled, enabled);
    updateSaveData(prev => ({ ...prev, musicVolume: clamped, musicEnabled: enabled }));
  }, [updateSaveData]);

  const handleToggleGore = useCallback(() => {
    const next = !saveData.disableGore;
    engineRef.current?.setDisableGore(next);
    if (rendererRef.current) {
      rendererRef.current.disableGore = next;
    }
    updateSaveData(prev => ({ ...prev, disableGore: next }));
  }, [saveData.disableGore, updateSaveData]);

  const handleResetProgress = useCallback(() => {
    const reset = clearSaveData();
    setSaveData(reset);
    setActiveLevelId(1);
    setScreen('MENU');
  }, []);

  const handleClaimQuest = useCallback((questId: string, rewardCoins: number) => {
    audio.playCoin();
    updateSaveData(prev => ({
      ...prev,
      totalCoins: prev.totalCoins + rewardCoins,
      claimedQuests: {
        ...(prev.claimedQuests || {}),
        [questId]: true
      }
    }));
  }, [updateSaveData]);

  const handlePurchaseUpgrade = useCallback((
    cost: number,
    itemType: 'heart' | 'speed' | 'jump' | 'magnet' | 'revive' | 'lucky_corn' | 'iron_beak' | 'glider' | 'plumage' | 'armor' | 'sword' | 'shield',
    tierValue?: string
  ): boolean => {
    if (saveData.totalCoins < cost) return false;
    audio.playCoin();
    updateSaveData(prev => {
      const nextCoins = prev.totalCoins - cost;
      const nextUpgrades = { ...(prev.upgrades || {}) };
      let nextSword = prev.sword;
      let nextShield = prev.hasShield;

      if (itemType === 'heart') {
        nextUpgrades.extraHearts = (nextUpgrades.extraHearts || 0) + 1;
      } else if (itemType === 'speed') {
        nextUpgrades.speedBoost = (nextUpgrades.speedBoost || 0) + 1;
      } else if (itemType === 'jump') {
        nextUpgrades.jumpBoost = (nextUpgrades.jumpBoost || 0) + 1;
      } else if (itemType === 'magnet') {
        nextUpgrades.coinMagnet = true;
      } else if (itemType === 'revive') {
        nextUpgrades.reviveToken = true;
      } else if (itemType === 'lucky_corn') {
        nextUpgrades.luckyCorn = (nextUpgrades.luckyCorn || 0) + 1;
      } else if (itemType === 'iron_beak') {
        nextUpgrades.ironBeak = (nextUpgrades.ironBeak || 0) + 1;
      } else if (itemType === 'glider') {
        nextUpgrades.fluffyGlider = true;
      } else if (itemType === 'plumage') {
        nextUpgrades.goldenPlumage = true;
      } else if (itemType === 'sword' && tierValue === 'iron') {
        nextSword = 'iron';
      } else if (itemType === 'shield') {
        nextShield = true;
      }

      const nextUnlockedSwords = itemType === 'sword' && tierValue === 'iron'
        ? ['iron' as const]
        : (prev.unlockedSwords || []).filter(s => s === 'iron');

      const prevPurchases = prev.stats?.shopPurchases || 0;
      const nextPurchases = cost > 0 ? prevPurchases + 1 : prevPurchases;
      const newlyUnlocked = cost > 0 ? getNewlyUnlockedEmotes(prevPurchases, nextPurchases) : [];
      const nextUnlockedEmotes = Array.from(
        new Set([...(prev.unlockedEmotes || ['squawk']), ...newlyUnlocked.map(e => e.id)])
      ) as EmoteId[];
      if (newlyUnlocked.length > 0) {
        audio.playBadgeUnlock();
      }

      return {
        ...prev,
        totalCoins: nextCoins,
        upgrades: nextUpgrades,
        armor: 'none',
        unlockedArmors: [],
        sword: nextSword === 'iron' ? 'iron' : 'none',
        unlockedSwords: nextUnlockedSwords,
        hasShield: nextShield,
        unlockedEmotes: nextUnlockedEmotes,
        stats: {
          ...prev.stats,
          shopPurchases: nextPurchases,
        }
      };
    });
    return true;
  }, [saveData.totalCoins, updateSaveData]);

  const handleToggleShopStatus = useCallback(() => {
    updateSaveData(prev => {
      const isCurrentlyClosed = Boolean(prev.shopClosedUntil && Date.now() < prev.shopClosedUntil);
      return {
        ...prev,
        shopClosedUntil: isCurrentlyClosed ? 0 : Date.now() + 2 * 60 * 60 * 1000,
      };
    });
  }, [updateSaveData]);

  const handleMarkShopVisited = useCallback(() => {
    updateSaveData(prev => ({
      ...prev,
      hasVisitedShop: true
    }));
  }, [updateSaveData]);

  const handleClaimBossReward = useCallback(() => {
    updateSaveData(prev => {
      if (prev.hasClaimedBossReward) return prev;
      return {
        ...prev,
        totalCoins: prev.totalCoins + 1000,
        hasClaimedBossReward: true,
      };
    });
    audio.playPowerUp();
  }, [updateSaveData]);

  const handleClaimReptilianReward = useCallback(() => {
    updateSaveData(prev => {
      if (prev.hasClaimedReptilianReward) return prev;
      const currentUnlocked = (prev.unlockedSkins || ['classic']) as ChickenSkinId[];
      const nextUnlocked: ChickenSkinId[] = currentUnlocked.includes('chicken_nugget')
        ? currentUnlocked
        : [...currentUnlocked, 'chicken_nugget'];
      return {
        ...prev,
        totalCoins: prev.totalCoins + 1000,
        hasClaimedReptilianReward: true,
        unlockedSkins: nextUnlocked,
        selectedSkin: 'chicken_nugget',
      };
    });
    audio.playPowerUp();
  }, [updateSaveData]);

  const handleBuySkin = useCallback((skinId: string, cost: number): boolean => {
    if (saveData.totalCoins < cost) return false;
    audio.playCoin();
    updateSaveData(prev => {
      const currentUnlocked = (prev.unlockedSkins || ['classic']) as ChickenSkinId[];
      const typedSkin = skinId as ChickenSkinId;
      const nextUnlocked = currentUnlocked.includes(typedSkin) ? currentUnlocked : [...currentUnlocked, typedSkin];
      const prevPurchases = prev.stats?.shopPurchases || 0;
      const nextPurchases = prevPurchases + 1;
      const newlyUnlocked = getNewlyUnlockedEmotes(prevPurchases, nextPurchases);
      const nextUnlockedEmotes = Array.from(
        new Set([...(prev.unlockedEmotes || ['squawk']), ...newlyUnlocked.map(e => e.id)])
      ) as EmoteId[];
      if (newlyUnlocked.length > 0) {
        audio.playBadgeUnlock();
      }
      return {
        ...prev,
        totalCoins: prev.totalCoins - cost,
        unlockedSkins: nextUnlocked,
        selectedSkin: typedSkin,
        unlockedEmotes: nextUnlockedEmotes,
        stats: {
          ...prev.stats,
          shopPurchases: nextPurchases,
        }
      };
    });
    return true;
  }, [saveData.totalCoins, updateSaveData]);

  const handleEquipSkin = useCallback((skinId: string) => {
    audio.playCoin();
    updateSaveData(prev => ({
      ...prev,
      selectedSkin: skinId as ChickenSkinId
    }));
  }, [updateSaveData]);

  const handleUnlockSkin = useCallback((skinId: string, autoEquip = true) => {
    audio.playBadgeUnlock();
    updateSaveData(prev => {
      const currentUnlocked = (prev.unlockedSkins || ['classic']) as ChickenSkinId[];
      const typedSkin = skinId as ChickenSkinId;
      const nextUnlocked = currentUnlocked.includes(typedSkin) ? currentUnlocked : [...currentUnlocked, typedSkin];
      return {
        ...prev,
        unlockedSkins: nextUnlocked,
        selectedSkin: autoEquip ? typedSkin : prev.selectedSkin
      };
    });
  }, [updateSaveData]);

  const handleChangeDifficulty = useCallback((diff: 'easy' | 'normal' | 'hard') => {
    audio.playCoin();
    updateSaveData(prev => ({
      ...prev,
      difficulty: diff
    }));
    if (engineRef.current) {
      engineRef.current.setDifficulty(diff);
    }
  }, [updateSaveData]);

  const handleSellSamples = useCallback((sampleId: string | 'all'): number => {
    const curSave = saveDataRef.current;
    const inv = { ...(curSave.sampleInventory || {}) };
    let totalCoinsEarned = 0;
    let totalSoldItems = 0;

    if (sampleId === 'all') {
      for (const [id, rawQty] of Object.entries(inv)) {
        const qty = Math.max(0, Math.floor(Number(rawQty) || 0));
        if (qty <= 0) continue;
        const def = getSampleById(id);
        if (!def) continue;
        totalCoinsEarned += def.value * qty;
        totalSoldItems += qty;
        delete inv[id];
      }
    } else {
      const qty = Math.max(0, Math.floor(Number(inv[sampleId]) || 0));
      const def = getSampleById(sampleId);
      if (qty > 0 && def) {
        totalCoinsEarned = def.value * qty;
        totalSoldItems = qty;
        delete inv[sampleId];
      }
    }

    if (totalCoinsEarned > 0) {
      audio.playSampleSell();
      updateSaveData(prev => ({
        ...prev,
        totalCoins: prev.totalCoins + totalCoinsEarned,
        sampleInventory: inv,
        samplesSoldCount: (prev.samplesSoldCount || 0) + totalSoldItems,
      }));
    }
    return totalCoinsEarned;
  }, [updateSaveData]);

  const handleUnlockSampler = useCallback(() => {
    audio.playSamplerScan(2);
    updateSaveData(prev => ({
      ...prev,
      hasSampler: true,
    }));
  }, [updateSaveData]);

  // Centralized dynamic music manager:
  // Smoothly crossfades between biome-specific ambient tracks (menus, pause, shop, world transitions)
  // and full level/boss/victory scores based on the player's current biome and progression.
  useEffect(() => {
    if (screen === 'MENU') {
      if (!hasGameAccess || isMenuIntroPlaying) {
        // Keep background loop silent before login or while the epic intro fanfare plays
        audio.stopMusic(0.25);
        return;
      }
      // After the epic intro opens the main menu, swell into the heroic main menu overture!
      audio.playMusic('menu_epic', 1.05);
      return;
    }

    if (
      screen === 'PAUSED' ||
      screen === 'SETTINGS' ||
      screen === 'HOW_TO_PLAY' ||
      screen === 'LEVEL_SELECT' ||
      screen === 'GENDER_SELECT' ||
      screen === 'LEVEL_CLEAR' ||
      screen === 'QUESTS_BADGES' ||
      screen === 'SHOP' ||
      screen === 'BESTIARY' ||
      screen === 'SAMPLE_INDEX' ||
      screen === 'WORLD_LOADING' ||
      screen === 'RESTART_LOADING'
    ) {
      const contextLevelId = activeLevelId;
      const contextLevel = LEVELS.find(l => l.id === contextLevelId) || LEVELS[0];
      const isBossDefeatedInSession = Boolean(
        contextLevel.id === 30 && engineRef.current?.level.cockatrice?.state === 'defeated'
      );
      const isRestoredRealm = Boolean(saveData.hasCompletedGame || isBossDefeatedInSession);
      const fadeDuration = screen === 'WORLD_LOADING' ? 1.6 : screen === 'PAUSED' ? 0.95 : 1.3;
      audio.playBiomeAmbient(contextLevel.theme, isRestoredRealm, fadeDuration);
    } else if (screen === 'PLAYING') {
      updateMusicForLevel(activeLevelId);
    } else if (screen === 'ENDING_CINEMATIC' || screen === 'VICTORY' || screen === 'TO_BE_CONTINUED') {
      audio.playMusic('victory', 1.15);
    } else if (screen === 'INTRO_CINEMATIC' || screen === 'DEATH_LOADING') {
      audio.stopMusic(0.35);
    }
  }, [screen, activeLevelId, saveData.unlockedLevel, saveData.hasCompletedGame, updateMusicForLevel, hasGameAccess, isMenuIntroPlaying]);

  const triggerAdInterstitial = useCallback((
    reason: AdInterstitialRequest['reason'],
    title: string,
    subtitle: string
  ) => {
    const now = Date.now();
    if (activeAdRef.current || now - lastAdAtRef.current < 2500) return;
    lastAdAtRef.current = now;
    if (engineRef.current) {
      engineRef.current.isPaused = true;
      engineRef.current.setInput({ left: false, right: false, jump: false, attack: false, block: false, down: false });
    }
    setActiveAdRequest({
      id: ++adRequestSeqRef.current,
      reason,
      title,
      subtitle,
    });
  }, []);

  const handleCloseAdInterstitial = useCallback(() => {
    setActiveAdRequest(null);
    if (screen === 'PLAYING' && engineRef.current) {
      engineRef.current.isPaused = false;
      engineRef.current.player.invulnerableTimer = Math.max(engineRef.current.player.invulnerableTimer, 1.5);
    }
  }, [screen]);

  // Trigger interstitial ad only for mid-world achievements (never when moving to the next world or at the end of the game)
  useEffect(() => {
    if (screen === 'LEVEL_CLEAR') {
      const currLvl = LEVELS.find(l => l.id === activeLevelId);
      const nextLvl = LEVELS.find(l => l.id === activeLevelId + 1);
      const isWorldBoundaryOrGameEnd =
        activeLevelId >= 60 || !nextLvl || (currLvl && nextLvl.world !== currLvl.world);
      if (!isWorldBoundaryOrGameEnd) {
        triggerAdInterstitial(
          'achievement_level_clear',
          `Stage ${activeLevelId} Cleared!`,
          'Level completion achievement unlocked'
        );
      }
    } else if (screen === 'EVOLUTION') {
      triggerAdInterstitial(
        'achievement_evolution',
        'Chicken Evolved!',
        'Major growth milestone unlocked'
      );
    }
  }, [screen, activeLevelId, triggerAdInterstitial]);

  // Persistent refs so keyboard handlers never tear down & drop held keys when coins/saveData update
  const keysHeldRef = useRef<Set<string>>(new Set());
  const handleStartGameRef = useRef(handleStartGame);
  handleStartGameRef.current = handleStartGame;
  const handleRestartLevelRef = useRef(handleRestartLevel);
  handleRestartLevelRef.current = handleRestartLevel;

  // Robust keyboard controls listener using persistent keysHeldRef
  useEffect(() => {
    const keysHeld = keysHeldRef.current;

    // Immediately clear held keys & engine input whenever leaving active gameplay so pausing/menus never leave stuck movement
    if (screen !== 'PLAYING') {
      keysHeld.clear();
      engineRef.current?.setInput({ left: false, right: false, jump: false, attack: false, block: false, down: false });
    }

    const updateControlsFromKeys = () => {
      if (!engineRef.current || screen !== 'PLAYING' || activeAdRef.current) return;
      const left = keysHeld.has('keya') || keysHeld.has('arrowleft') || keysHeld.has('a');
      const right = keysHeld.has('keyd') || keysHeld.has('arrowright') || keysHeld.has('d');
      const jump = keysHeld.has('space') || keysHeld.has('keyw') || keysHeld.has('arrowup') || keysHeld.has('w') || keysHeld.has(' ');
      const attack = keysHeld.has('keyx') || keysHeld.has('keyk') || keysHeld.has('x') || keysHeld.has('k');
      const down = keysHeld.has('arrowdown') || keysHeld.has('keys') || keysHeld.has('s');
      const block = keysHeld.has('keyc') || keysHeld.has('c') || keysHeld.has('shiftleft') || keysHeld.has('shiftright') || keysHeld.has('shift') || down;

      engineRef.current.setInput({ left, right, jump, attack, block, down });
    };

    const isFormField = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      // Never intercept or preventDefault keys when Auth gate or ad modal is open, or user is typing in a form field
      if (!hasGameAccess || activeAdRef.current || isFormField(e.target)) {
        return;
      }

      const code = e.code.toLowerCase();
      const key = e.key.toLowerCase();

      // Intro continue key (only available once loading hits 100%)
      if (screen === 'INTRO_CINEMATIC') {
        if (introProgressRef.current >= 1.0 && (code === 'space' || code === 'enter' || code === 'escape' || key === ' ' || key === 'enter' || key === 'escape')) {
          e.preventDefault();
          handleStartGameRef.current(1, false);
        }
        return;
      }

      // Ending cutscene return key (only once return button is visible)
      if (screen === 'ENDING_CINEMATIC') {
        if (endingProgressRef.current >= 0.85 && (code === 'space' || code === 'enter' || code === 'escape' || key === ' ' || key === 'enter' || key === 'escape')) {
          e.preventDefault();
          setScreen('MENU');
        }
        return;
      }

      // "THE END" sign continue key -> returns to Main Menu
      if (screen === 'TO_BE_CONTINUED') {
        if (code === 'space' || code === 'enter' || key === ' ' || key === 'enter') {
          e.preventDefault();
          setPendingPostBossNextLevel(null);
          setScreen('MENU');
        }
        return;
      }

      if (code === 'escape' || key === 'escape' || code === 'keyp' || key === 'p') {
        e.preventDefault();
        if (screen === 'PLAYING') setScreen('PAUSED');
        else if (screen === 'PAUSED') setScreen('PLAYING');
        return;
      }

      if ((code === 'keyr' || key === 'r') && screen === 'PLAYING') {
        e.preventDefault();
        handleRestartLevelRef.current();
        return;
      }

      if (screen === 'PLAYING' && engineRef.current?.level.roostriaRocket?.state === 'inside_cockpit') {
        if (code === 'enter' || key === 'enter' || code === 'space' || key === ' ' || code === 'keyx' || key === 'x' || code === 'keyk' || key === 'k') {
          e.preventDefault();
          engineRef.current.pressRocketLaunchButton();
          return;
        }
      }

      if ((code === 'keye' || key === 'e') && screen === 'PLAYING') {
        e.preventDefault();
        const curSave = saveDataRef.current;
        if (!curSave.hasCompletedGame && curSave.shopClosedUntil && Date.now() < curSave.shopClosedUntil) {
          audio.playHurt();
          if (!curSave.pressedClosedShop) {
            updateSaveData(prev => prev.pressedClosedShop ? prev : { ...prev, pressedClosedShop: true });
          }
          return;
        }
        setScreen('SHOP');
        return;
      }

      if ((code === 'keyt' || key === 't') && screen === 'PLAYING') {
        e.preventDefault();
        setEmoteTrayOpen(prev => !prev);
        return;
      }

      if ((code === 'keyf' || key === 'f') && screen === 'PLAYING') {
        e.preventDefault();
        engineRef.current?.trySampleNearby();
        return;
      }

      if ((code === 'keyq' || key === 'q') && screen === 'PLAYING') {
        e.preventDefault();
        const eng = engineRef.current;
        if (eng) {
          const nextTool = eng.player.selectedItem === 'sampler' ? 'sword' : 'sampler';
          eng.selectInventoryItem(nextTool);
        }
        return;
      }

      if (screen === 'PLAYING' && ['1', '2', '3', '4', '5', '6'].includes(key)) {
        const emoteIndex = Number(key) - 1;
        const targetEmote = EMOTES[emoteIndex];
        if (targetEmote) {
          e.preventDefault();
          if (isEmoteUnlocked(targetEmote.id, saveDataRef.current)) {
            engineRef.current?.triggerEmote(targetEmote.id);
            setActivePlayerEmote(targetEmote.id);
            recordEmoteUse(targetEmote.id);
          } else {
            audio.playHurt();
          }
          return;
        }
      }

      if (screen === 'PLAYING') {
        if (
          code === 'keya' || code === 'arrowleft' || key === 'a' || key === 'arrowleft' ||
          code === 'keyd' || code === 'arrowright' || key === 'd' || key === 'arrowright' ||
          code === 'space' || code === 'keyw' || code === 'arrowup' || key === ' ' || key === 'w' || key === 'arrowup' ||
          code === 'keyx' || code === 'keyk' || key === 'x' || key === 'k' ||
          code === 'keyc' || code === 'arrowdown' || code === 'keys' || key === 'c' || key === 's' ||
          code === 'shiftleft' || code === 'shiftright' || key === 'shift'
        ) {
          e.preventDefault();
        }

        keysHeld.add(code);
        keysHeld.add(key);
        updateControlsFromKeys();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (!hasGameAccess || isFormField(e.target)) {
        return;
      }
      const code = e.code.toLowerCase();
      const key = e.key.toLowerCase();

      keysHeld.delete(code);
      keysHeld.delete(key);
      updateControlsFromKeys();
    };

    const handleBlur = () => {
      keysHeld.clear();
      if (engineRef.current) {
        engineRef.current.setInput({ left: false, right: false, jump: false, attack: false, block: false, down: false });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [screen, hasGameAccess, recordEmoteUse]);

  // Trigger an unlocked player pixel emote in the game world
  const handleTriggerEmote = useCallback((emoteId: EmoteId) => {
    if (screen !== 'PLAYING' || !engineRef.current) return;
    if (!isEmoteUnlocked(emoteId, saveData)) {
      audio.playHurt();
      return;
    }
    engineRef.current.triggerEmote(emoteId);
    setActivePlayerEmote(emoteId);
    recordEmoteUse(emoteId);
  }, [screen, saveData, recordEmoteUse]);

  // Touch controls input bridge
  const handleTouchInput = useCallback((controls: { left?: boolean; right?: boolean; jump?: boolean; attack?: boolean; block?: boolean; down?: boolean }) => {
    if (engineRef.current && screen === 'PLAYING' && !activeAdRef.current) {
      engineRef.current.setInput(controls);
    }
  }, [screen]);

  // Resize canvas according to container and visualViewport (handles mobile URL bar show/hide)
  useEffect(() => {
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    window.visualViewport?.addEventListener('resize', resizeCanvas);
    return () => {
      window.removeEventListener('resize', resizeCanvas);
      window.visualViewport?.removeEventListener('resize', resizeCanvas);
    };
  }, [resizeCanvas]);

  // Main Animation Loop — only runs on active canvas screens (0% idle CPU on menus/modals) and never restarts on coin/saveData updates
  useEffect(() => {
    const isCanvasActive =
      screen === 'PLAYING' || screen === 'INTRO_CINEMATIC' || screen === 'ENDING_CINEMATIC';
    if (!isCanvasActive) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    if (!rendererRef.current) {
      rendererRef.current = new GameRenderer(canvas);
    }
    const renderer = rendererRef.current;
    lastTimeRef.current = performance.now();

    const loop = (timestamp: number) => {
      const rawDt = lastTimeRef.current > 0 ? (timestamp - lastTimeRef.current) / 1000 : 0.016;
      const dt = Math.max(0.001, Math.min(rawDt, 0.05));
      lastTimeRef.current = timestamp;
      const curSave = saveDataRef.current;

      if (screen === 'INTRO_CINEMATIC') {
        introProgressRef.current = Math.min(1.0, introProgressRef.current + dt * 0.25);
        renderer.clear();
        renderer.renderEggIntro(
          introProgressRef.current,
          timestamp / 1000,
          curSave.gender || 'rooster',
          !!curSave.hasCompletedGame,
          curSave.selectedSkin || 'classic'
        );
      } else if (screen === 'ENDING_CINEMATIC') {
        endingProgressRef.current += dt * 0.15;
        renderer.clear();
        renderer.renderEndingCutscene(
          endingProgressRef.current,
          timestamp / 1000,
          curSave.gender || 'rooster',
          curSave.selectedSkin || 'classic',
          'none',
          'iron'
        );
      } else if (screen === 'PLAYING' && engineRef.current) {
        const engine = engineRef.current;
        engine.update(dt);

        const cockatrice = engine.level.cockatrice;
        const isBossNormalized = Boolean(
          cockatrice && cockatrice.state === 'defeated' &&
          ((cockatrice.defeatSubState === 'exploding_ashes' && (cockatrice.defeatTimer ?? 0) >= 0.55) ||
            cockatrice.defeatSubState === 'fly_away' ||
            cockatrice.defeatSubState === 'escaped')
        );
        // The sky turns from red back to normal right as the Cockatrice explodes into bright ashes!
        const isSkyBlue = engine.level.id === 30
          ? isBossNormalized
          : Boolean(curSave.hasCompletedGame);
        // Background animals cheer after defeating the Boss, then stop cheering once you advance on through the 2 new worlds (Desert Lands & Peckerin Coast)
        const shouldAnimalsCheer =
          isSkyBlue &&
          engine.level.world <= 6 &&
          (curSave.unlockedLevel || 1) < 36;
        renderer.disableGore = Boolean(curSave.disableGore);
        renderer.renderBackground(engine.level.theme, engine.camera, engine.time, engine.level.id, isSkyBlue, shouldAnimalsCheer);

        // World 8: Peckerin Coast Ocean Water, Underwater Kelp/Starfish & Swimming Sea Fish rendered BEFORE platforms & chests
        // so both the starting raft shore and the floating end treasure-chest land sit cleanly ABOVE the water!
        if (engine.level.theme === 'coast' && engine.level.waterStartX !== undefined && engine.level.waterLevelY !== undefined) {
          renderer.renderCoastalWater(
            engine.level.waterStartX,
            engine.level.waterLevelY,
            engine.level.worldWidth,
            engine.camera,
            engine.time
          );
          if (engine.level.seaFish) {
            renderer.renderSeaFish(engine.level.seaFish, engine.camera, engine.time);
          }
          if (engine.level.seafloorCrabs && engine.level.seafloorCrabs.length > 0) {
            renderer.renderSeafloorCrabs(engine.level.seafloorCrabs, engine.camera, engine.time);
          }
        }

        // World 9: The Swamp Lands murky bayou water, swimming swamp fish, water plants & resting mudbank islands
        if (engine.level.theme === 'swamp' && engine.level.waterStartX !== undefined && engine.level.waterLevelY !== undefined) {
          renderer.renderSwampWater(
            engine.level.waterStartX,
            engine.level.waterLevelY,
            engine.level.worldWidth,
            engine.camera,
            engine.time
          );
          if (engine.level.seaFish) {
            renderer.renderSeaFish(engine.level.seaFish, engine.camera, engine.time, true);
          }
          if (engine.level.swampPlants) {
            renderer.renderSwampPlants(engine.level.swampPlants, engine.camera, engine.time, 'water');
          }
          if (engine.level.swampIslands) {
            renderer.renderSwampIslands(engine.level.swampIslands, engine.camera, engine.time);
          }
          if (engine.level.swampPlants) {
            renderer.renderSwampPlants(engine.level.swampPlants, engine.camera, engine.time, 'back');
          }
          if (engine.level.swampFrogs) {
            renderer.renderSwampFrogs(engine.level.swampFrogs, engine.camera, engine.time);
          }
          if (engine.level.swampBugs) {
            renderer.renderSwampBugs(engine.level.swampBugs, engine.camera, engine.time);
          }
        }

        // Starting Chicken Coop: ONLY appears on Level 1, and never floats (firmly on ground platform)
        if (engine.level.id === 1) {
          renderer.renderStartingCoop(engine.level.spawnPoint, engine.camera, engine.time, engine.level.platforms, engine.player);
        }

        // Platforms
        engine.level.platforms.forEach(p => renderer.renderPlatform(p, engine.camera, engine.level.enemies, engine.level.theme, isSkyBlue));

        // Interactive swinging farm gates inside fence gaps (react when chicken walks/jumps through!)
        renderer.renderFenceGates(engine.level.platforms, engine.player, engine.camera, engine.time);

        // Spikes Obstacles
        if (engine.level.spikes) {
          renderer.renderSpikes(engine.level.spikes, engine.camera);
        }

        // World 7 Prickly Desert Cactuses (Saguaro, Prickly Pear & Golden Barrel)
        if (engine.level.cacti) {
          renderer.renderDesertCacti(engine.level.cacti, engine.camera, engine.time);
        }

        // Checkpoints: firmly planted on the floating land (never floating in air!)
        engine.level.checkpoints.forEach(cp => renderer.renderCheckpoint(cp, engine.camera, engine.time, engine.level.platforms));

        // Level 1 Archaeology Digging Brush Pickup
        if (engine.level.brushPickup) {
          renderer.renderBrushPickup(engine.level.brushPickup, engine.camera, engine.time);
        }

        // Treasure Chests & Buried Dig Mounds (non-rock chests rendered here)
        engine.level.chests.forEach(chest => {
          if (!chest.isRockChest) {
            renderer.renderChest(chest, engine.camera, engine.time, engine.level.theme);
          }
        });

        // Hazards
        if (engine.level.volcanoes) {
          engine.level.volcanoes.forEach(v => renderer.renderVolcano(v, engine.camera));
        }
        if (engine.level.boulders) {
          engine.level.boulders.forEach(b => renderer.renderBoulder(b, engine.camera, engine.level.theme));
        }
        if (engine.level.thunderclouds) {
          engine.level.thunderclouds.forEach(th => renderer.renderThundercloud(th, engine.camera, engine.time));
        }

        // Coins
        engine.level.coins.forEach(c => renderer.renderCoin(c, engine.camera, engine.time));

        // Blood splats (red for enemies, greenish-yellow for Zlorps; fade after 5s; hidden when gore removed)
        if (!curSave.disableGore && engine.bloodSplats.length > 0) {
          renderer.renderBloodSplats(engine.bloodSplats, engine.camera, engine.time);
        }

        // Enemies (biome-authentic coat variants; Level 30 Cockatrice lair enemies appear infected in red & black)
        if (engine.level.enemies) {
          engine.level.enemies.forEach(e => renderer.renderEnemy(e, engine.camera, engine.level.theme, engine.level.id));
        }

        // World 10: Toxic Fume Geysers, Collectible Space Sample Nodes, Zlorps & Toxic Slime Balls
        if (engine.level.geysers && engine.level.geysers.length > 0) {
          renderer.renderGeysers(engine.level.geysers, engine.camera, engine.time);
        }
        if (engine.level.sampleNodes && engine.level.sampleNodes.length > 0) {
          renderer.renderSampleNodes(engine.level.sampleNodes, engine.camera, engine.player, engine.time);
        }
        if (engine.level.zlorps && engine.level.zlorps.length > 0) {
          renderer.renderZlorps(engine.level.zlorps, engine.camera, engine.time);
          renderer.renderZlorpSlimeBalls(engine.level.zlorps, engine.camera, engine.time);
        }

        // World 8: Coastal Axe Stump, Choppable Trees, Wood Logs, Sea Rocks, Sharks & Wooden Raft
        if (engine.level.axeStump) {
          renderer.renderAxeStump(engine.level.axeStump, engine.camera, engine.time);
        }
        if (engine.level.choppableTrees) {
          const needsPaddleStumps = Boolean(
            (engine.level.paddleStumpsTarget || 0) > 0 && !engine.player.hasPaddle
          );
          renderer.renderChoppableTrees(engine.level.choppableTrees, engine.camera, engine.time, needsPaddleStumps);
        }
        if (engine.level.woodLogs) {
          renderer.renderWoodLogs(engine.level.woodLogs, engine.camera, engine.time);
        }
        if (engine.level.seaRocks && engine.level.waterLevelY !== undefined) {
          renderer.renderSeaRocks(engine.level.seaRocks, engine.level.waterLevelY, engine.camera, engine.time);
        }
        // Peckerin Coast Sea Rock Chests perched directly on top of jagged sea rocks!
        engine.level.chests.forEach(chest => {
          if (chest.isRockChest) {
            if (chest.opened && chest.rockId && engine.level.seaRocks) {
              const hostRock = engine.level.seaRocks.find(r => r.id === chest.rockId);
              if (hostRock && (hostRock.crumbling || hostRock.destroyed)) return;
            }
            renderer.renderChest(chest, engine.camera, engine.time, engine.level.theme);
          }
        });
        if (engine.level.sharks) {
          renderer.renderSeaSharks(engine.level.sharks, engine.camera, engine.time);
        }
        if (engine.level.swampReptiles) {
          renderer.renderSwampReptiles(engine.level.swampReptiles, engine.camera, engine.time);
        }
        if (engine.level.raft) {
          renderer.renderCoastalRaft(
            engine.level.raft,
            engine.player.woodCount || 0,
            engine.player.woodTarget || engine.level.woodTarget || 3,
            engine.camera,
            engine.time,
            {
              hasPaddle: Boolean(engine.player.hasPaddle),
              stumpsChopped: engine.player.paddleStumpsChopped || 0,
              stumpsTarget: engine.player.paddleStumpsTarget || engine.level.paddleStumpsTarget || 0,
            }
          );
        }

        // Mini-Boss: Old Farmer Jed (Level 1 baby peck encounter & adult rematch)
        if (engine.level.farmer) {
          renderer.renderFarmer(engine.level.farmer, engine.camera, engine.time);
        }

        // Player Chick with sword, crouch tuck, held axe, and equipped appearance skin
        renderer.renderPlayer(engine.player, engine.camera, engine.time, 'none', engine.swordType, {
          skin: curSave.selectedSkin || 'classic',
          combArmor: 'none',
        });

        // World 7: Swooping Desert Falcons & Shield-Snatch Cutscene
        if (engine.level.falcons) {
          renderer.renderDesertFalcons(engine.level.falcons, engine.camera, engine.time);
        }
        if (engine.shieldSnatchCutscene && engine.shieldSnatchCutscene.active) {
          renderer.renderShieldSnatchCutscene(engine.shieldSnatchCutscene, engine.camera, engine.time);
        }

        // World 8: Innocent Coastal Seagulls soaring, catching fish & resting on the raft
        if (engine.level.seagulls) {
          renderer.renderCoastalSeagulls(engine.level.seagulls, engine.camera, engine.time);
        }

        // The Ancient Cockatrice Boss Fight!
        if (engine.level.cockatrice) {
          renderer.renderCockatrice(engine.level.cockatrice, engine.camera, engine.time);
          if (engine.level.cockatrice.fireProjectiles) {
            renderer.renderBossFireProjectiles(engine.level.cockatrice.fireProjectiles, engine.camera, engine.time);
          }
          renderer.renderInfernoFlame(engine.level.cockatrice, engine.player, engine.camera, engine.time);
          renderer.renderBossIntro(engine.level.cockatrice, engine.time);
          renderer.renderBossDialogue(engine.level.cockatrice, engine.camera, engine.player);
          renderer.renderBossCountdown(engine.level.cockatrice, engine.time);
        }

        // Local Friend: Silkie Sam delivering Royal Shield in Level 30
        if (engine.level.silkieSam) {
          renderer.renderSilkieSam(engine.level.silkieSam, engine.camera, engine.time, engine.player);
        }

        // World 10: Alien Wasteland Trees, Sci-Fi Structures, Landed Rocket & Exit Beacon
        if (engine.level.wastelandStructures) {
          renderer.renderWastelandStructures(engine.level.wastelandStructures, engine.camera, engine.time);
        }
        if (engine.level.wastelandTrees) {
          renderer.renderWastelandTrees(engine.level.wastelandTrees, engine.camera, engine.time);
        }
        if (engine.level.hasLandedRocket) {
          renderer.renderLandedRocket(135, 440, engine.camera, engine.time);
        }
        if (engine.level.theme === 'wasteland') {
          renderer.renderWastelandExitBeacon(engine.level.exitPoint, engine.camera, engine.time);
        }
        // Stage 60 Boss Realm: The Reptilian & Tiny Space Lizards
        if (engine.level.reptilianBoss) {
          renderer.renderReptilianBossRealm(engine.level.reptilianBoss, engine.camera, engine.time);
        }
        if (engine.level.spaceLizards && engine.level.spaceLizards.length > 0) {
          renderer.renderSpaceLizards(engine.level.spaceLizards, engine.camera, engine.time);
        }
        if (engine.level.reptilianBoss) {
          renderer.renderReptilianBoss(engine.level.reptilianBoss, engine.camera, engine.time);
        }

        // World 10: The Roostria Planet Rocket & 5 Missing Collectible Pieces
        if (engine.level.rocketPieces) {
          renderer.renderRocketPieces(engine.level.rocketPieces, engine.camera, engine.time);
        }
        if (engine.level.roostriaRocket) {
          const rPieces = engine.level.rocketPieces || [];
          const rCollected = rPieces.filter(p => p.collected).length;
          renderer.renderRoostriaRocket(
            engine.level.roostriaRocket,
            rCollected,
            rPieces.length,
            engine.player.x + engine.player.width / 2,
            engine.camera,
            engine.time
          );
          renderer.renderRoostriaHudPill(engine.level.roostriaRocket, rCollected, rPieces.length);
        }

        // Biome-specific ambient atmospheric effects (pollen, fireflies, arctic glints, embers/petals, desert sand, coastal spray, alien spores)
        renderer.renderBiomeAmbientEffects(engine.level.theme, engine.camera, engine.time, isSkyBlue);

        // Particles & Floating Text
        renderer.renderParticles(engine.particles, engine.camera);
        renderer.renderFloatingTexts(engine.floatingTexts, engine.camera);

        // World 10: Fullscreen Rocket Cockpit Interior, Red Launch Button, Countdown & Blastoff!
        if (engine.level.roostriaRocket) {
          renderer.renderRoostriaCockpitOverlay(
            engine.level.roostriaRocket,
            engine.player,
            curSave.selectedSkin || 'classic',
            engine.time
          );
        }

        // Bright blinding explosion flash when Cockatrice bursts into ashes
        if (engine.level.cockatrice) {
          renderer.renderBossAshExplosionFlash(engine.level.cockatrice);
          renderer.renderBossBar(engine.level.cockatrice, engine.time);
        }
        if (engine.level.reptilianBoss) {
          renderer.renderReptilianBossBar(
            engine.level.reptilianBoss,
            engine.level.zlorps,
            engine.level.spaceLizards,
            engine.time
          );
          renderer.renderReptilianCountdown(engine.level.reptilianBoss, engine.time);
        }

        // Sync HUD state ONLY when values actually change (prevents unnecessary 60fps React re-checks)
        const hud = hudSyncRef.current;

        const currentEmote = engine.player.activeEmote ?? null;
        if (hud.emote !== currentEmote) {
          hud.emote = currentEmote;
          setActivePlayerEmote(currentEmote);
        }

        const isNowOnRaft = Boolean(engine.player.onRaft);
        if (hud.onRaft !== isNowOnRaft) {
          hud.onRaft = isNowOnRaft;
          setPlayerOnRaft(isNowOnRaft);
        }

        const nowHasShield = Boolean(engine.hasShield);
        if (hud.hasShield !== nowHasShield) {
          hud.hasShield = nowHasShield;
          setActiveHasShield(nowHasShield);
        }

        const nowHasAxe = Boolean(engine.player.hasAxe);
        if (hud.hasAxe !== nowHasAxe) {
          hud.hasAxe = nowHasAxe;
          setPlayerHasAxe(nowHasAxe);
        }

        const nowSelectedItem = engine.player.selectedItem || 'sword';
        if (hud.selectedItem !== nowSelectedItem) {
          hud.selectedItem = nowSelectedItem;
          setPlayerSelectedItem(nowSelectedItem);
        }

        const currentPoison = engine.player.poisonTimer ?? 0;
        const currentPoisonMax = engine.player.poisonMaxDuration ?? 0;
        const currentPoisonKind: 'venom' | 'toxic_waste' | 'reptilian_venom' = engine.player.poisonKind || 'venom';
        if (
          (hud.poison === 0 && currentPoison > 0) ||
          (hud.poison > 0 && currentPoison === 0) ||
          Math.floor(hud.poison * 10) !== Math.floor(currentPoison * 10)
        ) {
          hud.poison = currentPoison;
          setPlayerPoisonTimer(currentPoison);
        }
        if (hud.poisonMax !== currentPoisonMax) {
          hud.poisonMax = currentPoisonMax;
          setPlayerPoisonMaxDuration(currentPoisonMax);
        }
        if (hud.poisonKind !== currentPoisonKind) {
          hud.poisonKind = currentPoisonKind;
          setPlayerPoisonKind(currentPoisonKind);
        }
      }

      reqAnimRef.current = requestAnimationFrame(loop);
    };

    reqAnimRef.current = requestAnimationFrame(loop);

    return () => {
      if (reqAnimRef.current) {
        cancelAnimationFrame(reqAnimRef.current);
        reqAnimRef.current = null;
      }
    };
  }, [screen]);

  const currentLevelData = useMemo(
    () => LEVELS.find(l => l.id === activeLevelId) || LEVELS[0],
    [activeLevelId]
  );

  const unlockedEmotesList = useMemo(
    () => getUnlockedEmotes(saveData),
    [saveData.stats?.shopPurchases]
  );

  const handleToggleTouchControls = useCallback(() => {
    userToggledTouchRef.current = true;
    setShowTouchControls(p => !p);
  }, []);

  const handlePauseGame = useCallback(() => {
    setScreen('PAUSED');
  }, []);

  const handleReturnToMenuSimple = useCallback(() => {
    flushLocalSave();
    if (firestoreSyncTimerRef.current !== null) {
      window.clearTimeout(firestoreSyncTimerRef.current);
      firestoreSyncTimerRef.current = null;
    }
    if (pendingFirestoreSaveRef.current) {
      const toFlush = pendingFirestoreSaveRef.current;
      pendingFirestoreSaveRef.current = null;
      flushFirestoreSave(toFlush);
    }
    setScreen('MENU');
  }, [flushLocalSave, flushFirestoreSave]);

  const handleToggleEmoteTray = useCallback(() => {
    setEmoteTrayOpen(prev => !prev);
  }, []);

  const handleToggleHideUI = useCallback(() => {
    setHideMobileUI(prev => {
      const next = !prev;
      if (next) setEmoteTrayOpen(false);
      return next;
    });
  }, []);

  return (
    <main
      ref={containerRef}
      tabIndex={0}
      className={`fixed inset-0 w-full h-[100dvh] overflow-hidden bg-slate-950 font-body select-none outline-none ${
        immersiveFullscreen ? 'z-[9999]' : ''
      }`}
      onClick={(e) => {
        if (!hasGameAccess) return;
        const target = e.target as HTMLElement | null;
        if (target && ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'LABEL', 'A'].includes(target.tagName)) {
          return;
        }
        containerRef.current?.focus();
        if (screen === 'INTRO_CINEMATIC') {
          if (introProgressRef.current >= 1.0) {
            handleStartGame(1, false);
          }
        } else if (screen === 'ENDING_CINEMATIC') {
          if (endingProgressRef.current >= 0.85) {
            setScreen('MENU');
          }
        } else if (screen === 'PLAYING' && engineRef.current) {
          const canvas = canvasRef.current;
          if (canvas) {
            const rect = canvas.getBoundingClientRect();
            const normX = (e.clientX - rect.left) / Math.max(1, rect.width);
            const normY = (e.clientY - rect.top) / Math.max(1, rect.height);
            if (engineRef.current.handleCanvasClick(normX, normY)) return;
          }
          engineRef.current.advanceBossDialogue();
        }
      }}
    >
      {/* 2D Pixel Canvas */}
      <canvas
        ref={canvasRef}
        className="w-full h-full block"
      />

      {/* Retro 8-Bit Arcade CRT Scanlines on menus/modals; skipped during PLAYING for direct opaque canvas scanout */}
      {screen !== 'PLAYING' && <div className="crt-scanlines pointer-events-none" />}

      {/* Active Game HUD */}
      {screen === 'PLAYING' && (
        <>
          <GameHUD
            levelNumber={activeLevelId}
            worldName={currentLevelData.worldName}
            levelTitle={currentLevelData.title}
            health={playerHealth}
            maxHealth={3 + (saveData.upgrades?.extraHearts || 0)}
            coins={saveData.totalCoins + coinsEarned}
            stage={playerStage}
            poisonTimer={playerPoisonTimer}
            poisonMaxDuration={playerPoisonMaxDuration}
            poisonKind={playerPoisonKind}
            soundEnabled={saveData.soundEnabled}
            musicEnabled={saveData.musicEnabled}
            showTouchControls={showTouchControls}
            isFullscreen={isFullscreen}
            onToggleSound={handleToggleSound}
            onToggleMusic={handleToggleMusic}
            onToggleTouchControls={handleToggleTouchControls}
            onToggleFullscreen={handleToggleFullscreen}
            onPause={handlePauseGame}
            onReturnToMenu={handleReturnToMenuSimple}
            onLogOut={handleLogOut}
            unlockedEmotes={unlockedEmotesList}
            activeEmote={activePlayerEmote}
            shopPurchases={saveData.stats?.shopPurchases || 0}
            emoteTrayOpen={emoteTrayOpen}
            onToggleEmoteTray={handleToggleEmoteTray}
            onTriggerEmote={handleTriggerEmote}
            hideUI={hideMobileUI}
            onToggleHideUI={handleToggleHideUI}
          />

          {/* On-Screen Touch / Click Controls */}
          {showTouchControls && (
            <TouchControls
              onInput={handleTouchInput}
              canAttack={true}
              hasShield={activeHasShield}
              biome={currentLevelData.theme}
              onRaft={playerOnRaft}
              stage={playerStage}
              hasAxe={playerHasAxe || Boolean(saveData.hasAxe)}
              selectedItem={playerSelectedItem}
              onPause={handlePauseGame}
              isFullscreen={isFullscreen}
              onToggleFullscreen={handleToggleFullscreen}
              hideExtraUI={hideMobileUI}
              onToggleHideUI={handleToggleHideUI}
            />
          )}

          {/* Live stationary jump counter pill (appears once you jump 3+ times in one spot) */}
          {stationaryJumps >= 3 && !showUncoverButton && (
            <div className="fixed top-16 sm:top-20 left-1/2 -translate-x-1/2 z-[45] px-3 py-1 rounded-full bg-slate-950/85 border border-fuchsia-400/70 text-fuchsia-200 font-pixel-arcade text-[9px] sm:text-[10px] font-bold tracking-wider shadow-[0_2px_10px_rgba(232,121,249,0.35)] pointer-events-none tabular-nums">
              ? {Math.min(100, stationaryJumps)} / 100
            </div>
          )}

          {/* Secret 100-Stationary-Jump Discovery Card (dead-center right in front of the player!) */}
          {showUncoverButton && (
            <div className="fixed inset-0 z-[85] flex items-center justify-center p-4 pointer-events-none">
              <div className="pointer-events-auto w-full max-w-sm bg-slate-950/95 border-2 border-fuchsia-300 rounded-3xl p-5 text-center shadow-[0_0_55px_rgba(232,121,249,0.65),0_6px_0_#3b0764] flex flex-col items-center gap-3">
                <span className="font-pixel-arcade text-[10px] text-amber-300 tracking-wider">
                  ★ 100 / 100 JUMPS! ★
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setShowUncoverButton(false);
                    setStationaryJumps(0);
                    audio.stopMusic();
                    updateSaveData(prev => ({
                      ...prev,
                      uncoveredOldGame: true,
                    }));
                    if (engineRef.current) {
                      engineRef.current.isPaused = true;
                    }
                    setScreen('OLD_GAME');
                  }}
                  className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-fuchsia-500 via-purple-500 to-amber-400 hover:from-fuchsia-400 hover:to-amber-300 text-slate-950 font-pixel-arcade text-xs sm:text-sm font-bold border-2 border-white shadow-[0_4px_0_#3b0764,0_0_24px_rgba(232,121,249,0.75)] active:translate-y-0.5 animate-pulse cursor-pointer"
                >
                  Wanna uncover something?
                </button>
                <button
                  type="button"
                  onClick={() => setShowUncoverButton(false)}
                  className="text-[9px] font-pixel-arcade text-slate-400 hover:text-slate-200 underline underline-offset-4 cursor-pointer"
                >
                  Not right now
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Secret 32-Page Illustrated Pixel-Art Storybook */}
      {screen === 'OLD_GAME' && (
        <StorybookModal
          soundEnabled={saveData.soundEnabled}
          onExit={() => {
            setScreen('MENU');
            audio.playMusic('coop', 0.9);
          }}
        />
      )}

      {/* Interactive Modals and Screens — unmounted during active gameplay unless a badge popup is showing */}
      {(screen !== 'PLAYING' || foundBadge !== null) && (
      <GameModals
        currentScreen={screen}
        saveData={saveData}
        activeLevelId={activeLevelId}
        coinsEarned={coinsEarned}
        evolutionStage={evolutionStage}
        renderer={rendererRef.current}
        foundBadge={foundBadge}
        farmerAlreadyDefeatedFinale={farmerAlreadyDefeatedFinale}
        onDismissFoundBadge={() => setFoundBadge(null)}
        onStartGame={handleStartGame}
        onStartNewRun={handleStartNewRun}
        onSelectGender={handleSelectGender}
        onResume={() => setScreen('PLAYING')}
        onRestartLevel={handleRestartLevel}
        onRetryLevel={handleRetryLevel}
        onReplayLevel={handleReplayLevel}
        onRespawn={handleRespawn}
        restartLoadingKind={restartLoadingKind}
        onNextLevel={handleNextLevel}
        onSelectLevel={handleSelectLevel}
        onReturnToMenu={() => {
          setPendingPostBossNextLevel(null);
          setScreen('MENU');
        }}
        pendingNextLevelAfterShop={pendingPostBossNextLevel}
        onContinueNextLevelFromShop={handleContinueFromPostBossShop}
        onOpenScreen={(s) => {
          if (s === 'SHOP' && !saveData.hasCompletedGame && saveData.shopClosedUntil && Date.now() < saveData.shopClosedUntil) {
            audio.playHurt();
            if (!saveData.pressedClosedShop) {
              updateSaveData(prev => prev.pressedClosedShop ? prev : { ...prev, pressedClosedShop: true });
            }
            return;
          }
          setPendingPostBossNextLevel(null);
          setScreen(s);
        }}
        onToggleSound={handleToggleSound}
        onToggleMusic={handleToggleMusic}
        onSfxVolumeChange={handleSfxVolumeChange}
        onMusicVolumeChange={handleMusicVolumeChange}
        onToggleGore={handleToggleGore}
        onResetProgress={handleResetProgress}
        onClaimQuest={handleClaimQuest}
        onClaimDailyChallenge={handleClaimDailyChallenge}
        onClaimDailyAllBonus={handleClaimDailyAllBonus}
        onPurchaseUpgrade={handlePurchaseUpgrade}
        onMarkShopVisited={handleMarkShopVisited}
        onClaimBossReward={handleClaimBossReward}
        onClaimReptilianReward={handleClaimReptilianReward}
        onBuyBobbyPellet={handleBuyBobbyPellet}
        onConsumeOwnedBobbyPellet={handleConsumeOwnedBobbyPellet}
        onAwardBobbyCoins={handleAwardBobbyCoins}
        onCheckBobbyRestock={handleCheckBobbyRestock}
        onFinishWorldLoading={handleFinishWorldLoading}
        onFinishRestartLoading={handleFinishRestartLoading}
        onFinishDeathLoading={handleFinishDeathLoading}
        onToggleShopStatus={handleToggleShopStatus}
        onBuySkin={handleBuySkin}
        onEquipSkin={handleEquipSkin}
        onUnlockSkin={handleUnlockSkin}
        onChangeDifficulty={handleChangeDifficulty}
        onSellSamples={handleSellSamples}
        onUnlockSampler={handleUnlockSampler}
        onBestiarySoundPlayed={handleBestiarySoundPlayed}
        currentUser={currentUser}
        onLogOut={handleLogOut}
        onOpenProfileCustomizer={() => {
          if (currentUser) setShowProfileModal(true);
        }}
        deathMessage={lastDeathMessage}
        isMenuIntroPlaying={isMenuIntroPlaying}
        onFinishMenuIntro={() => setIsMenuIntroPlaying(false)}
        onReplayMenuIntro={() => {
          audio.unlock();
          setIsMenuIntroPlaying(true);
        }}
        onOpenOldGame={() => {
          audio.stopMusic();
          setScreen('OLD_GAME');
        }}
      />
      )}

      {/* Adventurer Profile & 90-Color Pixel Art Customizer (only accessible when signed in via the Adventurer button) */}
      {currentUser && (
        <ProfileCustomizerModal
          isOpen={showProfileModal}
          onClose={() => setShowProfileModal(false)}
          saveData={saveData}
          currentUser={currentUser}
          onSaveProfile={handleSaveProfile}
        />
      )}

      {/* Persistent Top-Right Corner Fullscreen, Back to Menu & Log Out Bar on all non-gameplay screens */}
      {hasGameAccess && screen !== 'PLAYING' && screen !== 'TO_BE_CONTINUED' && screen !== 'OLD_GAME' && !isMenuIntroPlaying && (
        <div className="fixed top-2.5 right-3 sm:top-4 sm:right-5 z-[55] flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={handleToggleFullscreen}
            className={`px-2.5 py-1.5 border-2 font-pixel text-[8px] sm:text-[9px] shadow-[2px_2px_0_#000] active:translate-x-[1px] active:translate-y-[1px] cursor-pointer flex items-center gap-1.5 ${
              isFullscreen
                ? 'bg-emerald-950/95 hover:bg-emerald-900 border-emerald-400 text-emerald-200'
                : 'bg-slate-900/95 hover:bg-slate-800 border-amber-400 text-yellow-300'
            }`}
            title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5 text-emerald-300" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5 text-yellow-400" />
            )}
            <span>{isFullscreen ? 'EXIT FULL' : 'FULL SCREEN'}</span>
          </button>
          {screen !== 'MENU' && (
            <button
              type="button"
              onClick={() => {
                setPendingPostBossNextLevel(null);
                handleReturnToMenuSimple();
              }}
              className="px-2.5 py-1.5 bg-slate-900/95 hover:bg-slate-800 border-2 border-amber-400 text-yellow-300 font-pixel text-[8px] sm:text-[9px] shadow-[2px_2px_0_#000] active:translate-x-[1px] active:translate-y-[1px] cursor-pointer flex items-center gap-1.5"
              title="Back to Main Menu"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-yellow-400" />
              <span>BACK TO MENU</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleLogOut}
            className="px-2.5 py-1.5 bg-red-950/95 hover:bg-red-900 border-2 border-red-500 text-red-200 font-pixel text-[8px] sm:text-[9px] shadow-[2px_2px_0_#000] active:translate-x-[1px] active:translate-y-[1px] cursor-pointer flex items-center gap-1.5"
            title="Log out of account"
          >
            <LogOut className="w-3.5 h-3.5 text-red-300" />
            <span>LOG OUT</span>
          </button>
        </div>
      )}

      {/* Brief Dismissible iOS/Mobile Fullscreen Tip Banner */}
      {fullscreenTip && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[10000] max-w-[92vw] sm:max-w-md bg-slate-900/95 border-[3px] border-amber-400 px-3 py-2 shadow-[4px_4px_0_#000] flex items-center gap-2.5 pointer-events-auto">
          <span className="font-pixel text-[7.5px] sm:text-[8.5px] text-amber-200 leading-relaxed">
            {fullscreenTip}
          </span>
          <button
            type="button"
            onClick={() => setFullscreenTip(null)}
            className="p-1 bg-slate-800 border-2 border-black text-yellow-300 hover:bg-slate-700 shrink-0 cursor-pointer"
            aria-label="Dismiss tip"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Interstitial Ad Popup (Mid-World Level Clear & Evolution) */}
      <AdInterstitialModal
        request={activeAdRequest}
        onClose={handleCloseAdInterstitial}
      />

      {/* Registration & Login Gate: Must be registered & email verified before playing */}
      {authLoading ? (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950 font-pixel text-yellow-400 gap-3">
          <div className="w-8 h-8 border-4 border-yellow-400 border-t-transparent animate-spin" />
          <span className="text-[10px] tracking-widest animate-pulse">CHECKING ADVENTURER PASSPORT...</span>
        </div>
      ) : !hasGameAccess ? (
        <AuthModal
          currentUser={currentUser}
          onAuthSuccess={handleAuthSuccess}
          onContinueWithoutVerification={currentUser ? () => setAllowUnverifiedLocalPlay(true) : undefined}
        />
      ) : null}

      {/* Cinematic Black Fade & Un-Fade Curtain (Post-Boss Sam's Shop & Post-45 Return to Farmer Jed's Shed) */}
      <div
        aria-hidden="true"
        className={`fixed inset-0 z-[120] bg-black transition-opacity ${
          blackFadePhase === 'fading_out'
            ? 'opacity-100 duration-[600ms] ease-in-out pointer-events-auto'
            : blackFadePhase === 'holding'
              ? 'opacity-100 duration-150 pointer-events-auto'
              : blackFadePhase === 'fading_in'
                ? 'opacity-0 duration-[750ms] ease-out pointer-events-none'
                : 'opacity-0 duration-0 pointer-events-none'
        }`}
      />
    </main>
  );
}
