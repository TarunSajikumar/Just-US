import { storageService } from '../services/storageService';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

// ─── Secure Storage Helpers ────────────────────────────────────────────────

export const saveAuthData = async (token: string, user: any) => {
  try {
    await storageService.setItem('userToken', token);
    await AsyncStorage.setItem('userData', JSON.stringify(user));
  } catch (e) {
    console.error('Error saving auth data', e);
  }
};

export const getAuthData = async () => {
  try {
    const token = await storageService.getItem('userToken');
    const userStr = await AsyncStorage.getItem('userData');
    return {
      token,
      user: userStr ? JSON.parse(userStr) : null,
    };
  } catch (e) {
    console.error('Error getting auth data', e);
    return null;
  }
};

export const clearAuthData = async () => {
  try {
    await storageService.deleteItem('userToken');
    await AsyncStorage.removeItem('userData');
    await AsyncStorage.removeItem('justus-auth-storage');
    await AsyncStorage.clear();
  } catch (e) {
    console.error('Error clearing auth data', e);
  }
};

// ─── Auth Zustand Store ────────────────────────────────────────────────────

interface AuthState {
  token: string | null;
  user: any | null;
  partner: any | null;
  relationshipMode: 'SOLO' | 'COUPLE' | 'NONE';
  /**
   * The single source of truth for all relationship date calculations.
   * Anniversary date is NEVER stored — it is always derived dynamically
   * using the utility functions in src/utils/relationshipUtils.ts.
   */
  relationshipStartDate: string | null;
  partnerNickname: string;
  partnerPingMessage: string;
  notificationsEnabled: boolean;
  setToken: (token: string | null) => void;
  setUser: (user: any | null) => void;
  setPartner: (partner: any | null) => void;
  setRelationshipMode: (mode: 'SOLO' | 'COUPLE' | 'NONE') => void;
  setRelationshipStartDate: (date: string | null) => void;
  setPartnerNickname: (nickname: string) => void;
  setPartnerPingMessage: (message: string) => void;
  setNotificationsEnabled: (enabled: boolean) => void;
  updateUserProfilePicture: (pictureUrl: string | null) => void;
  refreshUser: () => Promise<void>;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      partner: null,
      relationshipMode: 'NONE',
      relationshipStartDate: null,
      partnerNickname: '',
      partnerPingMessage: 'I miss you, where are you? ❤️',
      notificationsEnabled: false,
      setToken: (token) => set({ token }),
      setUser: (user) => set({ user }),
      setPartner: (partner) => set({ partner }),
      setRelationshipMode: (relationshipMode) => set({ relationshipMode }),
      setRelationshipStartDate: (relationshipStartDate) => set({ relationshipStartDate }),
      setPartnerNickname: (partnerNickname) => set({ partnerNickname }),
      setPartnerPingMessage: (partnerPingMessage) => set({ partnerPingMessage }),
      setNotificationsEnabled: (notificationsEnabled) => set({ notificationsEnabled }),
      updateUserProfilePicture: (pictureUrl) =>
        set((state) => {
          const newUser = state.user ? { ...state.user, profile_picture: pictureUrl } : state.user;
          if (newUser) {
            AsyncStorage.setItem('userData', JSON.stringify(newUser)).catch(() => {});
          }
          return { user: newUser };
        }),
      refreshUser: async () => {
        const { authService } = await import('../services/authService');
        await authService.me();
      },
      logout: () => {
        set({
          token: null,
          user: null,
          partner: null,
          relationshipMode: 'NONE',
          relationshipStartDate: null,
          partnerNickname: '',
          partnerPingMessage: 'I miss you, where are you? ❤️',
          notificationsEnabled: false,
        });
      },
    }),
    {
      name: 'justus-auth-storage',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
