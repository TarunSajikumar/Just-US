import { Platform } from 'react-native';
import { File as ExpoFile } from 'expo-file-system';
import { api } from './api';

export interface GalleryLockStatus {
  isLockEnabled: boolean;
  hasPin: boolean;
  pinLength: number;
  biometricEnabled: boolean;
  lockedUntil: string | null;
}

export interface HiddenMediaItem {
  id: string;
  user_id: string;
  couple_id: string | null;
  media_url: string;
  media_type: 'photo' | 'video';
  caption: string | null;
  source: 'local_import' | 'chat';
  source_message_id: string | null;
  original_filename: string | null;
  created_at: string;
}

const UPLOAD_TIMEOUT = 120000;

const EXT_FROM_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/heic': 'heic',
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/webm': 'webm',
};

const MIME_FROM_EXT: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  heic: 'image/heic',
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  m4v: 'video/mp4',
  webm: 'video/webm',
};

const deriveFilenameAndMime = (
  uri: string,
  mediaType: 'photo' | 'video',
  providedName?: string | null,
  providedMime?: string | null
) => {
  const fallbackExt = mediaType === 'video' ? 'mp4' : 'jpg';
  const fallbackMime = mediaType === 'video' ? 'video/mp4' : 'image/jpeg';
  const rawName = (providedName || uri.split('?')[0].split('/').pop() || '').trim();
  const rawExt = rawName.includes('.') ? rawName.split('.').pop()?.toLowerCase() : undefined;
  const baseMime = providedMime?.split(';')[0]?.trim().toLowerCase();
  const mimeType = baseMime || (rawExt && MIME_FROM_EXT[rawExt]) || fallbackMime;
  const ext = rawExt || EXT_FROM_MIME[mimeType] || fallbackExt;
  const safeBase = rawName && rawName.includes('.') ? rawName : `hidden_${Date.now()}.${ext}`;
  return { filename: safeBase, mimeType };
};

const prepareFileForUpload = async (uri: string, filename: string, mimeType: string) => {
  if (Platform.OS === 'web') {
    if (uri.startsWith('data:')) {
      const arr = uri.split(',');
      const mime = arr[0].match(/:(.*?);/)?.[1] || mimeType;
      const bstr = atob(arr[1]);
      let n = bstr.length;
      const u8arr = new Uint8Array(n);
      while (n--) {
        u8arr[n] = bstr.charCodeAt(n);
      }
      return new File([u8arr], filename, { type: mime });
    }
    const res = await fetch(uri);
    const blob = await res.blob();
    const resolvedMime = (blob.type && blob.type.split(';')[0]) || mimeType;
    return new File([blob], filename, { type: resolvedMime });
  }
  return {
    uri,
    name: filename,
    type: mimeType,
  } as any;
};

export const cleanupTempPickedUri = (uri: string) => {
  if (!uri) return;
  if (Platform.OS === 'web') {
    if (uri.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(uri);
      } catch {
        // ignore
      }
    }
    return;
  }
  if (uri.startsWith('file://')) {
    try {
      const file = new ExpoFile(uri);
      if (file.exists) {
        file.delete();
      }
    } catch {
      // ignore if URI isn't deletable app cache
    }
  }
};

export const hiddenGalleryService = {
  getLockStatus: async (): Promise<GalleryLockStatus> => {
    const res = await api.get('/hidden-gallery/lock');
    return res.data;
  },

  setupLock: async (pin: string, biometricEnabled: boolean): Promise<GalleryLockStatus> => {
    const res = await api.post('/hidden-gallery/lock/setup', { pin, biometricEnabled });
    return res.data.lock;
  },

  verifyPin: async (pin: string): Promise<{ success: boolean }> => {
    const res = await api.post('/hidden-gallery/lock/verify', { pin });
    return res.data;
  },

  verifyBiometric: async (): Promise<{ success: boolean }> => {
    const res = await api.post('/hidden-gallery/lock/verify', { biometric: true });
    return res.data;
  },

  changePin: async (oldPin: string, newPin: string): Promise<GalleryLockStatus> => {
    const res = await api.put('/hidden-gallery/lock/change-pin', { oldPin, newPin });
    return res.data.lock;
  },

  updateLockSettings: async (payload: {
    isLockEnabled?: boolean;
    biometricEnabled?: boolean;
    pin?: string;
  }): Promise<GalleryLockStatus> => {
    const res = await api.put('/hidden-gallery/lock/settings', payload);
    return res.data.lock;
  },

  getHiddenMedia: async (): Promise<HiddenMediaItem[]> => {
    const res = await api.get('/hidden-gallery');
    return res.data.items ?? [];
  },

  importMedia: async (
    uri: string,
    mediaType: 'photo' | 'video',
    options?: {
      mimeType?: string | null;
      fileName?: string | null;
      caption?: string | null;
    }
  ): Promise<HiddenMediaItem> => {
    const formData = new FormData();
    formData.append('mediaType', mediaType);
    if (options?.caption?.trim()) {
      formData.append('caption', options.caption.trim());
    }

    const { filename, mimeType } = deriveFilenameAndMime(
      uri,
      mediaType,
      options?.fileName,
      options?.mimeType
    );

    const fileToUpload = await prepareFileForUpload(uri, filename, mimeType);
    formData.append('file', fileToUpload);

    const res = await api.post('/hidden-gallery/import', formData, {
      timeout: UPLOAD_TIMEOUT,
    });
    return res.data.item;
  },

  addFromChat: async (payload: {
    messageId?: string;
    mediaUrl?: string;
    mediaType?: 'photo' | 'video';
    caption?: string | null;
  }): Promise<{ item: HiddenMediaItem; alreadySaved?: boolean }> => {
    const res = await api.post('/hidden-gallery/from-chat', payload);
    return res.data;
  },

  deleteHiddenMedia: async (id: string): Promise<void> => {
    await api.delete(`/hidden-gallery/${id}`);
  },
};
