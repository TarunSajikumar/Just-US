import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Switch,
  ScrollView,
  Alert,
  Modal,
  TextInput,
  ActivityIndicator,
  Platform,
  KeyboardAvoidingView,
  RefreshControl,
  Linking,
  Image,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { COLORS } from '../../theme/colors';
import { FontAwesome } from '@expo/vector-icons';
import { useAuthStore } from '../../store/authStore';
import { clearAuthData } from '../../store/authStore';
import { authService } from '../../services/authService';
import { userService } from '../../services/userService';
import Toast from 'react-native-toast-message';
import { api } from '../../services/api';
import { AvatarPickerModal } from '../../components/AvatarPickerModal';

interface SettingItemProps {
  icon: string;
  label: string;
  value?: boolean;
  onToggle?: (value: boolean) => void | Promise<void>;
  onPress?: () => void;
  isDestructive?: boolean;
  isLast?: boolean;
  loading?: boolean;
}

const SettingItem = React.memo(({ 
  icon, 
  label, 
  value, 
  onToggle, 
  onPress, 
  isDestructive, 
  isLast,
  loading 
}: SettingItemProps) => {
  const [localLoading, setLocalLoading] = useState(false);
  
  const handleToggle = async (newValue: boolean) => {
    if (onToggle && !loading) {
      setLocalLoading(true);
      try {
        await onToggle(newValue);
      } finally {
        setLocalLoading(false);
      }
    }
  };

  return (
    <TouchableOpacity
      style={[styles.item, isLast && { borderBottomWidth: 0 }]}
      onPress={onPress}
      disabled={!!onToggle || loading || localLoading}
      activeOpacity={onPress ? 0.7 : 1}
    >
      <View style={styles.itemLeft}>
        <View style={[styles.iconContainer, isDestructive && { backgroundColor: 'rgba(239, 68, 68, 0.1)' }]}>
          <FontAwesome name={icon as any} size={18} color={isDestructive ? COLORS.danger : COLORS.primary} />
        </View>
        <Text style={[styles.itemLabel, isDestructive && { color: COLORS.danger }]}>{label}</Text>
      </View>
      {onToggle ? (
        (localLoading || loading) ? (
          <ActivityIndicator size="small" color={COLORS.primary} />
        ) : (
          <Switch
            value={value || false}
            onValueChange={handleToggle}
            trackColor={{ false: '#333', true: COLORS.primary }}
            thumbColor="#fff"
          />
        )
      ) : (
        <FontAwesome name="chevron-right" size={14} color="#555" />
      )}
    </TouchableOpacity>
  );
});

export default function SettingsScreen({ navigation }: any) {
  const logout = useAuthStore((state) => state.logout);
  const setToken = useAuthStore((state) => state.setToken);
  const setUser = useAuthStore((state) => state.setUser);
  const {
    user,
    partner,
    relationshipStartDate,
    partnerNickname,
    setPartnerNickname,
    partnerPingMessage,
    setPartnerPingMessage,
    notificationsEnabled,
    setNotificationsEnabled,
    updateUserProfilePicture,
  } = useAuthStore();
  
  const [darkMode, setDarkMode] = useState(true);
  const [isNicknameModalVisible, setNicknameModalVisible] = useState(false);
  const [isPingModalVisible, setPingModalVisible] = useState(false);
  const [newNickname, setNewNickname] = useState(partnerNickname || '');
  const [newPingMessage, setNewPingMessage] = useState(partnerPingMessage || '');
  const [isSavingNickname, setIsSavingNickname] = useState(false);
  const [isSavingPing, setIsSavingPing] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [language, setLanguage] = useState('en');
  const [fontSize, setFontSize] = useState('medium');
  const [exportingData, setExportingData] = useState(false);
  const [isAvatarPickerVisible, setIsAvatarPickerVisible] = useState(false);

  // ===== COUPLE+ SETTINGS =====
  const [coupleFeatureEnabled, setCoupleFeatureEnabled] = useState(false);
  const [coupleFeatureStatus, setCoupleFeatureStatus] = useState<'pending' | 'active' | 'declined' | null>(null);
  const [coupleStatusFromPartner, setCoupleStatusFromPartner] = useState<'pending' | 'active' | 'declined' | null>(null);
  const [coupleStatusFromMe, setCoupleStatusFromMe] = useState<'pending' | 'active' | 'declined' | null>(null);
  const [isTogglingCoupleFeature, setIsTogglingCoupleFeature] = useState(false);

  // ===== QUICK LOVE BUTTON SETTINGS =====
  const [quickLoveNotifications, setQuickLoveNotifications] = useState(true);
  const [showQuickLoveMessages, setShowQuickLoveMessages] = useState(false);
  const [defaultQuickMessage, setDefaultQuickMessage] = useState('I Love You ❤️');
  const [isSavingDefaultMessage, setIsSavingDefaultMessage] = useState(false);
  const [customQuickMessages, setCustomQuickMessages] = useState<any[]>([]);
  const [newCustomMessageText, setNewCustomMessageText] = useState('');
  const [newCustomMessageEmoji, setNewCustomMessageEmoji] = useState('❤️');
  const [isSavingCustomMessage, setIsSavingCustomMessage] = useState(false);
  
  const nicknameInputRef = useRef<TextInput>(null);
  const pingInputRef = useRef<TextInput>(null);

  const fetchCoupleSettings = useCallback(async () => {
    try {
      const res = await api.get('/couple/settings');
      if (res?.data) {
        setCoupleFeatureStatus(res.data.coupleFeatureStatus);
        setCoupleFeatureEnabled(res.data.coupleFeatureStatus === 'active');
        setCoupleStatusFromPartner(res.data.coupleStatusFromPartner);
        setCoupleStatusFromMe(res.data.coupleStatusFromMe);
      }
    } catch (e) {
      console.log('Failed to fetch settings', e);
    }
  }, []);

  const fetchQuickMessages = useCallback(async () => {
    try {
      const res = await api.get('/couple/quick-love-messages');
      if (res?.data?.success) {
        setCustomQuickMessages(res.data.data);
      }
    } catch (e) {
      console.log('Failed to fetch messages', e);
    }
  }, []);

  // Load preferences on mount
  useEffect(() => {
    userService.getPreferences().then((prefs) => {
      if (prefs?.language) setLanguage(prefs.language);
      if (prefs?.fontSize) setFontSize(prefs.fontSize);
    }).catch(() => { /* silent fail — preferences are non-critical */ });

    api.get('/users/settings/quick-love-default').then((res) => {
      if (res?.data?.defaultMessage) {
        setDefaultQuickMessage(res.data.defaultMessage);
      }
    }).catch(() => {});

    fetchCoupleSettings();
    fetchQuickMessages();
  }, [fetchCoupleSettings, fetchQuickMessages]);

  const handleSaveDefaultQuickMessage = useCallback(async () => {
    setIsSavingDefaultMessage(true);
    try {
      await api.post('/users/settings/quick-love-default', { defaultMessage: defaultQuickMessage });
      Toast.show({ type: 'success', text1: 'Default message saved!' });
    } catch (error) {
      Toast.show({ type: 'error', text1: 'Failed to save' });
    } finally {
      setIsSavingDefaultMessage(false);
    }
  }, [defaultQuickMessage]);

  const formatDate = useCallback((dateString?: string | null) => {
    if (!dateString) return 'Not set';
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return 'Invalid date';
    }
  }, []);

  const getDaysTogether = useCallback((dateString?: string | null) => {
    if (!dateString) return 0;
    try {
      const start = new Date(dateString);
      start.setHours(0, 0, 0, 0);
      const now = new Date();
      now.setHours(0, 0, 0, 0);
      const diffMs = now.getTime() - start.getTime();
      return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
    } catch {
      return 0;
    }
  }, []);

  const daysTogether = useMemo(() => getDaysTogether(relationshipStartDate), [relationshipStartDate, getDaysTogether]);

  const handleEditDate = useCallback(() => {
    navigation.navigate('EditRelationshipDate');
  }, [navigation]);

  const [isProfileOptionsModalVisible, setIsProfileOptionsModalVisible] = useState(false);

  const handlePickProfilePicture = useCallback(async (source: 'camera' | 'library') => {
    setIsProfileOptionsModalVisible(false);
    try {
      let result;
      if (source === 'camera') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          Toast.show({ type: 'error', text1: 'Camera permission required' });
          return;
        }
        result = await ImagePicker.launchCameraAsync({
          allowsEditing: Platform.OS !== 'web',
          aspect: [1, 1],
          quality: 0.7,
          base64: true,
        });
      } else {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          Toast.show({ type: 'error', text1: 'Gallery permission required' });
          return;
        }
        result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          allowsEditing: Platform.OS !== 'web',
          aspect: [1, 1],
          quality: 0.7,
          base64: true,
        });
      }

      if (!result.canceled && result.assets && result.assets[0]) {
        const asset = result.assets[0];
        const imageUri = asset.base64
          ? `data:image/jpeg;base64,${asset.base64}`
          : asset.uri;

        await userService.updateProfilePicture(imageUri);
        updateUserProfilePicture(imageUri);
        Toast.show({ type: 'success', text1: 'Profile Picture Updated! 📸' });
      }
    } catch (err) {
      console.error('Failed to update profile picture:', err);
      Toast.show({ type: 'error', text1: 'Failed to update profile picture' });
    }
  }, [updateUserProfilePicture]);

  const handleProfilePictureOptions = useCallback(() => {
    setIsProfileOptionsModalVisible(true);
  }, []);

  const handleUpdateNickname = useCallback(async () => {
    const trimmedNickname = newNickname.trim();
    if (trimmedNickname.length > 50) {
      Toast.show({ type: 'error', text1: 'Nickname too long', text2: 'Maximum 50 characters' });
      return;
    }
    
    setIsSavingNickname(true);
    try {
      await userService.updatePartnerNickname(trimmedNickname);
      setPartnerNickname(trimmedNickname);
      setNicknameModalVisible(false);
      Toast.show({ type: 'success', text1: 'Nickname updated!', text2: 'Your partner nickname has been saved ❤️' });
    } catch (error: any) {
      Toast.show({ type: 'error', text1: 'Update failed', text2: error?.response?.data?.message || 'Please try again' });
    } finally {
      setIsSavingNickname(false);
    }
  }, [newNickname, setPartnerNickname]);

  const handleUpdatePingMessage = useCallback(async () => {
    const trimmedMessage = newPingMessage.trim();
    if (trimmedMessage.length > 200) {
      Toast.show({ type: 'error', text1: 'Message too long', text2: 'Maximum 200 characters' });
      return;
    }
    
    setIsSavingPing(true);
    try {
      await userService.updatePingMessage(trimmedMessage || "I miss you, where are you? ❤️");
      setPartnerPingMessage(trimmedMessage || "I miss you, where are you? ❤️");
      setPingModalVisible(false);
      Toast.show({ type: 'success', text1: 'Message updated!', text2: 'Your Miss You message has been saved ❤️' });
    } catch (error: any) {
      Toast.show({ type: 'error', text1: 'Update failed', text2: error?.response?.data?.message || 'Please try again' });
    } finally {
      setIsSavingPing(false);
    }
  }, [newPingMessage, setPartnerPingMessage]);

  const handleToggleNotifications = useCallback(async (value: boolean) => {
    try {
      await userService.updateNotificationSettings(value);
      setNotificationsEnabled(value);
      Toast.show({ 
        type: 'success', 
        text1: value ? 'Notifications enabled' : 'Notifications disabled',
        text2: value ? "You'll receive updates from your partner" : "You won't receive notifications"
      });
    } catch (error: any) {
      Toast.show({ type: 'error', text1: 'Update failed', text2: error?.response?.data?.message || 'Please try again' });
      throw error;
    }
  }, [setNotificationsEnabled]);

  const setPartner = useAuthStore((state) => state.setPartner);
  const [isLogoutModalVisible, setIsLogoutModalVisible] = useState(false);
  const [isDeleteModalVisible, setIsDeleteModalVisible] = useState(false);

  const performLogout = useCallback(async () => {
    setIsLoggingOut(true);
    try {
      await clearAuthData();
      setToken(null);
      setUser(null);
      setPartner(null);
      logout();
      await authService.logout();
      Toast.show({ type: 'success', text1: 'Logged out successfully' });
    } catch (error) {
      console.error('Logout error:', error);
      setToken(null);
      setUser(null);
      setPartner(null);
      logout();
    } finally {
      setIsLoggingOut(false);
      setIsLogoutModalVisible(false);
    }
  }, [logout, setToken, setUser, setPartner]);

  const handleLogout = useCallback(() => {
    setIsLogoutModalVisible(true);
  }, []);

  const handleDeleteAccount = useCallback(() => {
    setIsDeleteModalVisible(true);
  }, []);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await authService.me();
      await fetchCoupleSettings();
      await fetchQuickMessages();
    } catch (error) {
      Toast.show({ type: 'error', text1: 'Refresh failed', text2: 'Could not load latest data' });
    } finally {
      setRefreshing(false);
    }
  }, [fetchCoupleSettings, fetchQuickMessages]);

  // ===== CHANGE PASSWORD MODAL STATES & HANDLERS =====
  const [isChangePassModalVisible, setIsChangePassModalVisible] = useState(false);
  const [changePassStep, setChangePassStep] = useState<'otp' | 'password'>('otp');
  const [changePassOtp, setChangePassOtp] = useState('');
  const [changePassNew, setChangePassNew] = useState('');
  const [changePassConfirm, setChangePassConfirm] = useState('');
  const [isSendingChangePassOtp, setIsSendingChangePassOtp] = useState(false);
  const [isVerifyingChangePassOtp, setIsVerifyingChangePassOtp] = useState(false);
  const [isSavingNewPassword, setIsSavingNewPassword] = useState(false);

  // ===== TWO-FACTOR AUTHENTICATION (2FA) STATES & HANDLERS =====
  const [is2FAModalVisible, setIs2FAModalVisible] = useState(false);
  const [twoFactorMethod, setTwoFactorMethod] = useState<'email' | 'whatsapp'>('email');
  const [twoFactorStep, setTwoFactorStep] = useState<'select' | 'otp'>('select');
  const [twoFactorOtp, setTwoFactorOtp] = useState('');
  const [isSending2FAOtp, setIsSending2FAOtp] = useState(false);
  const [isVerifying2FAOtp, setIsVerifying2FAOtp] = useState(false);

  const openChangePasswordModal = useCallback(async () => {
    const emailToUse = user?.email;
    if (!emailToUse) {
      Toast.show({ type: 'error', text1: 'Email required to change password' });
      return;
    }

    setIsSendingChangePassOtp(true);
    try {
      await authService.forgotPassword(emailToUse);
      setChangePassStep('otp');
      setChangePassOtp('');
      setChangePassNew('');
      setChangePassConfirm('');
      setIsChangePassModalVisible(true);
      Toast.show({
        type: 'info',
        text1: 'Verification Code Sent 🔑',
        text2: `OTP sent to ${emailToUse}`,
      });
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text1: 'Failed to send OTP',
        text2: err?.response?.data?.message || 'Please try again',
      });
    } finally {
      setIsSendingChangePassOtp(false);
    }
  }, [user?.email]);

  const handleVerifyChangePassOtp = async () => {
    if (!changePassOtp || changePassOtp.length < 6) {
      Toast.show({ type: 'error', text1: 'Please enter complete 6-digit OTP' });
      return;
    }

    setIsVerifyingChangePassOtp(true);
    try {
      await authService.verifyResetOtp(user.email, changePassOtp.trim());
      setChangePassStep('password');
      Toast.show({ type: 'success', text1: 'OTP Verified ✓', text2: 'Please set your new password' });
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text1: 'Invalid OTP',
        text2: err?.response?.data?.message || 'Please check code and try again',
      });
    } finally {
      setIsVerifyingChangePassOtp(false);
    }
  };

  const handleSaveNewPasswordSubmit = async () => {
    if (!changePassNew || changePassNew.length < 8) {
      Toast.show({ type: 'error', text1: 'Password must be at least 8 characters' });
      return;
    }
    if (changePassNew !== changePassConfirm) {
      Toast.show({ type: 'error', text1: 'Passwords do not match' });
      return;
    }

    setIsSavingNewPassword(true);
    try {
      await authService.resetPassword({
        email: user.email,
        newPassword: changePassNew,
      });
      setIsChangePassModalVisible(false);
      Toast.show({ type: 'success', text1: 'Password Changed Successfully! 🔐' });
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text1: 'Failed to change password',
        text2: err?.response?.data?.message || 'Please try again',
      });
    } finally {
      setIsSavingNewPassword(false);
    }
  };

  const open2FAModal = useCallback(() => {
    setTwoFactorStep('select');
    setTwoFactorOtp('');
    setTwoFactorMethod('email');
    setIs2FAModalVisible(true);
  }, []);

  const handleSend2FAOtp = async () => {
    setIsSending2FAOtp(true);
    try {
      const res = await api.post('/auth/send-2fa-otp', { method: twoFactorMethod });
      setTwoFactorStep('otp');
      Toast.show({
        type: 'success',
        text1: '2FA Code Sent! 🔐',
        text2: res.data?.message || `Verification code sent via ${twoFactorMethod.toUpperCase()}`,
      });
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text1: 'Failed to send 2FA code',
        text2: err?.response?.data?.message || 'Please try again',
      });
    } finally {
      setIsSending2FAOtp(false);
    }
  };

  const handleVerify2FAOtpSubmit = async () => {
    if (!twoFactorOtp || twoFactorOtp.length < 6) {
      Toast.show({ type: 'error', text1: 'Please enter 6-digit OTP' });
      return;
    }

    setIsVerifying2FAOtp(true);
    try {
      const res = await api.post('/auth/verify-2fa-otp', {
        otp: twoFactorOtp.trim(),
        method: twoFactorMethod,
      });

      if (res.data?.success) {
        setUser({ ...user, is2FAEnabled: true, twoFactorMethod });
        setIs2FAModalVisible(false);
        Toast.show({
          type: 'success',
          text1: 'Two-Factor Authentication Enabled! 🛡️',
        });
      }
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text1: '2FA Verification Failed',
        text2: err?.response?.data?.message || 'Invalid or expired code',
      });
    } finally {
      setIsVerifying2FAOtp(false);
    }
  };

  const handleDisable2FA = async () => {
    try {
      await api.post('/auth/toggle-2fa', { enabled: false });
      setUser({ ...user, is2FAEnabled: false });
      setIs2FAModalVisible(false);
      Toast.show({ type: 'info', text1: '2FA Disabled' });
    } catch (err) {
      Toast.show({ type: 'error', text1: 'Failed to disable 2FA' });
    }
  };

  const handlePrivacyPolicy = useCallback(() => {
    Linking.openURL('https://justus.app/privacy').catch(() =>
      navigation.navigate('WebView', { url: 'https://justus.app/privacy', title: 'Privacy Policy' })
    );
  }, [navigation]);

  const handleTermsOfService = useCallback(() => {
    Linking.openURL('https://justus.app/terms').catch(() =>
      navigation.navigate('WebView', { url: 'https://justus.app/terms', title: 'Terms of Service' })
    );
  }, [navigation]);

  const handleContactSupport = useCallback(() => {
    Linking.openURL('mailto:support@justus.app?subject=JustUs%20Support').catch(() =>
      navigation.navigate('ContactSupport')
    );
  }, [navigation]);

  const handleChangeLanguage = useCallback(async (lang: string) => {
    try {
      await userService.updatePreferences({ language: lang });
      setLanguage(lang);
      Toast.show({ type: 'success', text1: `Language set to ${lang.toUpperCase()}` });
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to update language' });
    }
  }, []);

  const handleChangeFontSize = useCallback(async (size: string) => {
    try {
      await userService.updatePreferences({ fontSize: size });
      setFontSize(size);
      Toast.show({ type: 'success', text1: 'Font size updated' });
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to update font size' });
    }
  }, []);

  const handleExportData = useCallback(async () => {
    setExportingData(true);
    try {
      await userService.exportUserData();
      Toast.show({ type: 'success', text1: 'Data export ready', text2: 'Check your email for the download link' });
    } catch {
      Toast.show({ type: 'error', text1: 'Export failed', text2: 'Please try again later' });
    } finally {
      setExportingData(false);
    }
  }, []);

  // ===== COUPLE+ HANDLERS =====

  const handleToggleCoupleFeature = useCallback(async (enabled: boolean) => {
    setIsTogglingCoupleFeature(true);
    try {
      if (enabled) {
        await api.post('/couple/request-feature');
        setCoupleFeatureStatus('pending');
        setCoupleStatusFromMe('pending');
        setCoupleStatusFromPartner(null);
        Toast.show({
          type: 'info',
          text1: 'Request Sent 💕',
          text2: 'Waiting for your partner to accept',
        });
      } else {
        await api.post('/couple/disable-feature');
        setCoupleFeatureStatus(null);
        setCoupleFeatureEnabled(false);
        setCoupleStatusFromMe(null);
        setCoupleStatusFromPartner(null);
        Toast.show({
          type: 'info',
          text1: 'Couple+ Disabled',
        });
      }
    } catch (error: any) {
      Toast.show({ type: 'error', text1: 'Failed to update Couple+ settings' });
    } finally {
      setIsTogglingCoupleFeature(false);
    }
  }, []);

  const handleToggleQuickLoveNotifications = useCallback(async (enabled: boolean) => {
    try {
      await userService.updatePreferences({ quickLoveNotifications: enabled });
      setQuickLoveNotifications(enabled);
      Toast.show({
        type: 'success',
        text1: enabled ? 'Quick Love notifications enabled' : 'Quick Love notifications disabled',
      });
    } catch (error) {
      Toast.show({ type: 'error', text1: 'Failed to update settings' });
    }
  }, []);

  const handleAddCustomQuickMessage = async () => {
    if (!newCustomMessageText.trim()) return;
    setIsSavingCustomMessage(true);
    try {
      const res = await api.post('/couple/quick-love-messages', {
        text: newCustomMessageText.trim(),
        emoji: newCustomMessageEmoji,
      });
      if (res?.data?.success) {
        setCustomQuickMessages((prev) => [res.data.data, ...prev]);
        setNewCustomMessageText('');
        Toast.show({ type: 'success', text1: 'Custom message added!' });
      }
    } catch (e) {
      Toast.show({ type: 'error', text1: 'Failed to add custom message' });
    } finally {
      setIsSavingCustomMessage(false);
    }
  };

  const handleDeleteCustomQuickMessage = async (id: string) => {
    try {
      const res = await api.delete(`/couple/quick-love-messages/${id}`);
      if (res?.data?.success) {
        setCustomQuickMessages((prev) => prev.filter((msg) => msg._id !== id));
        Toast.show({ type: 'success', text1: 'Message deleted!' });
      }
    } catch (e) {
      Toast.show({ type: 'error', text1: 'Failed to delete message' });
    }
  };

  useEffect(() => {
    if (isNicknameModalVisible) {
      setTimeout(() => nicknameInputRef.current?.focus(), 100);
    }
  }, [isNicknameModalVisible]);

  useEffect(() => {
    if (isPingModalVisible) {
      setTimeout(() => pingInputRef.current?.focus(), 100);
    }
  }, [isPingModalVisible]);

  // Dynamic Profile Completion Tracker
  const hasPersonalDetails = Boolean(user?.name);
  const hasRelationshipDetails = Boolean(relationshipStartDate || user?.relationship_status === 'couple');
  const isPairedWithPartner = Boolean(partner || user?.relationship_status === 'couple');
  const hasProfilePhoto = Boolean(user?.profile_picture);

  const completedTasksCount = [
    hasPersonalDetails,
    hasRelationshipDetails,
    isPairedWithPartner,
    hasProfilePhoto,
  ].filter(Boolean).length;

  const profileProgressPercent = Math.round((completedTasksCount / 4) * 100);
  const isProfileComplete = completedTasksCount === 4;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <FontAwesome name="chevron-left" size={20} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.title}>Settings</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView 
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 110 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={COLORS.primary} />
        }
      >
        <View style={styles.userProfileCard}>
          <TouchableOpacity
            style={styles.avatarContainer}
            onPress={handleProfilePictureOptions}
            activeOpacity={0.8}
          >
            {user?.profile_picture ? (
              <Image source={{ uri: user.profile_picture }} style={styles.profileImg} />
            ) : (
              <View style={styles.profileAvatarPlaceholder}>
                <Text style={styles.profileInitials}>
                  {user?.name?.charAt(0).toUpperCase() || 'U'}
                </Text>
              </View>
            )}

            <View style={styles.cameraBadge}>
              <FontAwesome name="camera" size={11} color="#ffffff" />
            </View>
          </TouchableOpacity>

          <Text style={styles.userName}>{user?.name || 'User'}</Text>
          <Text style={styles.userEmail}>{user?.email || user?.phone || 'No contact'}</Text>
          <View style={styles.statusBadge}>
            <View style={[styles.statusDot, { backgroundColor: user?.relationship_status === 'couple' ? COLORS.success : COLORS.subtext }]} />
            <Text style={styles.userStatus}>
              {user?.relationship_status === 'couple' ? 'In a Relationship ❤️' : 'Solo Mode'}
            </Text>
          </View>
        </View>

        {/* Complete Your Profile Tracker Card (Hides automatically when 100% complete) */}
        {!isProfileComplete && (
          <View style={styles.profileTrackerCard}>
            <Text style={styles.trackerTitle}>complete your profile</Text>
            <Text style={styles.trackerSubtitle}>just a few details to personalize Just-Us for you!</Text>

            {/* Progress Bar */}
            <View style={styles.progressBarBg}>
              <View style={[styles.progressBarFill, { width: `${profileProgressPercent}%` }]} />
              <Text style={styles.progressPercentText}>{profileProgressPercent}%</Text>
            </View>

            {/* Checklist */}
            <View style={styles.checklist}>
              <View style={styles.checkItem}>
                <View style={[styles.checkCircle, hasPersonalDetails && styles.checkCircleActive]}>
                  <FontAwesome name={hasPersonalDetails ? "check" : "circle-o"} size={10} color={hasPersonalDetails ? "#ffffff" : "#666"} />
                </View>
                <Text style={[styles.checkText, hasPersonalDetails && styles.checkTextActive]}>complete personal details</Text>
              </View>

              <View style={styles.checkItem}>
                <View style={[styles.checkCircle, hasRelationshipDetails && styles.checkCircleActive]}>
                  <FontAwesome name={hasRelationshipDetails ? "check" : "circle-o"} size={10} color={hasRelationshipDetails ? "#ffffff" : "#666"} />
                </View>
                <Text style={[styles.checkText, hasRelationshipDetails && styles.checkTextActive]}>complete relationship details</Text>
              </View>

              <View style={styles.checkItem}>
                <View style={[styles.checkCircle, isPairedWithPartner && styles.checkCircleActive]}>
                  <FontAwesome name={isPairedWithPartner ? "check" : "circle-o"} size={10} color={isPairedWithPartner ? "#ffffff" : "#666"} />
                </View>
                <Text style={[styles.checkText, isPairedWithPartner && styles.checkTextActive]}>pair with {partner?.name || 'Partner'}</Text>
              </View>

              <View style={styles.checkItem}>
                <View style={[styles.checkCircle, hasProfilePhoto && styles.checkCircleActive]}>
                  <FontAwesome name={hasProfilePhoto ? "check" : "circle-o"} size={10} color={hasProfilePhoto ? "#ffffff" : "#666"} />
                </View>
                <Text style={[styles.checkText, hasProfilePhoto && styles.checkTextActive]}>upload profile photo</Text>
                {!hasProfilePhoto && (
                  <TouchableOpacity
                    style={styles.addBtn}
                    onPress={handleProfilePictureOptions}
                  >
                    <Text style={styles.addBtnText}>add</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </View>
        )}

        {user?.relationship_status === 'couple' && (
          <>
            <Text style={styles.sectionTitle}>RELATIONSHIP ❤️</Text>
            <View style={styles.section}>
              <View style={styles.statusItem}>
                <View style={styles.itemLeft}>
                  <View style={[styles.iconContainer, { backgroundColor: 'rgba(255, 77, 109, 0.1)' }]}>
                    <FontAwesome name="heart" size={18} color={COLORS.primary} />
                  </View>
                  <View>
                    <Text style={styles.itemLabel}>Connected With</Text>
                    <Text style={styles.itemSubLabel}>{partner?.name || 'Partner'}</Text>
                  </View>
                </View>
              </View>

              <TouchableOpacity style={[styles.statusItem, { borderTopWidth: 1, borderTopColor: '#111' }]} onPress={handleEditDate}>
                <View style={styles.itemLeft}>
                  <View style={[styles.iconContainer, { backgroundColor: 'rgba(77, 150, 255, 0.1)' }]}>
                    <FontAwesome name="calendar" size={18} color="#4D96FF" />
                  </View>
                  <View>
                    <Text style={styles.itemLabel}>Since</Text>
                    <Text style={styles.itemSubLabel}>{formatDate(relationshipStartDate)}</Text>
                  </View>
                </View>
                <FontAwesome name="chevron-right" size={14} color="#555" />
              </TouchableOpacity>

              <View style={[styles.statusItem, { borderTopWidth: 1, borderTopColor: '#111' }]}>
                <View style={styles.itemLeft}>
                  <View style={[styles.iconContainer, { backgroundColor: 'rgba(107, 203, 119, 0.1)' }]}>
                    <FontAwesome name="clock-o" size={18} color="#6BCB77" />
                  </View>
                  <View>
                    <Text style={styles.itemLabel}>Days Together</Text>
                    <Text style={styles.itemSubLabel}>{daysTogether} Days</Text>
                  </View>
                </View>
              </View>
            </View>

            <Text style={styles.sectionTitle}>PARTNER NICKNAME ❤️</Text>
            <View style={styles.section}>
              <View style={styles.statusItem}>
                <View style={styles.itemLeft}>
                  <View style={[styles.iconContainer, { backgroundColor: 'rgba(255, 77, 109, 0.1)' }]}>
                    <FontAwesome name="heart" size={18} color={COLORS.primary} />
                  </View>
                  <View>
                    <Text style={styles.itemLabel}>Current Nickname</Text>
                    <Text style={styles.itemSubLabel}>{partnerNickname || 'Not set'}</Text>
                  </View>
                </View>
              </View>
              <TouchableOpacity
                style={styles.editDateBtn}
                onPress={() => {
                  setNewNickname(partnerNickname || '');
                  setNicknameModalVisible(true);
                }}
              >
                <Text style={styles.editDateText}>Edit Nickname</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.sectionTitle}>MISS YOU NOTIFICATION ❤️</Text>
            <View style={styles.section}>
              <View style={styles.statusItem}>
                <View style={styles.itemLeft}>
                  <View style={[styles.iconContainer, { backgroundColor: 'rgba(255, 77, 109, 0.1)' }]}>
                    <FontAwesome name="bell" size={18} color={COLORS.primary} />
                  </View>
                  <View>
                    <Text style={styles.itemLabel}>Current Message</Text>
                    <Text style={styles.itemSubLabel} numberOfLines={2}>
                      {partnerPingMessage || "I miss you, where are you? ❤️"}
                    </Text>
                  </View>
                </View>
              </View>
              <TouchableOpacity
                style={styles.editDateBtn}
                onPress={() => {
                  setNewPingMessage(partnerPingMessage || "I miss you, where are you? ❤️");
                  setPingModalVisible(true);
                }}
              >
                <Text style={styles.editDateText}>Edit Message</Text>
              </TouchableOpacity>
            </View>
          </>
        )}

        {/* ===== COUPLE PREFERENCES ===== */}
        {user?.relationship_status === 'couple' && (
          <>
            <Text style={styles.sectionTitle}>COUPLE PREFERENCES ❤️</Text>
            <View style={styles.section}>
              <SettingItem
                icon="bell"
                label="Quick Love Button"
                value={quickLoveNotifications}
                onToggle={handleToggleQuickLoveNotifications}
              />
              <SettingItem
                icon="heart"
                label="Activity Feed Notifications"
                value={notificationsEnabled}
                onToggle={handleToggleNotifications}
              />
              <SettingItem
                icon="calendar"
                label="Goal Notifications"
                value={notificationsEnabled}
                onToggle={() => {}}
              />
              <SettingItem
                icon="pie-chart"
                label="Poll Notifications"
                value={notificationsEnabled}
                onToggle={() => {}}
              />
              <SettingItem
                icon="gift"
                label="Event Notifications"
                value={notificationsEnabled}
                onToggle={() => {}}
                isLast
              />
            </View>

            <Text style={styles.sectionTitle}>QUICK LOVE SETTINGS ❤️</Text>
            <View style={styles.section}>
              <View style={styles.settingItem}>
                <Text style={styles.settingLabel}>Default Quick Love Message</Text>
                <TextInput
                  style={styles.settingInput}
                  value={defaultQuickMessage}
                  onChangeText={setDefaultQuickMessage}
                  placeholder="I Love You ❤️"
                  placeholderTextColor="#777"
                  maxLength={50}
                />
                <TouchableOpacity 
                  style={styles.saveMessageBtn} 
                  onPress={handleSaveDefaultQuickMessage}
                  disabled={isSavingDefaultMessage}
                >
                  {isSavingDefaultMessage ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Text style={styles.saveMessageBtnText}>Save Default</Text>
                  )}
                </TouchableOpacity>
              </View>
              <Text style={styles.helperText}>
                💡 Single tap sends this message. Long press to choose from options.
              </Text>

              <View style={styles.divider} />

              <TouchableOpacity 
                style={styles.manageMessagesBtn}
                onPress={() => setShowQuickLoveMessages(!showQuickLoveMessages)}
              >
                <FontAwesome name="list" size={16} color={COLORS.primary} style={{ marginRight: 8 }} />
                <Text style={styles.manageMessagesBtnText}>
                  {showQuickLoveMessages ? 'Hide Custom Messages' : 'Manage Custom Messages'}
                </Text>
                <FontAwesome name={showQuickLoveMessages ? 'chevron-up' : 'chevron-down'} size={12} color="#555" />
              </TouchableOpacity>

              {showQuickLoveMessages && (
                <View style={styles.customMessagesListContainer}>
                  {customQuickMessages.map((msg) => (
                    <View key={msg._id} style={styles.customMessageRow}>
                      <Text style={styles.customMessageText}>{msg.emoji} {msg.text}</Text>
                      <TouchableOpacity onPress={() => handleDeleteCustomQuickMessage(msg._id)}>
                        <FontAwesome name="trash" size={16} color={COLORS.danger} />
                      </TouchableOpacity>
                    </View>
                  ))}
                  <View style={styles.addCustomMessageRow}>
                    <TextInput
                      style={styles.emojiInput}
                      value={newCustomMessageEmoji}
                      onChangeText={setNewCustomMessageEmoji}
                      placeholder="❤️"
                      placeholderTextColor="#777"
                      maxLength={4}
                    />
                    <TextInput
                      style={styles.customMessageTextInput}
                      value={newCustomMessageText}
                      onChangeText={setNewCustomMessageText}
                      placeholder="New message text..."
                      placeholderTextColor="#777"
                      maxLength={50}
                    />
                    <TouchableOpacity 
                      style={styles.addMessageSubmitBtn}
                      onPress={handleAddCustomQuickMessage}
                      disabled={isSavingCustomMessage}
                    >
                      {isSavingCustomMessage ? (
                        <ActivityIndicator size="small" color="#fff" />
                      ) : (
                        <FontAwesome name="plus" size={16} color="#fff" />
                      )}
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </View>

            {/* ===== COUPLE+ SETTINGS ===== */}
            <Text style={styles.sectionTitle}>COUPLE+ FEATURES 🔒</Text>
            <View style={styles.section}>
              <View style={styles.coupleFeatureInfo}>
                <Text style={styles.coupleFeatureLabel}>Exclusive Features</Text>
                <Text style={styles.coupleFeatureDesc}>
                  Connection Meter • Couple Questions • Date Ideas • Challenges • Private Wishlist • Position Explorer
                </Text>
              </View>
              {coupleStatusFromPartner === 'pending' ? (
                <View style={styles.pendingRequestContainer}>
                  <Text style={styles.pendingRequestText}>
                    💕 {partner?.name || 'Your partner'} requested to enable Couple+ mode!
                  </Text>
                  <View style={styles.pendingRequestButtons}>
                    <TouchableOpacity
                      style={[styles.requestBtn, styles.acceptBtn]}
                      onPress={async () => {
                        setIsTogglingCoupleFeature(true);
                        try {
                          await api.post('/couple/accept-feature');
                          await fetchCoupleSettings();
                          Toast.show({ type: 'success', text1: 'Couple+ Enabled! 🎉' });
                        } catch (error) {
                          Toast.show({ type: 'error', text1: 'Failed to accept' });
                        } finally {
                          setIsTogglingCoupleFeature(false);
                        }
                      }}
                    >
                      <Text style={styles.requestBtnText}>Accept</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.requestBtn, styles.declineBtn]}
                      onPress={async () => {
                        setIsTogglingCoupleFeature(true);
                        try {
                          await api.post('/couple/decline-feature');
                          await fetchCoupleSettings();
                          Toast.show({ type: 'info', text1: 'Request Declined' });
                        } catch (error) {
                          Toast.show({ type: 'error', text1: 'Failed to decline' });
                        } finally {
                          setIsTogglingCoupleFeature(false);
                        }
                      }}
                    >
                      <Text style={styles.requestBtnText}>Decline</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <>
                  <SettingItem
                    icon="lock"
                    label={
                      coupleFeatureStatus === 'active'
                        ? 'Couple+ Active ✓'
                        : coupleFeatureStatus === 'pending'
                        ? 'Request Pending...'
                        : 'Enable Couple+'
                    }
                    value={coupleFeatureEnabled || coupleFeatureStatus === 'active'}
                    onToggle={handleToggleCoupleFeature}
                    loading={isTogglingCoupleFeature}
                    isLast
                  />
                  {coupleFeatureStatus === 'pending' && (
                    <Text style={styles.coupleFeaturePending}>
                      ⏳ Waiting for {partner?.name || 'your partner'} to accept
                    </Text>
                  )}
                </>
              )}
            </View>
          </>
        )}

        <Text style={styles.sectionTitle}>PREFERENCES</Text>
        <View style={styles.section}>
          <SettingItem
            icon="moon-o"
            label="Dark Mode"
            value={darkMode}
            onToggle={setDarkMode}
          />
          <SettingItem
            icon="bell-o"
            label="Push Notifications"
            value={notificationsEnabled}
            onToggle={handleToggleNotifications}
          />
          <SettingItem
            icon="language"
            label={`Language: ${language.toUpperCase()}`}
            onPress={() =>
              Alert.alert('Language', 'Choose your language', [
                { text: 'English', onPress: () => handleChangeLanguage('en') },
                { text: 'Spanish', onPress: () => handleChangeLanguage('es') },
                { text: 'French', onPress: () => handleChangeLanguage('fr') },
                { text: 'Cancel', style: 'cancel' },
              ])
            }
          />
          <SettingItem
            icon="text-height"
            label={`Font Size: ${fontSize.charAt(0).toUpperCase() + fontSize.slice(1)}`}
            onPress={() =>
              Alert.alert('Font Size', 'Choose font size', [
                { text: 'Small', onPress: () => handleChangeFontSize('small') },
                { text: 'Medium', onPress: () => handleChangeFontSize('medium') },
                { text: 'Large', onPress: () => handleChangeFontSize('large') },
                { text: 'Cancel', style: 'cancel' },
              ])
            }
            isLast
          />
        </View>

        <Text style={styles.sectionTitle}>DATA MANAGEMENT</Text>
        <View style={styles.section}>
          <SettingItem
            icon="download"
            label={exportingData ? 'Exporting...' : 'Export My Data'}
            onPress={handleExportData}
            loading={exportingData}
          />
          <SettingItem
            icon="trash"
            label="Clear Cache"
            onPress={() =>
              Alert.alert('Clear Cache', 'This will clear temporary files. Your data will not be deleted.', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Clear', onPress: () => Toast.show({ type: 'success', text1: 'Cache cleared' }) },
              ])
            }
            isLast
          />
        </View>

        <Text style={styles.sectionTitle}>SECURITY</Text>
        <View style={styles.section}>
          <SettingItem icon="lock" label="Change Password" onPress={openChangePasswordModal} />
          <SettingItem
            icon="mobile"
            label={user?.is2FAEnabled ? "Two-Factor Authentication (Active ✓)" : "Two-Factor Authentication"}
            onPress={open2FAModal}
            isLast
          />
        </View>

        <Text style={styles.sectionTitle}>ABOUT</Text>
        <View style={styles.section}>
          <SettingItem icon="file-text-o" label="Privacy Policy" onPress={handlePrivacyPolicy} />
          <SettingItem icon="file-text-o" label="Terms of Service" onPress={handleTermsOfService} />
          <SettingItem icon="envelope-o" label="Contact Support" onPress={handleContactSupport} />
          <SettingItem icon="info-circle" label="Version 2.0.0" onPress={() => {}} isLast />
        </View>

        <Text style={styles.sectionTitle}>ACCOUNT</Text>
        <View style={styles.section}>
          <SettingItem 
            icon="sign-out" 
            label="Logout" 
            onPress={handleLogout} 
            isDestructive 
            loading={isLoggingOut}
          />
          <SettingItem 
            icon="trash" 
            label="Delete Account" 
            onPress={handleDeleteAccount} 
            isDestructive 
            isLast
            loading={isDeletingAccount}
          />
        </View>

        <View style={styles.footer}>
          <Text style={styles.version}>JUST US v1.0.0</Text>
          <Text style={styles.madeWith}>Made with ❤️ for Lovers</Text>
        </View>
      </ScrollView>

      {/* Nickname Modal */}
      <Modal
        visible={isNicknameModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setNicknameModalVisible(false)}
      >
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Partner Nickname ❤️</Text>
            <Text style={styles.modalSubtitle}>What do you call your partner? (Optional)</Text>
            <TextInput
              ref={nicknameInputRef}
              style={styles.modalInput}
              value={newNickname}
              onChangeText={setNewNickname}
              placeholder="e.g. Teddy, Honey, My Love"
              placeholderTextColor="#777"
              maxLength={50}
              returnKeyType="done"
              onSubmitEditing={handleUpdateNickname}
            />
            <Text style={styles.charCount}>{newNickname.length}/50</Text>
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => setNicknameModalVisible(false)}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.saveButton, isSavingNickname && styles.disabledButton]}
                onPress={handleUpdateNickname}
                disabled={isSavingNickname}
              >
                {isSavingNickname ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.saveButtonText}>Save</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Ping Message Modal */}
      <Modal
        visible={isPingModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setPingModalVisible(false)}
      >
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Miss You Message ❤️</Text>
            <Text style={styles.modalSubtitle}>Customize your "Miss You" ping message</Text>
            <TextInput
              ref={pingInputRef}
              style={[styles.modalInput, styles.multilineInput]}
              value={newPingMessage}
              onChangeText={setNewPingMessage}
              placeholder="e.g. Thinking about you ❤️"
              placeholderTextColor="#777"
              multiline
              maxLength={200}
              returnKeyType="done"
            />
            <Text style={styles.charCount}>{newPingMessage.length}/200</Text>
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => setPingModalVisible(false)}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.saveButton, isSavingPing && styles.disabledButton]}
                onPress={handleUpdatePingMessage}
                disabled={isSavingPing}
              >
                {isSavingPing ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.saveButtonText}>Save</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ─── Avatar Picker Modal ─────────────────────────────── */}
      <AvatarPickerModal
        visible={isAvatarPickerVisible}
        onClose={() => setIsAvatarPickerVisible(false)}
        onSelectAvatar={async (avatar) => {
          try {
            await userService.updateProfilePicture(avatar.uri);
            updateUserProfilePicture(avatar.uri);
            Toast.show({
              type: 'success',
              text1: 'Avatar Updated! 🎨',
            });
          } catch (err) {
            Toast.show({ type: 'error', text1: 'Failed to update avatar' });
          }
        }}
      />

      {/* ─── Change Password Modal ─────────────────────────── */}
      <Modal
        visible={isChangePassModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIsChangePassModalVisible(false)}
      >
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Change Password 🔐</Text>
            <Text style={styles.modalSubtitle}>
              {changePassStep === 'otp'
                ? `Enter the 6-digit OTP sent to your email (${user?.email || 'account email'})`
                : 'Set your new account password'}
            </Text>

            {changePassStep === 'otp' ? (
              <>
                <TextInput
                  style={styles.modalInput}
                  value={changePassOtp}
                  onChangeText={setChangePassOtp}
                  placeholder="Enter 6-digit OTP"
                  placeholderTextColor="#777"
                  keyboardType="number-pad"
                  maxLength={6}
                />
                <View style={[styles.modalButtons, { marginTop: 20 }]}>
                  <TouchableOpacity
                    style={[styles.modalButton, styles.cancelButton]}
                    onPress={() => setIsChangePassModalVisible(false)}
                  >
                    <Text style={styles.cancelButtonText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.modalButton, styles.saveButton, isVerifyingChangePassOtp && styles.disabledButton]}
                    onPress={handleVerifyChangePassOtp}
                    disabled={isVerifyingChangePassOtp}
                  >
                    {isVerifyingChangePassOtp ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <Text style={styles.saveButtonText}>Verify OTP</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </>
            ) : (
              <>
                <TextInput
                  style={[styles.modalInput, { marginBottom: 12 }]}
                  value={changePassNew}
                  onChangeText={setChangePassNew}
                  placeholder="New Password (min 8 chars)"
                  placeholderTextColor="#777"
                  secureTextEntry
                />
                <TextInput
                  style={styles.modalInput}
                  value={changePassConfirm}
                  onChangeText={setChangePassConfirm}
                  placeholder="Confirm New Password"
                  placeholderTextColor="#777"
                  secureTextEntry
                />
                <View style={[styles.modalButtons, { marginTop: 20 }]}>
                  <TouchableOpacity
                    style={[styles.modalButton, styles.cancelButton]}
                    onPress={() => setIsChangePassModalVisible(false)}
                  >
                    <Text style={styles.cancelButtonText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.modalButton, styles.saveButton, isSavingNewPassword && styles.disabledButton]}
                    onPress={handleSaveNewPasswordSubmit}
                    disabled={isSavingNewPassword}
                  >
                    {isSavingNewPassword ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <Text style={styles.saveButtonText}>Save Password</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ─── Two-Factor Authentication Modal ────────────────────── */}
      <Modal
        visible={is2FAModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIs2FAModalVisible(false)}
      >
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Two-Factor Authentication 🛡️</Text>
            <Text style={styles.modalSubtitle}>
              {user?.is2FAEnabled
                ? '2FA is currently ENABLED on your account'
                : twoFactorStep === 'select'
                ? 'Choose how to receive 2FA security verification codes'
                : `Enter the 6-digit code sent via ${twoFactorMethod.toUpperCase()}`}
            </Text>

            {user?.is2FAEnabled ? (
              <View style={{ gap: 16 }}>
                <View style={styles.statusBadge2FA}>
                  <FontAwesome name="check-circle" size={18} color="#4CAF50" />
                  <Text style={styles.statusText2FA}>2FA Protection Active ({user?.twoFactorMethod?.toUpperCase() || 'EMAIL'})</Text>
                </View>
                <View style={styles.modalButtons}>
                  <TouchableOpacity
                    style={[styles.modalButton, styles.cancelButton]}
                    onPress={() => setIs2FAModalVisible(false)}
                  >
                    <Text style={styles.cancelButtonText}>Close</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.modalButton, { backgroundColor: '#FF4444' }]}
                    onPress={handleDisable2FA}
                  >
                    <Text style={styles.saveButtonText}>Disable 2FA</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : twoFactorStep === 'select' ? (
              <View style={{ gap: 14 }}>
                <TouchableOpacity
                  style={[styles.channelCard, twoFactorMethod === 'email' && styles.channelCardActive]}
                  onPress={() => setTwoFactorMethod('email')}
                >
                  <FontAwesome name="envelope-o" size={20} color={twoFactorMethod === 'email' ? COLORS.primary : '#888'} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.channelTitle}>Email Verification</Text>
                    <Text style={styles.channelDesc}>{user?.email || 'Registered Email'}</Text>
                  </View>
                  {twoFactorMethod === 'email' && <FontAwesome name="check-circle" size={18} color={COLORS.primary} />}
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.channelCard, twoFactorMethod === 'whatsapp' && styles.channelCardActive]}
                  onPress={() => setTwoFactorMethod('whatsapp')}
                >
                  <FontAwesome name="whatsapp" size={20} color={twoFactorMethod === 'whatsapp' ? '#25D366' : '#888'} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.channelTitle}>WhatsApp / SMS Verification</Text>
                    <Text style={styles.channelDesc}>{user?.phone || 'Registered Phone Number'}</Text>
                  </View>
                  {twoFactorMethod === 'whatsapp' && <FontAwesome name="check-circle" size={18} color="#25D366" />}
                </TouchableOpacity>

                <View style={[styles.modalButtons, { marginTop: 10 }]}>
                  <TouchableOpacity
                    style={[styles.modalButton, styles.cancelButton]}
                    onPress={() => setIs2FAModalVisible(false)}
                  >
                    <Text style={styles.cancelButtonText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.modalButton, styles.saveButton, isSending2FAOtp && styles.disabledButton]}
                    onPress={handleSend2FAOtp}
                    disabled={isSending2FAOtp}
                  >
                    {isSending2FAOtp ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <Text style={styles.saveButtonText}>Send Code</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <>
                <TextInput
                  style={styles.modalInput}
                  value={twoFactorOtp}
                  onChangeText={setTwoFactorOtp}
                  placeholder="Enter 6-digit 2FA code"
                  placeholderTextColor="#777"
                  keyboardType="number-pad"
                  maxLength={6}
                />
                <View style={[styles.modalButtons, { marginTop: 20 }]}>
                  <TouchableOpacity
                    style={[styles.modalButton, styles.cancelButton]}
                    onPress={() => setTwoFactorStep('select')}
                  >
                    <Text style={styles.cancelButtonText}>Back</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.modalButton, styles.saveButton, isVerifying2FAOtp && styles.disabledButton]}
                    onPress={handleVerify2FAOtpSubmit}
                    disabled={isVerifying2FAOtp}
                  >
                    {isVerifying2FAOtp ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <Text style={styles.saveButtonText}>Enable 2FA</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ─── Custom Logout Confirmation Modal ─────────────────── */}
      <Modal
        visible={isLogoutModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setIsLogoutModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.confirmModalContent}>
            <View style={styles.confirmIconContainer}>
              <FontAwesome name="sign-out" size={24} color="#FF2D55" />
            </View>

            <Text style={styles.confirmTitle}>Leaving So Soon? 🥺💕</Text>
            <Text style={styles.confirmSubtitle}>
              Leaving already? Guess I'll have to find a way to make you stay... Don't make me miss you too much! 😉 💕
            </Text>

            <View style={styles.confirmButtons}>
              <TouchableOpacity
                style={[styles.confirmBtn, styles.confirmCancelBtn]}
                onPress={() => setIsLogoutModalVisible(false)}
                disabled={isLoggingOut}
              >
                <Text style={styles.confirmCancelText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.confirmBtn, styles.confirmActionBtn, isLoggingOut && styles.disabledButton]}
                onPress={performLogout}
                disabled={isLoggingOut}
              >
                {isLoggingOut ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.confirmActionText}>Logout</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ─── Custom Delete Account Modal ──────────────────────── */}
      <Modal
        visible={isDeleteModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setIsDeleteModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.confirmModalContent}>
            <View style={[styles.confirmIconContainer, { backgroundColor: 'rgba(239, 68, 68, 0.15)' }]}>
              <FontAwesome name="trash" size={24} color="#EF4444" />
            </View>

            <Text style={styles.confirmTitle}>Delete Account</Text>
            <Text style={styles.confirmSubtitle}>
              ⚠️ Danger: This action is permanent and cannot be undone. All your messages, memories, and relationship data will be deleted.
            </Text>

            <View style={styles.confirmButtons}>
              <TouchableOpacity
                style={[styles.confirmBtn, styles.confirmCancelBtn]}
                onPress={() => setIsDeleteModalVisible(false)}
                disabled={isDeletingAccount}
              >
                <Text style={styles.confirmCancelText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.confirmBtn, { backgroundColor: '#EF4444' }, isDeletingAccount && styles.disabledButton]}
                onPress={async () => {
                  setIsDeletingAccount(true);
                  try {
                    await api.delete('/auth/account');
                    await clearAuthData();
                    setToken(null);
                    setUser(null);
                    logout();
                    Toast.show({ type: 'success', text1: 'Account deleted permanently' });
                  } catch (error: any) {
                    Toast.show({
                      type: 'error',
                      text1: 'Delete failed',
                      text2: error?.response?.data?.message || 'Please contact support',
                    });
                  } finally {
                    setIsDeletingAccount(false);
                    setIsDeleteModalVisible(false);
                  }
                }}
                disabled={isDeletingAccount}
              >
                {isDeletingAccount ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.confirmActionText}>Delete Account</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ─── Profile Picture Options Modal ────────────────────── */}
      <Modal
        visible={isProfileOptionsModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIsProfileOptionsModalVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setIsProfileOptionsModalVisible(false)}
        >
          <View style={styles.profileOptionContent}>
            <Text style={styles.modalTitle}>Profile Picture 📸</Text>
            <Text style={styles.modalSubtitle}>Update your avatar photo shown across the app</Text>

            <TouchableOpacity
              style={styles.profileOptionItem}
              onPress={() => handlePickProfilePicture('library')}
            >
              <View style={[styles.iconContainer, { backgroundColor: 'rgba(255, 92, 151, 0.14)' }]}>
                <FontAwesome name="image" size={18} color={COLORS.primary} />
              </View>
              <Text style={styles.profileOptionText}>Choose from Gallery</Text>
              <FontAwesome name="chevron-right" size={12} color="#555" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.profileOptionItem}
              onPress={() => handlePickProfilePicture('camera')}
            >
              <View style={[styles.iconContainer, { backgroundColor: 'rgba(77, 150, 255, 0.14)' }]}>
                <FontAwesome name="camera" size={18} color="#4D96FF" />
              </View>
              <Text style={styles.profileOptionText}>Take Photo with Camera</Text>
              <FontAwesome name="chevron-right" size={12} color="#555" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.profileOptionItem}
              onPress={() => {
                setIsProfileOptionsModalVisible(false);
                setIsAvatarPickerVisible(true);
              }}
            >
              <View style={[styles.iconContainer, { backgroundColor: 'rgba(107, 203, 119, 0.14)' }]}>
                <FontAwesome name="paint-brush" size={18} color="#6BCB77" />
              </View>
              <Text style={styles.profileOptionText}>Choose 3D Clay Avatar</Text>
              <FontAwesome name="chevron-right" size={12} color="#555" />
            </TouchableOpacity>

            {user?.profile_picture && (
              <TouchableOpacity
                style={[styles.profileOptionItem, { borderBottomWidth: 0 }]}
                onPress={async () => {
                  setIsProfileOptionsModalVisible(false);
                  await userService.updateProfilePicture(null);
                  updateUserProfilePicture(null);
                  Toast.show({ type: 'info', text1: 'Profile picture removed' });
                }}
              >
                <View style={[styles.iconContainer, { backgroundColor: 'rgba(239, 68, 68, 0.14)' }]}>
                  <FontAwesome name="trash" size={18} color={COLORS.danger} />
                </View>
                <Text style={[styles.profileOptionText, { color: COLORS.danger }]}>Remove Photo</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.profileOptionCancelBtn}
              onPress={() => setIsProfileOptionsModalVisible(false)}
            >
              <Text style={styles.confirmCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background, paddingTop: 60 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginBottom: 20 },
  backButton: { padding: 8 },
  title: { color: '#fff', fontSize: 24, fontWeight: 'bold' },
  
  userProfileCard: { alignItems: 'center', marginBottom: 20, paddingVertical: 10 },
  avatarContainer: {
    width: 86,
    height: 86,
    borderRadius: 43,
    marginBottom: 12,
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileImg: {
    width: 86,
    height: 86,
    borderRadius: 43,
    borderWidth: 2,
    borderColor: COLORS.primary,
  },
  profileAvatarPlaceholder: {
    width: 86,
    height: 86,
    borderRadius: 43,
    backgroundColor: '#FF2D55',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FF2D55',
  },
  profileInitials: {
    color: '#ffffff',
    fontSize: 32,
    fontWeight: '800',
  },
  cameraBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.background,
    elevation: 4,
  },
  userAvatar: { marginBottom: 12 },
  userName: { color: '#fff', fontSize: 22, fontWeight: 'bold' },
  userEmail: { color: COLORS.subtext, fontSize: 14, marginTop: 4 },
  statusBadge: { flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 6 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  userStatus: { color: COLORS.subtext, fontSize: 13 },
  
  sectionTitle: { color: COLORS.subtext, fontSize: 12, fontWeight: 'bold', marginLeft: 20, marginBottom: 8, marginTop: 8, letterSpacing: 1.5 },
  section: { backgroundColor: COLORS.card, marginHorizontal: 16, borderRadius: 20, overflow: 'hidden', marginBottom: 20 },
  
  item: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderBottomWidth: 1, borderBottomColor: '#1a1a1a' },
  statusItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16 },
  itemLeft: { flexDirection: 'row', alignItems: 'center' },
  iconContainer: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 14 },
  itemLabel: { color: COLORS.subtext, fontSize: 12, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 0.5 },
  itemSubLabel: { color: '#fff', fontSize: 16, fontWeight: '600', marginTop: 2 },
  
  editDateBtn: { padding: 14, alignItems: 'center', borderTopWidth: 1, borderTopColor: '#1a1a1a' },
  editDateText: { color: COLORS.primary, fontWeight: 'bold', fontSize: 14 },
  
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { backgroundColor: COLORS.card, borderRadius: 24, padding: 24, width: '85%', maxWidth: 400, borderWidth: 1, borderColor: COLORS.border },
  modalTitle: { color: '#fff', fontSize: 20, fontWeight: 'bold', marginBottom: 8, textAlign: 'center' },
  modalSubtitle: { color: COLORS.subtext, fontSize: 13, textAlign: 'center', marginBottom: 20 },
  modalInput: { backgroundColor: '#111', color: '#fff', borderRadius: 12, padding: 14, fontSize: 16, borderWidth: 1, borderColor: COLORS.border },
  multilineInput: { minHeight: 100, textAlignVertical: 'top' },
  charCount: { color: COLORS.subtext, fontSize: 11, textAlign: 'right', marginTop: 8, marginBottom: 16 },
  modalButtons: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  modalButton: { flex: 1, paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
  cancelButton: { backgroundColor: 'transparent', borderWidth: 1, borderColor: COLORS.border },
  saveButton: { backgroundColor: COLORS.primary },
  cancelButtonText: { color: COLORS.subtext, fontWeight: 'bold' },
  saveButtonText: { color: '#fff', fontWeight: 'bold' },
  disabledButton: { opacity: 0.6 },

  // ===== COUPLE FEATURE STYLES =====
  coupleFeatureInfo: {
    backgroundColor: 'rgba(255,77,109,0.08)',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,77,109,0.15)',
  },
  coupleFeatureLabel: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  coupleFeatureDesc: {
    color: COLORS.subtext,
    fontSize: 11,
    lineHeight: 16,
  },
  coupleFeaturePending: {
    color: COLORS.subtext,
    fontSize: 11,
    marginTop: 10,
    paddingHorizontal: 16,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  
  footer: { alignItems: 'center', marginVertical: 40 },
  version: { color: COLORS.subtext, fontSize: 12, fontWeight: 'bold' },
  madeWith: { color: '#444', fontSize: 12, marginTop: 5 },
  settingItem: {
    padding: 16,
    gap: 10,
  },
  settingLabel: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  settingInput: {
    backgroundColor: '#111',
    color: '#fff',
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  saveMessageBtn: {
    backgroundColor: COLORS.primary,
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  // Profile Tracker Card Styles
  profileTrackerCard: {
    backgroundColor: '#091220',
    borderRadius: 20,
    padding: 18,
    marginHorizontal: 20,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#172740',
  },
  trackerTitle: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '700',
  },
  trackerSubtitle: {
    color: '#8E9BAE',
    fontSize: 13,
    marginTop: 4,
    marginBottom: 14,
  },
  progressBarBg: {
    height: 18,
    backgroundColor: '#16243A',
    borderRadius: 9,
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: 16,
    position: 'relative',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#FF2D55',
    borderRadius: 9,
  },
  progressPercentText: {
    position: 'absolute',
    left: 10,
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '700',
  },
  checklist: {
    gap: 12,
  },
  checkItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  checkCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#192842',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  checkCircleActive: {
    backgroundColor: '#4CAF50',
  },
  checkText: {
    color: '#666666',
    fontSize: 13,
    flex: 1,
  },
  checkTextActive: {
    color: '#ffffff',
    textDecorationLine: 'line-through',
    opacity: 0.7,
  },
  addBtn: {
    backgroundColor: '#192842',
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#283E63',
  },
  addBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
  saveMessageBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  helperText: {
    color: COLORS.subtext,
    fontSize: 11,
    lineHeight: 16,
    paddingHorizontal: 16,
    paddingBottom: 16,
    marginTop: -8,
  },
  divider: {
    height: 1,
    backgroundColor: '#1a1a1a',
    marginVertical: 12,
  },
  manageMessagesBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  manageMessagesBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
    marginLeft: 8,
  },
  customMessagesListContainer: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    gap: 12,
  },
  customMessageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255,255,255,0.02)',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  customMessageText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
  },
  addCustomMessageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  emojiInput: {
    backgroundColor: '#111',
    color: '#fff',
    borderRadius: 12,
    padding: 10,
    fontSize: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    width: 50,
    textAlign: 'center',
  },
  customMessageTextInput: {
    flex: 1,
    backgroundColor: '#111',
    color: '#fff',
    borderRadius: 12,
    padding: 10,
    fontSize: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  addMessageSubmitBtn: {
    backgroundColor: COLORS.primary,
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingRequestContainer: {
    padding: 16,
    alignItems: 'center',
    gap: 12,
  },
  pendingRequestText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 20,
  },
  pendingRequestButtons: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  requestBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptBtn: {
    backgroundColor: COLORS.primary,
  },
  declineBtn: {
    backgroundColor: '#333',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  requestBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  channelCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#111111',
    borderWidth: 1,
    borderColor: '#333333',
    borderRadius: 14,
    padding: 14,
  },
  channelCardActive: {
    borderColor: COLORS.primary,
    backgroundColor: 'rgba(255, 45, 85, 0.08)',
  },
  channelTitle: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  channelDesc: {
    color: '#888888',
    fontSize: 12,
    marginTop: 2,
  },
  statusBadge2FA: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(76, 175, 80, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(76, 175, 80, 0.3)',
    borderRadius: 12,
    padding: 14,
  },
  statusText2FA: {
    color: '#4CAF50',
    fontSize: 13,
    fontWeight: 'bold',
  },
  confirmModalContent: {
    backgroundColor: '#14141F',
    borderRadius: 24,
    padding: 24,
    width: '85%',
    maxWidth: 380,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2A2A38',
  },
  confirmIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(255, 45, 85, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  confirmTitle: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 8,
    textAlign: 'center',
  },
  confirmSubtitle: {
    color: '#8E9BAE',
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    marginBottom: 24,
  },
  confirmButtons: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  confirmBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmCancelBtn: {
    backgroundColor: '#22222E',
    borderWidth: 1,
    borderColor: '#333344',
  },
  confirmActionBtn: {
    backgroundColor: '#FF2D55',
  },
  confirmCancelText: {
    color: '#aaaaaa',
    fontWeight: 'bold',
    fontSize: 14,
  },
  confirmActionText: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 14,
  },
  profileOptionContent: {
    backgroundColor: '#14141F',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    borderWidth: 1,
    borderColor: '#2A2A38',
  },
  profileOptionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#222230',
  },
  profileOptionText: {
    flex: 1,
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '600',
    marginLeft: 12,
  },
  profileOptionCancelBtn: {
    marginTop: 20,
    backgroundColor: '#22222E',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
