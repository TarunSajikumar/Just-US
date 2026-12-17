import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Modal,
  Platform,
  ActivityIndicator,
  Share,
  Clipboard,
  Linking,
  SafeAreaView,
} from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import { useEventListener } from 'expo';
import { VideoView, useVideoPlayer } from 'expo-video';
import Toast from 'react-native-toast-message';
import { COLORS } from '../../theme/colors';

const NativeVideoPlayer: React.FC<{
  uri: string;
  style: any;
  onReady: () => void;
  onError: () => void;
}> = ({ uri, style, onReady, onError }) => {
  const player = useVideoPlayer(uri, (p) => {
    p.play();
  });

  useEventListener(player, 'statusChange', ({ status }) => {
    if (status === 'readyToPlay') {
      onReady();
    } else if (status === 'error') {
      onError();
    }
  });

  return (
    <VideoView
      player={player}
      style={style}
      contentFit="contain"
      nativeControls
      onFirstFrameRender={onReady}
    />
  );
};

const QUICK_REACTIONS = ['❤️', '😂', '😮', '😢', '👍', '🔥'];

const DEFAULT_MEDIA_TEXTS = new Set([
  '📷 Sent a photo',
  '🎥 Sent a video',
  '🎤 Voice message',
  '📄 Sent a document',
]);

interface MediaViewerModalProps {
  visible: boolean;
  onClose: () => void;
  mediaUrl?: string;
  mediaType: 'photo' | 'video';
  senderName?: string;
  timestamp?: string;
  caption?: string;
  reaction?: string | null;
  isViewOnce?: boolean;
  savedInChat?: boolean;
  onSaveInChat?: () => void;
  onReply?: () => void;
  onReact?: (emoji: string) => void;
  onShare?: () => void;
  onHideInGallery?: () => void;
}

export const MediaViewerModal: React.FC<MediaViewerModalProps> = ({
  visible,
  onClose,
  mediaUrl,
  mediaType,
  senderName,
  timestamp,
  caption,
  reaction,
  isViewOnce = false,
  savedInChat = false,
  onSaveInChat,
  onReply,
  onReact,
  onShare,
  onHideInGallery,
}) => {
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const [isDownloading, setIsDownloading] = useState(false);

  const resetToken = visible ? `${mediaType}|${mediaUrl || ''}|${retryKey}` : '';
  const [prevResetToken, setPrevResetToken] = useState(resetToken);

  if (resetToken !== prevResetToken) {
    setPrevResetToken(resetToken);
    if (visible) {
      setIsLoading(true);
      setHasError(false);
    }
  }

  const handleMediaReady = useCallback(() => {
    setIsLoading(false);
    setHasError(false);
  }, []);

  const handleMediaError = useCallback(() => {
    setIsLoading(false);
    setHasError(true);
  }, []);

  const handleWebImgRef = useCallback((el: any) => {
    if (el && el.complete && el.naturalWidth > 0) {
      setIsLoading(false);
      setHasError(false);
    }
  }, []);

  const handleWebVideoRef = useCallback((el: any) => {
    if (el && el.readyState >= 2) {
      setIsLoading(false);
      setHasError(false);
    }
  }, []);

  if (!mediaUrl) return null;

  const customCaption =
    caption && !DEFAULT_MEDIA_TEXTS.has(caption.trim()) ? caption.trim() : null;

  const handleDownload = async () => {
    if (!mediaUrl || isDownloading) return;
    setIsDownloading(true);
    try {
      if (Platform.OS === 'web') {
        try {
          const res = await fetch(mediaUrl);
          const blob = await res.blob();
          const objectUrl = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = objectUrl;
          link.download = `justus_${mediaType}_${Date.now()}.${mediaType === 'video' ? 'mp4' : 'jpg'}`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(objectUrl);
          Toast.show({ type: 'success', text1: 'Download started' });
        } catch {
          window.open(mediaUrl, '_blank', 'noopener,noreferrer');
        }
      } else {
        await Share.share({
          url: mediaUrl,
          message: mediaUrl,
          title: `Save ${mediaType}`,
        });
      }
    } catch {
      Linking.openURL(mediaUrl).catch(() => {
        Toast.show({ type: 'error', text1: 'Unable to save media' });
      });
    } finally {
      setIsDownloading(false);
    }
  };

  const handleSharePress = async () => {
    if (onShare) {
      onShare();
      return;
    }
    try {
      if (Platform.OS === 'web') {
        const nav: any = typeof navigator !== 'undefined' ? navigator : null;
        if (nav?.share) {
          await nav.share({
            title: 'JustUs Media',
            text: customCaption || 'Shared from JustUs',
            url: mediaUrl,
          });
          return;
        }
        if (nav?.clipboard?.writeText) {
          await nav.clipboard.writeText(mediaUrl);
        } else {
          Clipboard.setString(mediaUrl);
        }
        Toast.show({ type: 'success', text1: 'Media link copied' });
      } else {
        await Share.share({
          url: mediaUrl,
          message: customCaption ? `${customCaption}\n${mediaUrl}` : mediaUrl,
          title: 'Shared from JustUs',
        });
      }
    } catch {
      // User dismissed share sheet
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <SafeAreaView style={styles.backdrop}>
        {/* Top Glass Header (WhatsApp / Instagram style) */}
        <View style={styles.topBar}>
          <TouchableOpacity onPress={onClose} style={styles.headerBtn} activeOpacity={0.7}>
            <FontAwesome name="arrow-left" size={18} color="#fff" />
          </TouchableOpacity>

          <View style={styles.headerMeta}>
            <View style={styles.headerTitleRow}>
              <Text style={styles.senderText} numberOfLines={1}>
                {senderName || 'Media'}
              </Text>
              {isViewOnce && (
                <View style={styles.viewOnceChip}>
                  <Text style={styles.viewOnceChipText}>1x View Once</Text>
                </View>
              )}
            </View>
            {!!timestamp && <Text style={styles.timeText}>{timestamp}</Text>}
          </View>

          {!isViewOnce && (
            <TouchableOpacity
              onPress={handleDownload}
              style={styles.headerBtn}
              disabled={isDownloading}
              activeOpacity={0.7}
            >
              {isDownloading ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <FontAwesome name="download" size={17} color="#fff" />
              )}
            </TouchableOpacity>
          )}
        </View>

        {/* Centered Full-Bleed Media Stage */}
        <View style={styles.mediaStage}>
          {visible && mediaType === 'photo' ? (
            Platform.OS === 'web' ? (
              React.createElement('img', {
                key: `img_web_${retryKey}_${mediaUrl}`,
                ref: handleWebImgRef,
                src: mediaUrl,
                alt: customCaption || 'Photo',
                draggable: false,
                onLoad: handleMediaReady,
                onError: handleMediaError,
                style: {
                  width: '100%',
                  height: '100%',
                  maxWidth: '100%',
                  maxHeight: '100%',
                  objectFit: 'contain',
                  display: 'block',
                  userSelect: 'none',
                },
              })
            ) : (
              <Image
                key={`img_native_${retryKey}_${mediaUrl}`}
                source={{ uri: mediaUrl }}
                style={styles.fullMedia}
                resizeMode="contain"
                onLoad={handleMediaReady}
                onLoadEnd={handleMediaReady}
                onError={handleMediaError}
              />
            )
          ) : visible && Platform.OS === 'web' ? (
            React.createElement('video', {
              key: `vid_web_${retryKey}_${mediaUrl}`,
              ref: handleWebVideoRef,
              src: mediaUrl,
              controls: true,
              autoPlay: true,
              playsInline: true,
              controlsList: isViewOnce ? 'nodownload' : undefined,
              onCanPlay: handleMediaReady,
              onLoadedData: handleMediaReady,
              onLoadedMetadata: handleMediaReady,
              onError: handleMediaError,
              style: {
                width: '100%',
                height: '100%',
                maxWidth: '100%',
                maxHeight: '100%',
                objectFit: 'contain',
                backgroundColor: '#000',
                display: 'block',
                outline: 'none',
              },
            })
          ) : visible ? (
            <NativeVideoPlayer
              key={`vid_native_${retryKey}_${mediaUrl}`}
              uri={mediaUrl}
              style={styles.fullMedia}
              onReady={handleMediaReady}
              onError={handleMediaError}
            />
          ) : null}

          {isLoading && !hasError && (
            <View style={styles.loadingOverlay} pointerEvents="none">
              <ActivityIndicator size="large" color={COLORS.primary} />
              <Text style={styles.loadingText}>
                {mediaType === 'video' ? 'Loading video...' : 'Loading photo...'}
              </Text>
            </View>
          )}

          {hasError && (
            <View style={styles.errorOverlay}>
              <FontAwesome name="exclamation-triangle" size={32} color="#FF4D6D" />
              <Text style={styles.errorText}>Couldn&apos;t load {mediaType}</Text>
              <TouchableOpacity
                style={styles.retryBtn}
                onPress={() => setRetryKey((k) => k + 1)}
              >
                <Text style={styles.retryText}>Retry</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Bottom Overlay: Caption + Quick Reactions + Actions */}
        <View style={styles.bottomBar}>
          {customCaption && (
            <View style={styles.captionBox}>
              <Text style={styles.captionText}>{customCaption}</Text>
            </View>
          )}

          {onReact && !isViewOnce && (
            <View style={styles.quickReactRow}>
              {QUICK_REACTIONS.map((emoji) => {
                const active = reaction === emoji;
                return (
                  <TouchableOpacity
                    key={emoji}
                    style={[styles.quickReactPill, active && styles.quickReactPillActive]}
                    onPress={() => onReact(emoji)}
                    activeOpacity={0.75}
                  >
                    <Text style={styles.quickReactEmoji}>{emoji}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          <View style={styles.actionsRow}>
            {onReply && (
              <TouchableOpacity
                style={styles.actionPill}
                onPress={() => {
                  onClose();
                  onReply();
                }}
              >
                <FontAwesome name="reply" size={14} color="#fff" />
                <Text style={styles.actionPillText}>Reply</Text>
              </TouchableOpacity>
            )}

            {isViewOnce && onSaveInChat && !savedInChat && (
              <TouchableOpacity
                style={[styles.actionPill, styles.saveChatPill]}
                onPress={() => {
                  onSaveInChat();
                  onClose();
                }}
              >
                <FontAwesome name="bookmark" size={14} color="#fff" />
                <Text style={styles.actionPillText}>Save in Chat</Text>
              </TouchableOpacity>
            )}

            {!isViewOnce && onHideInGallery && (
              <TouchableOpacity
                style={styles.actionPill}
                onPress={() => {
                  onHideInGallery();
                }}
              >
                <FontAwesome name="eye-slash" size={14} color={COLORS.primary} />
                <Text style={styles.actionPillText}>Hide in Gallery</Text>
              </TouchableOpacity>
            )}

            {!isViewOnce && (
              <TouchableOpacity style={styles.actionPill} onPress={handleSharePress}>
                <FontAwesome name="share" size={14} color="#fff" />
                <Text style={styles.actionPillText}>Share</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: '#000000',
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    paddingTop: Platform.OS === 'android' ? 34 : 12,
    backgroundColor: 'rgba(12, 12, 16, 0.85)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
    zIndex: 20,
  },
  headerBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerMeta: {
    flex: 1,
    marginHorizontal: 12,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  senderText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
  },
  timeText: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 11,
    marginTop: 2,
  },
  viewOnceChip: {
    backgroundColor: 'rgba(255, 45, 85, 0.22)',
    borderWidth: 1,
    borderColor: '#FF2D55',
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  viewOnceChipText: {
    color: '#FF7296',
    fontSize: 10,
    fontWeight: '700',
  },
  mediaStage: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
    overflow: 'hidden',
    position: 'relative',
  },
  fullMedia: {
    width: '100%',
    height: '100%',
  },
  loadingOverlay: {
    position: 'absolute',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 16,
    gap: 8,
  },
  loadingText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  errorOverlay: {
    position: 'absolute',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(18,18,24,0.92)',
    padding: 24,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    gap: 10,
  },
  errorText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  retryBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 18,
  },
  retryText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  bottomBar: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 20 : 14,
    backgroundColor: 'rgba(12, 12, 16, 0.88)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
    gap: 10,
  },
  captionBox: {
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  captionText: {
    color: '#fff',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  quickReactRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  quickReactPill: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  quickReactPillActive: {
    backgroundColor: 'rgba(255, 45, 85, 0.35)',
    borderWidth: 1,
    borderColor: '#FF2D55',
  },
  quickReactEmoji: {
    fontSize: 19,
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 20,
  },
  saveChatPill: {
    backgroundColor: COLORS.primary,
  },
  actionPillText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
});
