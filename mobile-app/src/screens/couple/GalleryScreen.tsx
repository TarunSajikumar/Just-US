import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Modal,
  TextInput,
  ScrollView,
  Platform,
  ActivityIndicator,
  RefreshControl,
  Switch,
  AppState,
  SafeAreaView,
} from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as LocalAuthentication from 'expo-local-authentication';
import Toast from 'react-native-toast-message';
import { COLORS } from '../../theme/colors';
import {
  hiddenGalleryService,
  HiddenMediaItem,
  GalleryLockStatus,
  cleanupTempPickedUri,
} from '../../services/hiddenGalleryService';
import { resolveMediaUrl } from '../../services/messageService';
import { MediaViewerModal } from '../../components/chat/MediaViewerModal';

type FilterTab = 'all' | 'photo' | 'video' | 'chat';

const KEYPAD_ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['bio', '0', 'del'],
];

export default function GalleryScreen({ navigation }: any) {
  const [lockStatus, setLockStatus] = useState<GalleryLockStatus | null>(null);
  const [isLoadingLock, setIsLoadingLock] = useState(true);
  const [isUnlocked, setIsUnlocked] = useState(false);

  const [pinInput, setPinInput] = useState('');
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);

  const [items, setItems] = useState<HiddenMediaItem[]>([]);
  const [isLoadingMedia, setIsLoadingMedia] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [activeTab, setActiveTab] = useState<FilterTab>('all');

  const [viewerItem, setViewerItem] = useState<HiddenMediaItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<HiddenMediaItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Lock Setup / Settings Modal
  const [lockModalVisible, setLockModalVisible] = useState(false);
  const [setupPin, setSetupPin] = useState('');
  const [confirmSetupPin, setConfirmSetupPin] = useState('');
  const [setupBiometric, setSetupBiometric] = useState(false);
  const [disablePinInput, setDisablePinInput] = useState('');
  const [oldPinInput, setOldPinInput] = useState('');
  const [newPinInput, setNewPinInput] = useState('');
  const [isSavingLock, setIsSavingLock] = useState(false);
  const [showChangePin, setShowChangePin] = useState(false);
  const [showDisablePrompt, setShowDisablePrompt] = useState(false);

  const isLockEnabledRef = useRef(false);
  isLockEnabledRef.current = Boolean(lockStatus?.isLockEnabled);

  const checkBiometricSupport = useCallback(async () => {
    try {
      if (Platform.OS === 'web') {
        const w: any = typeof window !== 'undefined' ? window : null;
        if (w?.PublicKeyCredential?.isUserVerifyingPlatformAuthenticatorAvailable) {
          const ok = await w.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
          setBiometricAvailable(Boolean(ok));
        } else {
          setBiometricAvailable(false);
        }
        return;
      }
      const compatible = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      setBiometricAvailable(compatible && enrolled);
    } catch {
      setBiometricAvailable(false);
    }
  }, []);

  const fetchMedia = useCallback(async (silent = false) => {
    if (!silent) setIsLoadingMedia(true);
    try {
      const list = await hiddenGalleryService.getHiddenMedia();
      setItems(list);
    } catch (err) {
      console.error('Failed to load hidden gallery:', err);
      Toast.show({ type: 'error', text1: 'Failed to load hidden gallery' });
    } finally {
      setIsLoadingMedia(false);
      setIsRefreshing(false);
    }
  }, []);

  const loadLockAndInit = useCallback(async () => {
    setIsLoadingLock(true);
    try {
      const status = await hiddenGalleryService.getLockStatus();
      setLockStatus(status);
      if (!status.isLockEnabled) {
        setIsUnlocked(true);
        await fetchMedia();
      } else {
        setIsUnlocked(false);
      }
    } catch (err) {
      console.error('Failed to check gallery lock:', err);
      setIsUnlocked(false);
    } finally {
      setIsLoadingLock(false);
    }
  }, [fetchMedia]);

  useEffect(() => {
    checkBiometricSupport();
    loadLockAndInit();
  }, [checkBiometricSupport, loadLockAndInit]);

  // Re-lock automatically when navigating away or backgrounding
  useEffect(() => {
    const unsubBlur = navigation?.addListener?.('blur', () => {
      if (isLockEnabledRef.current) {
        setIsUnlocked(false);
        setPinInput('');
        setUnlockError(null);
        setItems([]);
      }
    });

    const appSub = AppState.addEventListener('change', (state) => {
      if (state !== 'active' && isLockEnabledRef.current) {
        setIsUnlocked(false);
        setPinInput('');
        setUnlockError(null);
        setItems([]);
      }
    });

    return () => {
      if (typeof unsubBlur === 'function') unsubBlur();
      appSub.remove();
    };
  }, [navigation]);

  // Refresh media when focusing unlocked gallery (e.g., after hiding a photo from Chat)
  useEffect(() => {
    const unsubFocus = navigation?.addListener?.('focus', () => {
      if (isUnlocked || !isLockEnabledRef.current) {
        fetchMedia(true);
      }
    });
    return () => {
      if (typeof unsubFocus === 'function') unsubFocus();
    };
  }, [navigation, isUnlocked, fetchMedia]);

  const handleVerifyPin = useCallback(
    async (candidatePin: string) => {
      if (!candidatePin || isVerifying) return;
      setIsVerifying(true);
      setUnlockError(null);
      try {
        await hiddenGalleryService.verifyPin(candidatePin);
        setIsUnlocked(true);
        setPinInput('');
        await fetchMedia();
      } catch (err: any) {
        const msg = err?.response?.data?.message || 'Incorrect PIN';
        const rem = err?.response?.data?.attemptsRemaining;
        setUnlockError(
          typeof rem === 'number' ? `${msg} (${rem} attempt${rem === 1 ? '' : 's'} left)` : msg
        );
        setPinInput('');
      } finally {
        setIsVerifying(false);
      }
    },
    [isVerifying, fetchMedia]
  );

  const handleDigitPress = useCallback(
    (key: string) => {
      if (isVerifying) return;
      const targetLen = lockStatus?.pinLength || 4;
      setUnlockError(null);

      if (key === 'del') {
        setPinInput((prev) => prev.slice(0, -1));
        return;
      }

      if (key === 'bio') return;

      const next = (pinInput + key).slice(0, 6);
      setPinInput(next);
      if (next.length === targetLen) {
        handleVerifyPin(next);
      }
    },
    [isVerifying, lockStatus?.pinLength, pinInput, handleVerifyPin]
  );

  const handleBiometricUnlock = useCallback(async () => {
    if (isVerifying) return;
    setUnlockError(null);

    if (Platform.OS === 'web') {
      const credId =
        typeof localStorage !== 'undefined' ? localStorage.getItem('justus_gallery_webauthn_id') : null;
      const nav: any = typeof navigator !== 'undefined' ? navigator : null;
      if (!credId || !nav?.credentials?.get) {
        setUnlockError('Fingerprint is not enrolled on this browser. Please unlock with your PIN.');
        return;
      }
      setIsVerifying(true);
      try {
        const rawId = Uint8Array.from(atob(credId), (c) => c.charCodeAt(0));
        const challenge = new Uint8Array(32);
        window.crypto.getRandomValues(challenge);
        const assertion = await nav.credentials.get({
          publicKey: {
            challenge,
            allowCredentials: [{ id: rawId, type: 'public-key' }],
            userVerification: 'required',
            timeout: 60000,
          },
        });
        if (assertion) {
          await hiddenGalleryService.verifyBiometric();
          setIsUnlocked(true);
          setPinInput('');
          await fetchMedia();
        }
      } catch {
        setUnlockError('Fingerprint verification cancelled. Use PIN instead.');
      } finally {
        setIsVerifying(false);
      }
      return;
    }

    try {
      setIsVerifying(true);
      const auth = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Unlock Hidden Gallery 🔒',
        cancelLabel: 'Use PIN',
        fallbackLabel: 'Use PIN',
        disableDeviceFallback: false,
      });

      if (auth.success) {
        await hiddenGalleryService.verifyBiometric();
        setIsUnlocked(true);
        setPinInput('');
        await fetchMedia();
      } else if (auth.error && auth.error !== 'user_cancel') {
        setUnlockError('Biometric not recognized. Enter PIN.');
      }
    } catch {
      setUnlockError('Unable to use fingerprint. Please enter your PIN.');
    } finally {
      setIsVerifying(false);
    }
  }, [isVerifying, fetchMedia]);

  // Keyboard support on Web for PIN lock screen
  useEffect(() => {
    if (Platform.OS !== 'web' || isUnlocked || isLoadingLock || lockModalVisible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        handleDigitPress(e.key);
      } else if (e.key === 'Backspace') {
        handleDigitPress('del');
      } else if (e.key === 'Enter' && pinInput.length >= 4) {
        handleVerifyPin(pinInput);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isUnlocked, isLoadingLock, lockModalVisible, pinInput, handleDigitPress, handleVerifyPin]);

  const enrollWebBiometricIfNeeded = async () => {
    if (Platform.OS !== 'web') return true;
    const nav: any = typeof navigator !== 'undefined' ? navigator : null;
    if (!nav?.credentials?.create || !biometricAvailable) return false;
    try {
      const challenge = new Uint8Array(32);
      window.crypto.getRandomValues(challenge);
      const userId = new Uint8Array(16);
      window.crypto.getRandomValues(userId);
      const cred: any = await nav.credentials.create({
        publicKey: {
          challenge,
          rp: { name: 'JustUs Hidden Gallery' },
          user: { id: userId, name: 'justus-gallery', displayName: 'JustUs Vault' },
          pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
          authenticatorSelection: {
            authenticatorAttachment: 'platform',
            userVerification: 'required',
          },
          timeout: 60000,
        },
      });
      if (cred?.rawId) {
        const b64 = btoa(String.fromCharCode(...new Uint8Array(cred.rawId)));
        localStorage.setItem('justus_gallery_webauthn_id', b64);
        return true;
      }
    } catch {
      return false;
    }
    return false;
  };

  const handleSetupLockSubmit = async () => {
    if (!/^\d{4,6}$/.test(setupPin.trim())) {
      Toast.show({ type: 'error', text1: 'PIN must be 4 to 6 digits' });
      return;
    }
    if (setupPin.trim() !== confirmSetupPin.trim()) {
      Toast.show({ type: 'error', text1: 'PINs do not match' });
      return;
    }

    setIsSavingLock(true);
    try {
      let bioEnabled = setupBiometric;
      if (bioEnabled && Platform.OS === 'web') {
        const enrolled = await enrollWebBiometricIfNeeded();
        if (!enrolled) {
          bioEnabled = false;
          Toast.show({ type: 'info', text1: 'PIN saved (browser fingerprint unavailable)' });
        }
      }
      const nextLock = await hiddenGalleryService.setupLock(setupPin.trim(), bioEnabled);
      setLockStatus(nextLock);
      setSetupPin('');
      setConfirmSetupPin('');
      setLockModalVisible(false);
      Toast.show({ type: 'success', text1: 'Hidden Gallery Lock enabled 🔒' });
    } catch (err: any) {
      Toast.show({ type: 'error', text1: err?.response?.data?.message || 'Failed to set lock' });
    } finally {
      setIsSavingLock(false);
    }
  };

  const handleToggleBiometricSetting = async (nextVal: boolean) => {
    setIsSavingLock(true);
    try {
      if (nextVal && Platform.OS === 'web') {
        const enrolled = await enrollWebBiometricIfNeeded();
        if (!enrolled) {
          Toast.show({ type: 'error', text1: 'Fingerprint/Passkey enrollment was cancelled' });
          setIsSavingLock(false);
          return;
        }
      }
      const updated = await hiddenGalleryService.updateLockSettings({ biometricEnabled: nextVal });
      setLockStatus(updated);
      Toast.show({
        type: 'success',
        text1: nextVal ? 'Fingerprint unlock enabled' : 'Fingerprint unlock disabled',
      });
    } catch (err: any) {
      Toast.show({ type: 'error', text1: err?.response?.data?.message || 'Failed to update setting' });
    } finally {
      setIsSavingLock(false);
    }
  };

  const handleChangePinSubmit = async () => {
    if (!/^\d{4,6}$/.test(newPinInput.trim())) {
      Toast.show({ type: 'error', text1: 'New PIN must be 4 to 6 digits' });
      return;
    }
    setIsSavingLock(true);
    try {
      const updated = await hiddenGalleryService.changePin(oldPinInput.trim(), newPinInput.trim());
      setLockStatus(updated);
      setOldPinInput('');
      setNewPinInput('');
      setShowChangePin(false);
      Toast.show({ type: 'success', text1: 'Gallery PIN updated' });
    } catch (err: any) {
      Toast.show({ type: 'error', text1: err?.response?.data?.message || 'Incorrect current PIN' });
    } finally {
      setIsSavingLock(false);
    }
  };

  const handleDisableLockSubmit = async () => {
    if (!disablePinInput.trim()) {
      Toast.show({ type: 'error', text1: 'Enter your current PIN' });
      return;
    }
    setIsSavingLock(true);
    try {
      const updated = await hiddenGalleryService.updateLockSettings({
        isLockEnabled: false,
        pin: disablePinInput.trim(),
      });
      setLockStatus(updated);
      setDisablePinInput('');
      setShowDisablePrompt(false);
      setLockModalVisible(false);
      setIsUnlocked(true);
      Toast.show({ type: 'success', text1: 'Gallery lock disabled' });
    } catch (err: any) {
      Toast.show({ type: 'error', text1: err?.response?.data?.message || 'Incorrect PIN' });
    } finally {
      setIsSavingLock(false);
    }
  };

  const handleImportFromLocal = async () => {
    if (isImporting) return;
    try {
      if (Platform.OS !== 'web') {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          Toast.show({ type: 'error', text1: 'Media permission needed to import' });
          return;
        }
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images', 'videos'],
        allowsEditing: false,
        quality: 0.9,
        allowsMultipleSelection: true,
        selectionLimit: 10,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) return;

      setIsImporting(true);
      const uploadedItems: HiddenMediaItem[] = [];
      const assetIdsToDelete: string[] = [];

      for (const asset of result.assets) {
        const mType: 'photo' | 'video' = asset.type === 'video' ? 'video' : 'photo';
        const saved = await hiddenGalleryService.importMedia(asset.uri, mType, {
          mimeType: asset.mimeType,
          fileName: asset.fileName,
        });
        uploadedItems.push(saved);
        cleanupTempPickedUri(asset.uri);
        if (asset.assetId) {
          assetIdsToDelete.push(asset.assetId);
        }
      }

      // On native builds that include expo-media-library, prompt OS removal of original local file
      if (Platform.OS !== 'web' && assetIdsToDelete.length > 0) {
        try {
          // eslint-disable-next-line @typescript-eslint/no-var-requires
          const MediaLibrary = require('expo-media-library');
          if (MediaLibrary?.deleteAssetsAsync && MediaLibrary?.requestPermissionsAsync) {
            const mlPerm = await MediaLibrary.requestPermissionsAsync();
            if (mlPerm.granted) {
              await MediaLibrary.deleteAssetsAsync(assetIdsToDelete);
            }
          }
        } catch {
          // expo-media-library not linked in this binary; temp cache copy is already removed
        }
      }

      setItems((prev) => [...uploadedItems.reverse(), ...prev]);
      Toast.show({
        type: 'success',
        text1: `Hidden ${uploadedItems.length} item${uploadedItems.length > 1 ? 's' : ''} in Vault 🔒`,
        text2: 'Stored privately in Hidden Gallery (not in app local storage)',
      });
    } catch (err: any) {
      console.error('Import to hidden gallery error:', err);
      Toast.show({
        type: 'error',
        text1: err?.response?.data?.message || 'Failed to import media',
      });
    } finally {
      setIsImporting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    try {
      await hiddenGalleryService.deleteHiddenMedia(deleteTarget.id);
      setItems((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      if (viewerItem?.id === deleteTarget.id) setViewerItem(null);
      setDeleteTarget(null);
      Toast.show({ type: 'success', text1: 'Removed from Hidden Gallery' });
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to remove item' });
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredItems = useMemo(() => {
    if (activeTab === 'all') return items;
    if (activeTab === 'chat') return items.filter((i) => i.source === 'chat');
    return items.filter((i) => i.media_type === activeTab);
  }, [items, activeTab]);

  if (isLoadingLock) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  // ─── Locked Gate Screen (PIN + Fingerprint) ───────────────────────────────
  if (lockStatus?.isLockEnabled && !isUnlocked) {
    const dotCount = lockStatus.pinLength || 4;
    return (
      <SafeAreaView style={styles.lockScreen}>
        <View style={styles.lockTopIcon}>
          <FontAwesome name="lock" size={34} color={COLORS.primary} />
        </View>
        <Text style={styles.lockTitle}>Hidden Gallery Locked</Text>
        <Text style={styles.lockSub}>
          {lockStatus.biometricEnabled
            ? 'Enter your PIN or tap Fingerprint to unlock'
            : 'Enter your PIN to access hidden photos & videos'}
        </Text>

        {/* PIN Dots */}
        <View style={styles.dotsRow}>
          {Array.from({ length: dotCount }).map((_, idx) => {
            const filled = idx < pinInput.length;
            return <View key={idx} style={[styles.pinDot, filled && styles.pinDotFilled]} />;
          })}
        </View>

        {unlockError ? (
          <Text style={styles.lockError}>{unlockError}</Text>
        ) : (
          <View style={styles.lockErrorSpacer} />
        )}

        {/* Numeric Keypad */}
        <View style={styles.keypad}>
          {KEYPAD_ROWS.map((row, rIdx) => (
            <View key={rIdx} style={styles.keypadRow}>
              {row.map((key) => {
                if (key === 'bio') {
                  if (!lockStatus.biometricEnabled) {
                    return <View key={key} style={styles.keySpacer} />;
                  }
                  return (
                    <TouchableOpacity
                      key={key}
                      style={[styles.keyBtn, styles.bioKeyBtn]}
                      onPress={handleBiometricUnlock}
                      disabled={isVerifying}
                      activeOpacity={0.75}
                    >
                      <FontAwesome name="shield" size={22} color={COLORS.primary} />
                      <Text style={styles.bioKeyLabel}>Touch</Text>
                    </TouchableOpacity>
                  );
                }
                if (key === 'del') {
                  return (
                    <TouchableOpacity
                      key={key}
                      style={styles.keyBtn}
                      onPress={() => handleDigitPress('del')}
                      disabled={isVerifying || pinInput.length === 0}
                      activeOpacity={0.75}
                    >
                      <FontAwesome name="arrow-left" size={18} color="#fff" />
                    </TouchableOpacity>
                  );
                }
                return (
                  <TouchableOpacity
                    key={key}
                    style={styles.keyBtn}
                    onPress={() => handleDigitPress(key)}
                    disabled={isVerifying}
                    activeOpacity={0.75}
                  >
                    <Text style={styles.keyText}>{key}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}
        </View>

        {pinInput.length >= 4 && pinInput.length !== dotCount && (
          <TouchableOpacity
            style={styles.unlockSubmitBtn}
            onPress={() => handleVerifyPin(pinInput)}
            disabled={isVerifying}
          >
            <Text style={styles.unlockSubmitText}>
              {isVerifying ? 'Verifying...' : 'Unlock'}
            </Text>
          </TouchableOpacity>
        )}

        {lockStatus.biometricEnabled && (
          <TouchableOpacity
            style={styles.fingerprintPill}
            onPress={handleBiometricUnlock}
            disabled={isVerifying}
            activeOpacity={0.8}
          >
            <FontAwesome name="lock" size={14} color="#fff" />
            <Text style={styles.fingerprintPillText}>Unlock with Fingerprint</Text>
          </TouchableOpacity>
        )}
      </SafeAreaView>
    );
  }

  // ─── Unlocked Hidden Gallery ─────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <View style={styles.titleRow}>
            <FontAwesome name="lock" size={18} color={COLORS.primary} />
            <Text style={styles.title}>Hidden Gallery</Text>
            <View style={styles.countBadge}>
              <Text style={styles.countText}>{items.length}</Text>
            </View>
          </View>
          <Text style={styles.subtitle}>Private vault • Not stored in local storage</Text>
        </View>

        <View style={styles.headerActions}>
          {lockStatus?.isLockEnabled && (
            <TouchableOpacity
              style={styles.iconBtn}
              onPress={() => {
                setIsUnlocked(false);
                setPinInput('');
                setUnlockError(null);
                setItems([]);
              }}
              activeOpacity={0.75}
            >
              <FontAwesome name="lock" size={16} color={COLORS.primary} />
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => {
              setShowChangePin(false);
              setShowDisablePrompt(false);
              setLockModalVisible(true);
            }}
            activeOpacity={0.75}
          >
            <FontAwesome name="shield" size={17} color="#fff" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.addBtn}
            onPress={handleImportFromLocal}
            disabled={isImporting}
            activeOpacity={0.8}
          >
            {isImporting ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <FontAwesome name="plus" size={17} color="#fff" />
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* Lock Setup Banner if user hasn't set up PIN / Fingerprint yet */}
      {!lockStatus?.isLockEnabled && (
        <TouchableOpacity
          style={styles.lockBanner}
          onPress={() => setLockModalVisible(true)}
          activeOpacity={0.85}
        >
          <View style={styles.lockBannerIcon}>
            <FontAwesome name="shield" size={18} color={COLORS.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.lockBannerTitle}>Protect your Hidden Gallery</Text>
            <Text style={styles.lockBannerSub}>Add a PIN or Fingerprint lock now</Text>
          </View>
          <Text style={styles.lockBannerCta}>Set Lock</Text>
        </TouchableOpacity>
      )}

      {/* Filter Tabs */}
      <View style={styles.tabsRow}>
        {(
          [
            { key: 'all', label: `All (${items.length})` },
            { key: 'photo', label: 'Photos' },
            { key: 'video', label: 'Videos' },
            { key: 'chat', label: 'From Chat' },
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              style={[styles.tabPill, active && styles.tabPillActive]}
              onPress={() => setActiveTab(tab.key)}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>{tab.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Grid */}
      {isLoadingMedia ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => {
                setIsRefreshing(true);
                fetchMedia(true);
              }}
              tintColor={COLORS.primary}
            />
          }
        >
          {filteredItems.length === 0 ? (
            <View style={styles.emptyCard}>
              <FontAwesome name="eye-slash" size={44} color="#555" />
              <Text style={styles.emptyTitle}>No Hidden Media Yet</Text>
              <Text style={styles.emptyText}>
                Import photos or videos from your device to hide them here, or hide media directly
                from Chat.
              </Text>
              <TouchableOpacity
                style={styles.importCtaBtn}
                onPress={handleImportFromLocal}
                disabled={isImporting}
              >
                <FontAwesome name="plus" size={14} color="#fff" />
                <Text style={styles.importCtaText}>
                  {isImporting ? 'Hiding Media...' : 'Import from Local Storage'}
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.grid}>
              {filteredItems.map((item) => {
                const resolvedUrl = resolveMediaUrl(item.media_url);
                return (
                  <View key={item.id} style={styles.gridCard}>
                    <TouchableOpacity
                      style={styles.gridTouch}
                      onPress={() => setViewerItem(item)}
                      onLongPress={() => setDeleteTarget(item)}
                      activeOpacity={0.88}
                    >
                      {item.media_type === 'photo' ? (
                        Platform.OS === 'web' ? (
                          React.createElement('img', {
                            src: resolvedUrl,
                            alt: item.caption || 'Hidden photo',
                            draggable: false,
                            style: {
                              width: '100%',
                              height: '100%',
                              objectFit: 'cover',
                              display: 'block',
                              pointerEvents: 'none',
                              userSelect: 'none',
                            },
                          })
                        ) : (
                          <Image
                            source={{ uri: resolvedUrl }}
                            style={styles.gridMedia}
                            resizeMode="cover"
                          />
                        )
                      ) : (
                        <View style={styles.videoTile}>
                          {Platform.OS === 'web' &&
                            resolvedUrl &&
                            React.createElement('video', {
                              src: `${resolvedUrl}#t=0.1`,
                              muted: true,
                              playsInline: true,
                              preload: 'metadata',
                              style: {
                                position: 'absolute',
                                inset: 0,
                                width: '100%',
                                height: '100%',
                                objectFit: 'cover',
                                pointerEvents: 'none',
                              },
                            })}
                          <View style={styles.playCircle}>
                            <FontAwesome name="play" size={16} color="#fff" style={{ marginLeft: 2 }} />
                          </View>
                          <View style={styles.videoTag}>
                            <Text style={styles.videoTagText}>VIDEO</Text>
                          </View>
                        </View>
                      )}

                      {item.source === 'chat' && (
                        <View style={styles.sourceBadge}>
                          <FontAwesome name="comment" size={9} color="#fff" />
                          <Text style={styles.sourceBadgeText}>Chat</Text>
                        </View>
                      )}
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.cardTrashBtn}
                      onPress={() => setDeleteTarget(item)}
                      activeOpacity={0.75}
                    >
                      <FontAwesome name="trash" size={12} color="#fff" />
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          )}
        </ScrollView>
      )}

      {/* Fullscreen Viewer */}
      {viewerItem && (
        <MediaViewerModal
          visible={Boolean(viewerItem)}
          onClose={() => setViewerItem(null)}
          mediaUrl={resolveMediaUrl(viewerItem.media_url)}
          mediaType={viewerItem.media_type}
          senderName={viewerItem.source === 'chat' ? 'From Chat' : 'Hidden Vault'}
          timestamp={new Date(viewerItem.created_at).toLocaleString()}
          caption={viewerItem.caption || undefined}
        />
      )}

      {/* Delete / Remove Confirmation Modal */}
      <Modal
        visible={Boolean(deleteTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => !isDeleting && setDeleteTarget(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Remove Hidden Media?</Text>
            <Text style={styles.modalDesc}>
              This will permanently remove the selected {deleteTarget?.media_type || 'item'} from
              your Hidden Gallery.
            </Text>
            <View style={styles.modalBtnsRow}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setDeleteTarget(null)}
                disabled={isDeleting}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalDangerBtn}
                onPress={handleConfirmDelete}
                disabled={isDeleting}
              >
                <Text style={styles.modalPrimaryText}>
                  {isDeleting ? 'Removing...' : 'Remove'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Gallery Lock Setup & Security Settings Modal */}
      <Modal
        visible={lockModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setLockModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>Gallery Lock Security 🔒</Text>
              <TouchableOpacity onPress={() => setLockModalVisible(false)}>
                <FontAwesome name="times" size={18} color="#aaa" />
              </TouchableOpacity>
            </View>

            {!lockStatus?.isLockEnabled ? (
              <View style={{ gap: 12 }}>
                <Text style={styles.modalDesc}>
                  Create a 4–6 digit PIN to lock your Hidden Gallery. You can also enable
                  Fingerprint unlock.
                </Text>
                <TextInput
                  style={styles.pinField}
                  placeholder="Enter 4-6 digit PIN"
                  placeholderTextColor="#777"
                  value={setupPin}
                  onChangeText={(t) => setSetupPin(t.replace(/\D/g, '').slice(0, 6))}
                  keyboardType="number-pad"
                  secureTextEntry
                  maxLength={6}
                />
                <TextInput
                  style={styles.pinField}
                  placeholder="Confirm PIN"
                  placeholderTextColor="#777"
                  value={confirmSetupPin}
                  onChangeText={(t) => setConfirmSetupPin(t.replace(/\D/g, '').slice(0, 6))}
                  keyboardType="number-pad"
                  secureTextEntry
                  maxLength={6}
                />
                <View style={styles.switchRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.switchLabel}>Fingerprint / Biometric</Text>
                    <Text style={styles.switchSub}>
                      {biometricAvailable
                        ? 'Allow fingerprint or biometric unlock'
                        : 'Enroll fingerprint in device/browser if supported'}
                    </Text>
                  </View>
                  <Switch
                    value={setupBiometric}
                    onValueChange={setSetupBiometric}
                    trackColor={{ false: '#444', true: COLORS.primary }}
                    thumbColor="#fff"
                  />
                </View>

                <TouchableOpacity
                  style={styles.modalPrimaryBtn}
                  onPress={handleSetupLockSubmit}
                  disabled={isSavingLock}
                >
                  <Text style={styles.modalPrimaryText}>
                    {isSavingLock ? 'Saving...' : 'Enable Gallery Lock'}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={{ gap: 12 }}>
                <View style={styles.switchRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.switchLabel}>Fingerprint / Biometric Unlock</Text>
                    <Text style={styles.switchSub}>Use device fingerprint alongside your PIN</Text>
                  </View>
                  <Switch
                    value={Boolean(lockStatus.biometricEnabled)}
                    onValueChange={handleToggleBiometricSetting}
                    disabled={isSavingLock}
                    trackColor={{ false: '#444', true: COLORS.primary }}
                    thumbColor="#fff"
                  />
                </View>

                {!showChangePin ? (
                  <TouchableOpacity
                    style={styles.modalSecondaryBtn}
                    onPress={() => setShowChangePin(true)}
                  >
                    <Text style={styles.modalCancelText}>Change PIN</Text>
                  </TouchableOpacity>
                ) : (
                  <View style={styles.subBox}>
                    <TextInput
                      style={styles.pinField}
                      placeholder="Current PIN"
                      placeholderTextColor="#777"
                      value={oldPinInput}
                      onChangeText={(t) => setOldPinInput(t.replace(/\D/g, '').slice(0, 6))}
                      keyboardType="number-pad"
                      secureTextEntry
                      maxLength={6}
                    />
                    <TextInput
                      style={styles.pinField}
                      placeholder="New 4-6 digit PIN"
                      placeholderTextColor="#777"
                      value={newPinInput}
                      onChangeText={(t) => setNewPinInput(t.replace(/\D/g, '').slice(0, 6))}
                      keyboardType="number-pad"
                      secureTextEntry
                      maxLength={6}
                    />
                    <TouchableOpacity
                      style={styles.modalPrimaryBtn}
                      onPress={handleChangePinSubmit}
                      disabled={isSavingLock}
                    >
                      <Text style={styles.modalPrimaryText}>Save New PIN</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {!showDisablePrompt ? (
                  <TouchableOpacity
                    style={styles.modalDangerOutlineBtn}
                    onPress={() => setShowDisablePrompt(true)}
                  >
                    <Text style={styles.dangerOutlineText}>Disable Lock</Text>
                  </TouchableOpacity>
                ) : (
                  <View style={styles.subBox}>
                    <TextInput
                      style={styles.pinField}
                      placeholder="Enter current PIN to disable"
                      placeholderTextColor="#777"
                      value={disablePinInput}
                      onChangeText={(t) => setDisablePinInput(t.replace(/\D/g, '').slice(0, 6))}
                      keyboardType="number-pad"
                      secureTextEntry
                      maxLength={6}
                    />
                    <TouchableOpacity
                      style={styles.modalDangerBtn}
                      onPress={handleDisableLockSubmit}
                      disabled={isSavingLock}
                    >
                      <Text style={styles.modalPrimaryText}>Confirm Disable Lock</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingTop: Platform.OS === 'android' ? 42 : 16,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  // Lock Screen
  lockScreen: {
    flex: 1,
    backgroundColor: '#07070B',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 28,
  },
  lockTopIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(255, 79, 139, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 79, 139, 0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  lockTitle: {
    color: '#fff',
    fontSize: 22,
    fontWeight: '800',
  },
  lockSub: {
    color: '#9CA3AF',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 22,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 14,
    marginBottom: 12,
  },
  pinDot: {
    width: 15,
    height: 15,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.35)',
    backgroundColor: 'transparent',
  },
  pinDotFilled: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  lockError: {
    color: '#FF4D6D',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 14,
    minHeight: 18,
  },
  lockErrorSpacer: {
    height: 18,
    marginBottom: 14,
  },
  keypad: {
    gap: 12,
  },
  keypadRow: {
    flexDirection: 'row',
    gap: 20,
    justifyContent: 'center',
  },
  keyBtn: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  bioKeyBtn: {
    borderColor: 'rgba(255, 79, 139, 0.35)',
    backgroundColor: 'rgba(255, 79, 139, 0.12)',
    gap: 2,
  },
  bioKeyLabel: {
    color: COLORS.primary,
    fontSize: 10,
    fontWeight: '700',
  },
  keySpacer: {
    width: 68,
    height: 68,
  },
  keyText: {
    color: '#fff',
    fontSize: 24,
    fontWeight: '600',
  },
  unlockSubmitBtn: {
    marginTop: 18,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 28,
    paddingVertical: 11,
    borderRadius: 22,
  },
  unlockSubmitText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  fingerprintPill: {
    marginTop: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255, 79, 139, 0.2)',
    borderWidth: 1,
    borderColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 22,
  },
  fingerprintPillText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  // Unlocked UI
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingBottom: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#fff',
  },
  countBadge: {
    backgroundColor: 'rgba(255, 79, 139, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  countText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  subtitle: {
    color: '#8E8E9E',
    fontSize: 12,
    marginTop: 3,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  addBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  lockBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 12,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 79, 139, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 79, 139, 0.35)',
    gap: 10,
  },
  lockBannerIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255, 79, 139, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  lockBannerTitle: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  lockBannerSub: {
    color: '#B5B5C3',
    fontSize: 11,
  },
  lockBannerCta: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: '800',
  },
  tabsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 12,
  },
  tabPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.07)',
  },
  tabPillActive: {
    backgroundColor: COLORS.primary,
  },
  tabText: {
    color: '#A1A1B0',
    fontSize: 12,
    fontWeight: '600',
  },
  tabTextActive: {
    color: '#fff',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 120,
    flexGrow: 1,
  },
  emptyCard: {
    marginTop: 48,
    alignItems: 'center',
    padding: 28,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    gap: 10,
  },
  emptyTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
    marginTop: 6,
  },
  emptyText: {
    color: '#8E8E9E',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
  },
  importCtaBtn: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 22,
  },
  importCtaText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  gridCard: {
    width: '48.4%',
    aspectRatio: 1,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#13131A',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    position: 'relative',
  },
  gridTouch: {
    width: '100%',
    height: '100%',
  },
  gridMedia: {
    width: '100%',
    height: '100%',
  },
  videoTile: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0E0E14',
  },
  playCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.65)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoTag: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    backgroundColor: 'rgba(0,0,0,0.68)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  videoTagText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '700',
  },
  sourceBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 79, 139, 0.85)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
  },
  sourceBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '700',
  },
  cardTrashBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.68)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 5,
  },
  // Modals
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.82)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#16161F',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    gap: 12,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '800',
  },
  modalDesc: {
    color: '#A1A1B0',
    fontSize: 13,
    lineHeight: 19,
  },
  pinField: {
    backgroundColor: '#0C0C12',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: '#fff',
    fontSize: 15,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 4,
  },
  switchLabel: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  switchSub: {
    color: '#8E8E9E',
    fontSize: 11,
    marginTop: 2,
  },
  modalBtnsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 4,
  },
  modalCancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  modalSecondaryBtn: {
    paddingVertical: 11,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
  },
  modalCancelText: {
    color: '#ddd',
    fontSize: 13,
    fontWeight: '600',
  },
  modalPrimaryBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
  },
  modalDangerBtn: {
    backgroundColor: COLORS.danger,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 14,
    alignItems: 'center',
  },
  modalDangerOutlineBtn: {
    borderWidth: 1,
    borderColor: COLORS.danger,
    paddingVertical: 11,
    borderRadius: 14,
    alignItems: 'center',
  },
  dangerOutlineText: {
    color: COLORS.danger,
    fontSize: 13,
    fontWeight: '700',
  },
  modalPrimaryText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  subBox: {
    gap: 8,
    padding: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
});
