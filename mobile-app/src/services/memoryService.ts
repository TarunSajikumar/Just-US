import { Platform } from 'react-native';
import { api } from './api';
import { resolveMediaUrl } from './messageService';

export interface Memory {
  id: string;
  couple_id: string;
  image_url: string;
  media_url?: string;
  media_type?: 'photo' | 'video';
  title?: string | null;
  caption: string | null;
  memory_date?: string;
  created_at: string;
  created_by?: string | null;
}

export interface UploadMemoryOptions {
  title?: string;
  caption?: string;
  memoryDate?: string;
  filename?: string | null;
  mimeType?: string | null;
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
  const filename = rawName && rawName.includes('.') ? rawName : `memory_${Date.now()}.${ext}`;
  return { filename, mimeType };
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

const normalizeMemory = (m: any): Memory => {
  const resolved = resolveMediaUrl(m.image_url || m.media_url || '') || m.image_url || '';
  return {
    id: String(m.id || m._id),
    couple_id: String(m.couple_id || ''),
    image_url: resolved,
    media_url: resolved,
    media_type: m.media_type === 'video' ? 'video' : 'photo',
    title: m.title || null,
    caption: m.caption || null,
    memory_date: m.memory_date || m.created_at || m.createdAt || new Date().toISOString(),
    created_at: m.created_at || m.createdAt || new Date().toISOString(),
    created_by: m.created_by ? String(m.created_by) : null,
  };
};

export const memoryService = {
  getMemories: async (coupleId: string): Promise<Memory[]> => {
    const response = await api.get(`/memories/${coupleId}`);
    const list = response.data.memories ?? [];
    return list.map(normalizeMemory);
  },

  uploadMemoryMedia: async (
    coupleId: string,
    uri: string,
    mediaType: 'photo' | 'video' = 'photo',
    options: UploadMemoryOptions = {}
  ): Promise<Memory> => {
    const { filename, mimeType } = deriveFilenameAndMime(
      uri,
      mediaType,
      options.filename,
      options.mimeType
    );
    const filePayload = await prepareFileForUpload(uri, filename, mimeType);
    const formData = new FormData();
    formData.append('file', filePayload);
    formData.append('coupleId', coupleId);
    formData.append('mediaType', mediaType);
    if (options.title?.trim()) {
      formData.append('title', options.title.trim());
    }
    if (options.caption?.trim()) {
      formData.append('caption', options.caption.trim());
    }
    if (options.memoryDate?.trim()) {
      formData.append('memoryDate', options.memoryDate.trim());
    }

    const response = await api.post('/memories/upload', formData, {
      timeout: UPLOAD_TIMEOUT,
    });
    return normalizeMemory(response.data.memory);
  },

  uploadMemory: async (coupleId: string, imageUri: string, caption: string): Promise<Memory> => {
    return memoryService.uploadMemoryMedia(coupleId, imageUri, 'photo', {
      title: caption || undefined,
      caption: caption || undefined,
    });
  },

  deleteMemory: async (memoryId: string): Promise<void> => {
    await api.delete(`/memories/${memoryId}`);
  },
};
