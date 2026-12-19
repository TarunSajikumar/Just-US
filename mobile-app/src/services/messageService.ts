import { api, BASE_URL } from './api';
import { Platform } from 'react-native';
import type { ChatGameData } from '../components/chat/games/gameTypes';

const MEDIA_UPLOAD_TIMEOUT = 120000; // 2 minutes for large video/audio uploads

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
  'audio/mp4': 'm4a',
  'audio/m4a': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/aac': 'aac',
  'audio/mpeg': 'mp3',
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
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
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  pdf: 'application/pdf',
};

export const resolveMediaUrl = (url?: string | null): string | undefined => {
  if (!url) return undefined;
  if (
    url.startsWith('http://') ||
    url.startsWith('https://') ||
    url.startsWith('file://') ||
    url.startsWith('content://') ||
    url.startsWith('blob:') ||
    url.startsWith('data:')
  ) {
    return url;
  }
  const serverOrigin = BASE_URL.replace(/\/api\/?$/, '');
  return `${serverOrigin}${url.startsWith('/') ? '' : '/'}${url}`;
};

const deriveFilenameAndMime = (
  uri: string,
  fallbackExt: string,
  fallbackMime: string,
  providedName?: string | null,
  providedMime?: string | null,
) => {
  const rawName = (providedName || uri.split('?')[0].split('/').pop() || '').trim();
  const rawExt = rawName.includes('.') ? rawName.split('.').pop()?.toLowerCase() : undefined;
  const baseMime = providedMime?.split(';')[0]?.trim().toLowerCase();
  const mimeType = baseMime || (rawExt && MIME_FROM_EXT[rawExt]) || fallbackMime;
  const ext = rawExt || EXT_FROM_MIME[mimeType] || fallbackExt;
  const safeBase = rawName && rawName.includes('.') ? rawName : `media_${Date.now()}.${ext}`;
  return { filename: safeBase, mimeType, ext };
};

const prepareFileForFormData = async (uri: string, filename: string, mimeType: string) => {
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
    } else {
      const res = await fetch(uri);
      const blob = await res.blob();
      const resolvedMime = (blob.type && blob.type.split(';')[0]) || mimeType;
      const extFromBlob = EXT_FROM_MIME[resolvedMime];
      const finalName = extFromBlob && !filename.endsWith(`.${extFromBlob}`)
        ? `${filename.replace(/\.[^.]+$/, '')}.${extFromBlob}`
        : filename;
      return new File([blob], finalName, { type: resolvedMime });
    }
  } else {
    return {
      uri,
      name: filename,
      type: mimeType,
    } as any;
  }
};

export interface ChatMessage {
  id: string;
  couple_id?: string;
  sender_id: string;
  message: string;
  read: boolean;
  created_at: string;
  status?: 'sent' | 'delivered' | 'read';
  media_url?: string;
  media_type?: 'photo' | 'video' | 'audio' | 'document';
  reaction?: string | null;
  reply_to?: string | null;
  isTemp?: boolean;
  is_voice?: boolean;
  voice_duration?: number;
  is_pinned?: boolean;
  is_saved?: boolean;
  is_edited?: boolean;
  is_view_once?: boolean;
  is_viewed?: boolean;
  is_played?: boolean;
  saved_in_chat?: boolean;
  game_data?: ChatGameData | null;
}

export const messageService = {
  /**
   * GET /api/messages/:partnerId
   * Returns chat history with the partner (oldest first).
   */
  getHistory: async (partnerId: string, before?: string): Promise<ChatMessage[]> => {
    const params: any = { limit: 50 };
    if (before) params.before = before;
    const response = await api.get(`/messages/${partnerId}`, { params });
    return response.data.messages ?? [];
  },

  /**
   * POST /api/messages
   * Persists a new message to the database.
   */
  sendMessage: async (
    partnerId: string,
    message: string,
    replyToId?: string | null,
    gameData?: ChatGameData | null
  ): Promise<ChatMessage> => {
    const response = await api.post('/messages', {
      partnerId,
      message,
      reply_to: replyToId || null,
      ...(gameData ? { game_data: gameData } : {}),
    });
    return response.data.message;
  },

  /**
   * POST /api/messages/media
   * Upload and send a media message.
   */
  sendMedia: async (
    partnerId: string,
    uri: string,
    mediaType: 'photo' | 'video',
    isViewOnce: boolean = false,
    options?: {
      mimeType?: string | null;
      fileName?: string | null;
      caption?: string | null;
      onProgress?: (pct: number) => void;
    }
  ): Promise<ChatMessage> => {
    const formData = new FormData();
    formData.append('partnerId', partnerId);
    formData.append('mediaType', mediaType);
    if (isViewOnce) formData.append('isViewOnce', 'true');
    if (options?.caption?.trim()) formData.append('caption', options.caption.trim());

    const { filename, mimeType } = deriveFilenameAndMime(
      uri,
      mediaType === 'photo' ? 'jpg' : 'mp4',
      mediaType === 'photo' ? 'image/jpeg' : 'video/mp4',
      options?.fileName,
      options?.mimeType,
    );

    const fileToUpload = await prepareFileForFormData(uri, filename, mimeType);
    formData.append('file', fileToUpload);

    const response = await api.post('/messages/media', formData, {
      timeout: MEDIA_UPLOAD_TIMEOUT,
      onUploadProgress: (progressEvent) => {
        if (options?.onProgress && progressEvent.total) {
          options.onProgress(Math.round((progressEvent.loaded / progressEvent.total) * 100));
        }
      },
    });
    return response.data.message;
  },

  /**
   * PATCH /api/messages/:partnerId/read
   * Marks all messages from partner as read.
   */
  markAsRead: async (partnerId: string): Promise<void> => {
    await api.patch(`/messages/${partnerId}/read`);
  },

  /**
   * @deprecated Use markAsRead instead
   */
  markRead: async (partnerId: string): Promise<void> => {
    await api.patch(`/messages/${partnerId}/read`);
  },

  /**
   * DELETE /api/messages/:messageId
   * Deletes a message for everyone.
   */
  deleteMessage: async (messageId: string): Promise<void> => {
    await api.delete(`/messages/${messageId}`);
  },

  /**
   * GET /api/messages/search
   * Search messages by query.
   */
  searchMessages: async (partnerId: string, query: string): Promise<ChatMessage[]> => {
    const response = await api.get('/messages/search', {
      params: { partnerId, q: query },
    });
    return response.data.messages ?? [];
  },

  /**
   * POST /api/messages/:messageId/reaction
   * Add or remove an emoji reaction to a message.
   */
  addReaction: async (messageId: string, reaction: string): Promise<void> => {
    await api.post(`/messages/${messageId}/reaction`, { reaction });
  },

  /**
   * POST /api/messages/media
   * Upload and send a voice message.
   */
  sendVoiceMessage: async (
    partnerId: string,
    uri: string,
    duration?: number
  ): Promise<ChatMessage> => {
    const formData = new FormData();
    formData.append('partnerId', partnerId);
    formData.append('mediaType', 'audio');
    if (typeof duration === 'number' && duration > 0) {
      formData.append('voiceDuration', String(Math.round(duration)));
    }
    const { filename, mimeType } = deriveFilenameAndMime(
      uri,
      'm4a',
      'audio/mp4',
      `voice_${Date.now()}.m4a`,
    );

    const fileToUpload = await prepareFileForFormData(uri, filename, mimeType);
    formData.append('file', fileToUpload);

    const response = await api.post('/messages/media', formData, {
      timeout: MEDIA_UPLOAD_TIMEOUT,
    });
    return response.data.message;
  },

  /**
   * POST /api/messages/media
   * Upload and send a document.
   */
  sendDocument: async (partnerId: string, uri: string, name: string): Promise<ChatMessage> => {
    const formData = new FormData();
    formData.append('partnerId', partnerId);
    formData.append('mediaType', 'document');
    const filename = name || uri.split('/').pop() || `document_${Date.now()}`;
    const mimeType = 'application/octet-stream';

    const fileToUpload = await prepareFileForFormData(uri, filename, mimeType);
    formData.append('file', fileToUpload);

    const response = await api.post('/messages/media', formData, {
      timeout: MEDIA_UPLOAD_TIMEOUT,
    });
    return response.data.message;
  },

  /**
   * POST /api/messages/:messageId/delete-for-me
   * Deletes a message for the current user only.
   */
  deleteMessageForMe: async (messageId: string): Promise<void> => {
    await api.post(`/messages/${messageId}/delete-for-me`);
  },

  /**
   * POST /api/messages/:messageId/forward
   * Forwards a message to another user.
   */
  forwardMessage: async (messageId: string, targetUserId: string): Promise<ChatMessage | null> => {
    const response = await api.post(`/messages/${messageId}/forward`, { targetUserId });
    const raw = response.data?.message;
    if (!raw) return null;
    return {
      ...raw,
      id: String(raw.id || raw._id || ''),
      created_at: raw.created_at || raw.createdAt || new Date().toISOString(),
    };
  },

  /**
   * POST /api/messages/:messageId/view-once
   * Marks a view-once photo as opened/viewed.
   */
  markViewOnceViewed: async (messageId: string): Promise<void> => {
    await api.post(`/messages/${messageId}/view-once`);
  },

  /**
   * POST /api/messages/:messageId/save-in-chat
   * Saves a view-once photo permanently in chat (Snapchat save feature).
   */
  saveInChat: async (messageId: string): Promise<void> => {
    await api.post(`/messages/${messageId}/save-in-chat`);
  },

  /**
   * POST /api/messages/:messageId/voice-played
   * Marks a voice note/audio message as played/listened by receiver.
   */
  markVoicePlayed: async (messageId: string): Promise<void> => {
    await api.post(`/messages/${messageId}/voice-played`);
  },
};
