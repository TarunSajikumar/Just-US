import { api } from './api';
import { Platform } from 'react-native';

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
      return new File([blob], filename, { type: mimeType });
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
  saved_in_chat?: boolean;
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
    replyToId?: string | null
  ): Promise<ChatMessage> => {
    const response = await api.post('/messages', {
      partnerId,
      message,
      reply_to: replyToId || null,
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
    isViewOnce: boolean = false
  ): Promise<ChatMessage> => {
    const formData = new FormData();
    formData.append('partnerId', partnerId);
    formData.append('mediaType', mediaType);
    if (isViewOnce) formData.append('isViewOnce', 'true');
    const filename = uri.split('/').pop() || `media_${Date.now()}.${mediaType === 'photo' ? 'jpg' : 'mp4'}`;
    const mimeType = mediaType === 'photo' ? 'image/jpeg' : 'video/mp4';

    const fileToUpload = await prepareFileForFormData(uri, filename, mimeType);
    formData.append('file', fileToUpload);

    const response = await api.post('/messages/media', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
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
  sendVoiceMessage: async (partnerId: string, uri: string): Promise<ChatMessage> => {
    const formData = new FormData();
    formData.append('partnerId', partnerId);
    formData.append('mediaType', 'audio');
    const filename = uri.split('/').pop() || `voice_${Date.now()}.m4a`;
    const mimeType = 'audio/m4a';

    const fileToUpload = await prepareFileForFormData(uri, filename, mimeType);
    formData.append('file', fileToUpload);

    const response = await api.post('/messages/media', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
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
      headers: { 'Content-Type': 'multipart/form-data' },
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
  forwardMessage: async (messageId: string, targetUserId: string): Promise<void> => {
    await api.post(`/messages/${messageId}/forward`, { targetUserId });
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
};
