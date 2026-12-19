import React, { useCallback, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Modal,
  Linking,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import { COLORS } from '../../theme/colors';
import { resolveMediaUrl } from '../../services/messageService';
import { MediaViewerModal } from './MediaViewerModal';
import { InChatGameCard } from './games/InChatGameCard';
import type { ChatGameData } from './games/gameTypes';
import Animated, { FadeInRight, FadeInLeft } from 'react-native-reanimated';

interface MessageBubbleProps {
  id: string;
  text: string;
  isMe: boolean;
  senderName?: string;
  timestamp: string;
  seen?: boolean;
  status?: 'sent' | 'delivered' | 'read';
  mediaUrl?: string;
  mediaType?: 'photo' | 'video' | 'audio' | 'document';
  reaction?: string | null;
  replyTo?: string | null;
  isVoice?: boolean;
  voiceDuration?: number;
  isPlaying?: boolean;
  isTemp?: boolean;
  onPlayVoice?: () => void;
  onDelete?: () => void;
  onReact?: (reaction: string) => void;
  onReply?: () => void;
  onPin?: () => void;
  onUnpin?: () => void;
  onSave?: () => void;
  onUnsave?: () => void;
  onShare?: () => void;
  onCopy?: () => void;
  onForward?: () => void;
  onEdit?: () => void;
  isNew?: boolean;
  isSelected?: boolean;
  onSelect?: () => void;
  isSelectionMode?: boolean;
  isEdited?: boolean;
  isPinned?: boolean;
  isSaved?: boolean;
  isViewOnce?: boolean;
  isViewed?: boolean;
  isPlayed?: boolean;
  savedInChat?: boolean;
  onViewOnceOpened?: () => void;
  onSaveInChat?: () => void;
  onHideInGallery?: () => void;
  gameData?: ChatGameData | null;
  onOpenGame?: (gameData: ChatGameData) => void;
}

const EMOJI_REACTIONS = ['❤️', '😂', '😮', '😢', '👍', '🔥'];
const WAVEFORM_BARS = [6, 13, 9, 18, 12, 20, 10, 16, 11, 7, 15, 9];
const DEFAULT_MEDIA_TEXTS = new Set([
  '📷 Sent a photo',
  '🎥 Sent a video',
  '🎤 Voice message',
  '📄 Sent a document',
]);

export const MessageBubble = React.memo(({
  text,
  isMe,
  senderName,
  timestamp,
  seen,
  status,
  mediaUrl,
  mediaType,
  reaction,
  replyTo,
  isVoice,
  voiceDuration,
  isPlaying,
  isTemp = false,
  onPlayVoice,
  onDelete,
  onReact,
  onReply,
  onPin,
  onUnpin,
  onSave,
  onUnsave,
  onShare,
  onCopy,
  onForward,
  onEdit,
  isNew,
  isSelected,
  onSelect,
  isSelectionMode = false,
  isEdited = false,
  isPinned = false,
  isSaved = false,
  isViewOnce = false,
  isViewed = false,
  isPlayed = false,
  savedInChat = false,
  onViewOnceOpened,
  onSaveInChat,
  onHideInGallery,
  gameData,
  onOpenGame,
}: MessageBubbleProps) => {
  const [showActions, setShowActions] = useState(false);
  const [viewerVisible, setViewerVisible] = useState(false);
  const resolvedMediaUrl = resolveMediaUrl(mediaUrl);
  const thumbToken = mediaType === 'photo' && resolvedMediaUrl ? resolvedMediaUrl : '';
  const [thumbRetryKey, setThumbRetryKey] = useState(0);
  const [prevThumbToken, setPrevThumbToken] = useState(`${thumbToken}|0`);
  const [thumbLoading, setThumbLoading] = useState(Boolean(thumbToken));
  const [thumbError, setThumbError] = useState(false);
  const lastTapRef = useRef<number>(0);

  const currentThumbToken = `${thumbToken}|${thumbRetryKey}`;
  if (currentThumbToken !== prevThumbToken) {
    setPrevThumbToken(currentThumbToken);
    setThumbLoading(Boolean(thumbToken));
    setThumbError(false);
  }

  const handleThumbReady = useCallback(() => {
    setThumbLoading(false);
    setThumbError(false);
  }, []);

  const handleThumbError = useCallback(() => {
    setThumbLoading(false);
    setThumbError(true);
  }, []);

  const handleThumbRetry = useCallback(() => {
    setThumbError(false);
    setThumbLoading(true);
    setThumbRetryKey((k) => k + 1);
  }, []);

  const handleWebThumbRef = useCallback((el: any) => {
    if (el && el.complete && el.naturalWidth > 0) {
      setThumbLoading(false);
      setThumbError(false);
    }
  }, []);

  const dateObj = new Date(timestamp);
  const isInvalid = isNaN(dateObj.getTime());

  const formattedTime = isInvalid
    ? '--:--'
    : dateObj.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });

  const handleLongPress = () => {
    if (isSelectionMode) {
      onSelect?.();
    } else {
      setShowActions(true);
    }
  };

  // Instagram-style double-tap to ❤️ react
  const handlePress = () => {
    if (isSelectionMode) {
      onSelect?.();
      return;
    }
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      lastTapRef.current = 0;
      onReact?.('❤️');
    } else {
      lastTapRef.current = now;
    }
  };

  const openMediaViewer = () => {
    if (isSelectionMode) {
      onSelect?.();
      return;
    }
    setViewerVisible(true);
    if (isViewOnce && !isMe && !isViewed) {
      onViewOnceOpened?.();
    }
  };

  const enteringAnimation = isMe ? FadeInRight.springify() : FadeInLeft.springify();
  const resolvedIsVoice = isVoice || mediaType === 'audio';
  const isPhotoOrVideo = mediaType === 'photo' || mediaType === 'video';
  const hasCustomCaption = Boolean(text && !DEFAULT_MEDIA_TEXTS.has(text.trim()));

  const renderStatusTicks = (resolvedStatus: 'sent' | 'delivered' | 'read') => {
    const size = 12;
    const blueTickColor = '#34B7F1';
    const grayTickColor = COLORS.subtext;

    if (resolvedStatus === 'read' || seen) {
      return (
        <View style={{ flexDirection: 'row', alignItems: 'center', marginLeft: 4 }}>
          <FontAwesome name="check" size={size} color={blueTickColor} />
          <FontAwesome name="check" size={size} color={blueTickColor} style={{ marginLeft: -4 }} />
        </View>
      );
    }
    if (resolvedStatus === 'delivered') {
      return (
        <View style={{ flexDirection: 'row', alignItems: 'center', marginLeft: 4 }}>
          <FontAwesome name="check" size={size} color={grayTickColor} />
          <FontAwesome name="check" size={size} color={grayTickColor} style={{ marginLeft: -4 }} />
        </View>
      );
    }
    return <FontAwesome name="check" size={size} color={grayTickColor} style={{ marginLeft: 4 }} />;
  };

  const formattedVoiceDuration = (secs?: number) => {
    if (!secs) return '0:00';
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const renderMediaContent = () => {
    if (!resolvedMediaUrl || !isPhotoOrVideo) return null;

    // Snapchat-style View Once (photos & videos)
    if (isViewOnce && !savedInChat) {
      if (isViewed && !isMe) {
        return (
          <View style={styles.viewOnceOpenedBox}>
            <FontAwesome name="lock" size={15} color="#888" />
            <Text style={styles.viewOnceOpenedText}>
              {mediaType === 'video' ? 'View once video • Opened' : 'View once photo • Opened'}
            </Text>
          </View>
        );
      }
      return (
        <TouchableOpacity
          style={styles.viewOnceUnopenedBox}
          onPress={openMediaViewer}
          activeOpacity={0.8}
        >
          <View style={styles.viewOnceBadge}>
            <Text style={styles.viewOnceBadgeText}>1x</Text>
          </View>
          <Text style={styles.viewOnceUnopenedText}>
            {isMe
              ? isViewed
                ? `Opened ${mediaType}`
                : `Sent view once ${mediaType}`
              : `View once ${mediaType} • Tap to view`}
          </Text>
        </TouchableOpacity>
      );
    }

    if (mediaType === 'photo') {
      return (
        <TouchableOpacity
          style={styles.mediaBox}
          onPress={thumbError ? handleThumbRetry : openMediaViewer}
          onLongPress={handleLongPress}
          activeOpacity={0.9}
        >
          {Platform.OS === 'web' ? (
            React.createElement('img', {
              key: `thumb_web_${thumbRetryKey}_${resolvedMediaUrl}`,
              ref: handleWebThumbRef,
              src: resolvedMediaUrl,
              alt: hasCustomCaption ? text : 'Photo',
              draggable: false,
              onLoad: handleThumbReady,
              onError: handleThumbError,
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
              key={`thumb_native_${thumbRetryKey}_${resolvedMediaUrl}`}
              source={{ uri: resolvedMediaUrl }}
              style={styles.mediaImage}
              resizeMode="cover"
              onLoad={handleThumbReady}
              onLoadEnd={handleThumbReady}
              onError={handleThumbError}
            />
          )}
          {thumbLoading && !thumbError && !isTemp && (
            <View style={styles.mediaSpinnerOverlay} pointerEvents="none">
              <ActivityIndicator size="small" color="#fff" />
            </View>
          )}
          {thumbError && !isTemp && (
            <View style={styles.uploadingOverlay} pointerEvents="none">
              <FontAwesome name="refresh" size={18} color="#fff" />
              <Text style={styles.uploadingLabel}>Tap to retry</Text>
            </View>
          )}
          {isTemp && (
            <View style={styles.uploadingOverlay} pointerEvents="none">
              <ActivityIndicator size="small" color="#fff" />
              <Text style={styles.uploadingLabel}>Sending...</Text>
            </View>
          )}
          {savedInChat && (
            <View style={styles.savedInChatBadge}>
              <FontAwesome name="bookmark" size={10} color="#fff" style={{ marginRight: 4 }} />
              <Text style={styles.savedInChatText}>Saved in chat</Text>
            </View>
          )}
        </TouchableOpacity>
      );
    }

    // Video bubble
    return (
      <TouchableOpacity
        style={styles.videoContainer}
        onPress={openMediaViewer}
        onLongPress={handleLongPress}
        activeOpacity={0.88}
      >
        {Platform.OS === 'web' &&
          React.createElement('video', {
            src: `${resolvedMediaUrl}#t=0.1`,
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

        <View style={styles.videoTint} pointerEvents="none" />

        <View style={styles.videoBadgeTop} pointerEvents="none">
          <FontAwesome name="video-camera" size={10} color="#fff" />
          <Text style={styles.videoBadgeText}>VIDEO</Text>
        </View>

        {isTemp ? (
          <View style={styles.uploadingOverlay} pointerEvents="none">
            <ActivityIndicator size="small" color="#fff" />
            <Text style={styles.uploadingLabel}>Uploading video...</Text>
          </View>
        ) : (
          <View style={styles.playCircleBtn} pointerEvents="none">
            <FontAwesome name="play" size={18} color="#fff" style={{ marginLeft: 3 }} />
          </View>
        )}

        {savedInChat && (
          <View style={styles.savedInChatBadge}>
            <FontAwesome name="bookmark" size={10} color="#fff" style={{ marginRight: 4 }} />
            <Text style={styles.savedInChatText}>Saved in chat</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  const bubbleContent = (
    <Animated.View
      entering={isNew ? enteringAnimation : undefined}
      style={[
        styles.bubbleWrapper,
        isMe ? styles.myContainer : styles.partnerContainer,
        isSelected && styles.selectedBubbleWrapper,
      ]}
    >
      {/* Reply preview */}
      {replyTo && (
        <View style={[styles.replyPreview, isMe ? styles.myReplyPreview : styles.partnerReplyPreview]}>
          <View style={styles.replyBar} />
          <Text style={styles.replyText} numberOfLines={1}>
            {replyTo}
          </Text>
        </View>
      )}

      <TouchableOpacity
        onLongPress={handleLongPress}
        onPress={handlePress}
        activeOpacity={0.85}
        style={[
          styles.bubble,
          isMe ? styles.myBubble : styles.partnerBubble,
          isPhotoOrVideo && (!isViewOnce || savedInChat) && styles.mediaBubblePadding,
        ]}
      >
        {renderMediaContent()}

        {/* Voice/Audio player with waveform */}
        {resolvedIsVoice && resolvedMediaUrl && (
          <TouchableOpacity
            style={styles.voicePlayer}
            onPress={onPlayVoice}
            onLongPress={handleLongPress}
            activeOpacity={0.75}
          >
            <View style={[styles.voicePlayCircle, !isMe && styles.partnerVoicePlayCircle]}>
              <FontAwesome
                name={isPlaying ? 'pause' : 'play'}
                size={13}
                color={isMe ? '#FF2D55' : '#fff'}
                style={!isPlaying ? { marginLeft: 2 } : undefined}
              />
            </View>
            <View style={styles.waveformRow}>
              {WAVEFORM_BARS.map((h, i) => (
                <View
                  key={i}
                  style={[
                    styles.waveBar,
                    {
                      height: h,
                      backgroundColor: isMe
                        ? isPlaying
                          ? '#fff'
                          : 'rgba(255,255,255,0.75)'
                        : isPlaying
                          ? COLORS.primary
                          : 'rgba(255,92,151,0.65)',
                    },
                  ]}
                />
              ))}
            </View>
            <Text style={[styles.voiceDuration, { color: isMe ? '#fff' : COLORS.subtext }]}>
              {formattedVoiceDuration(voiceDuration)}
            </Text>
          </TouchableOpacity>
        )}

        {/* Document card */}
        {resolvedMediaUrl && mediaType === 'document' && (
          <TouchableOpacity
            style={styles.documentContainer}
            onPress={() => Linking.openURL(resolvedMediaUrl)}
            onLongPress={handleLongPress}
            activeOpacity={0.75}
          >
            <View style={styles.docIconBox}>
              <FontAwesome name="file-text" size={22} color="#fff" />
            </View>
            <View style={styles.documentInfo}>
              <Text style={styles.documentName} numberOfLines={1}>
                {resolvedMediaUrl.split('/').pop() || 'Document.pdf'}
              </Text>
              <Text style={[styles.documentSize, { color: isMe ? '#ffe4ec' : COLORS.subtext }]}>
                Tap to open document
              </Text>
            </View>
          </TouchableOpacity>
        )}

        {/* Interactive In-Chat Game Card or Text/Caption */}
        {gameData ? (
          <InChatGameCard
            gameData={gameData}
            isMe={isMe}
            partnerName={senderName}
            onPress={() => {
              if (isSelectionMode) {
                onSelect?.();
              } else {
                onOpenGame?.(gameData);
              }
            }}
            onLongPress={handleLongPress}
          />
        ) : text &&
        !resolvedIsVoice &&
        mediaType !== 'document' &&
        (!isPhotoOrVideo || hasCustomCaption) ? (
          <Text
            style={[
              styles.text,
              isMe ? styles.myText : styles.partnerText,
              isPhotoOrVideo && styles.mediaCaptionText,
            ]}
          >
            {text}
          </Text>
        ) : null}
      </TouchableOpacity>

      {/* Reaction bubble */}
      {reaction && (
        <View style={[styles.reactionBubble, isMe ? styles.myReactionBubble : styles.partnerReactionBubble]}>
          <Text style={styles.reactionEmoji}>{reaction}</Text>
        </View>
      )}

      {/* Timestamp + status */}
      <View style={[styles.statusContainer, isMe ? styles.myStatusContainer : styles.partnerStatusContainer]}>
        {isPinned && <FontAwesome name="thumb-tack" size={10} color={COLORS.primary} style={{ marginRight: 4 }} />}
        {isSaved && <FontAwesome name="bookmark" size={10} color={COLORS.primary} style={{ marginRight: 4 }} />}
        <Text style={styles.timestamp}>
          {formattedTime}
          {isEdited ? ' (edited)' : ''}
        </Text>
        {isMe &&
          (resolvedIsVoice ? (
            <Text style={[styles.playedStatusText, { color: isPlayed ? '#FF2D55' : '#888888', marginLeft: 5 }]}>
              • {isPlayed ? 'Listened 🎧' : 'Sent'}
            </Text>
          ) : (
            renderStatusTicks(status || (seen ? 'read' : 'sent'))
          ))}
      </View>
    </Animated.View>
  );

  return (
    <View style={[styles.rowLayout, isMe ? styles.myRowLayout : styles.partnerRowLayout]}>
      {isSelectionMode && (
        <TouchableOpacity onPress={onSelect} style={styles.checkboxContainer}>
          <FontAwesome
            name={isSelected ? 'check-circle' : 'circle-o'}
            size={22}
            color={isSelected ? COLORS.primary : COLORS.border}
          />
        </TouchableOpacity>
      )}

      {bubbleContent}

      {/* Actions Modal */}
      <Modal
        visible={showActions}
        transparent
        animationType="fade"
        onRequestClose={() => setShowActions(false)}
      >
        <TouchableOpacity
          style={styles.actionOverlay}
          activeOpacity={1}
          onPress={() => setShowActions(false)}
        >
          <View style={styles.actionMenu}>
            {/* Emoji Reactions row */}
            <View style={styles.emojiRow}>
              {EMOJI_REACTIONS.map((emoji) => (
                <TouchableOpacity
                  key={emoji}
                  style={[styles.emojiBtn, reaction === emoji && styles.emojiBtnActive]}
                  onPress={() => {
                    onReact?.(emoji);
                    setShowActions(false);
                  }}
                >
                  <Text style={styles.emojiText}>{emoji}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.actionDivider} />

            {onReply && (
              <TouchableOpacity
                style={styles.actionItem}
                onPress={() => {
                  onReply();
                  setShowActions(false);
                }}
              >
                <FontAwesome name="reply" size={16} color="#fff" />
                <Text style={styles.actionLabel}>Reply</Text>
              </TouchableOpacity>
            )}

            {onCopy && text && !resolvedIsVoice && (
              <TouchableOpacity
                style={styles.actionItem}
                onPress={() => {
                  onCopy();
                  setShowActions(false);
                }}
              >
                <FontAwesome name="copy" size={16} color="#fff" />
                <Text style={styles.actionLabel}>Copy</Text>
              </TouchableOpacity>
            )}

            {isMe && onEdit && text && !gameData && !resolvedIsVoice && mediaType !== 'document' && !isPhotoOrVideo && (
              <TouchableOpacity
                style={styles.actionItem}
                onPress={() => {
                  onEdit();
                  setShowActions(false);
                }}
              >
                <FontAwesome name="edit" size={16} color="#fff" />
                <Text style={styles.actionLabel}>Edit</Text>
              </TouchableOpacity>
            )}

            {(onPin || onUnpin) && (
              <TouchableOpacity
                style={styles.actionItem}
                onPress={() => {
                  if (isPinned) onUnpin?.();
                  else onPin?.();
                  setShowActions(false);
                }}
              >
                <FontAwesome name="thumb-tack" size={16} color="#fff" />
                <Text style={styles.actionLabel}>{isPinned ? 'Unpin' : 'Pin'}</Text>
              </TouchableOpacity>
            )}

            {(onSave || onUnsave) && (
              <TouchableOpacity
                style={styles.actionItem}
                onPress={() => {
                  if (isSaved) onUnsave?.();
                  else onSave?.();
                  setShowActions(false);
                }}
              >
                <FontAwesome name={isSaved ? 'bookmark' : 'bookmark-o'} size={16} color="#fff" />
                <Text style={styles.actionLabel}>{isSaved ? 'Unsave' : 'Save'}</Text>
              </TouchableOpacity>
            )}

            {onHideInGallery && isPhotoOrVideo && (!isViewOnce || savedInChat) && (
              <TouchableOpacity
                style={styles.actionItem}
                onPress={() => {
                  onHideInGallery();
                  setShowActions(false);
                }}
              >
                <FontAwesome name="eye-slash" size={16} color={COLORS.primary} />
                <Text style={styles.actionLabel}>Hide in Gallery</Text>
              </TouchableOpacity>
            )}

            {onForward && (
              <TouchableOpacity
                style={styles.actionItem}
                onPress={() => {
                  onForward();
                  setShowActions(false);
                }}
              >
                <FontAwesome name="mail-forward" size={16} color="#fff" />
                <Text style={styles.actionLabel}>Forward</Text>
              </TouchableOpacity>
            )}

            {onShare && (
              <TouchableOpacity
                style={styles.actionItem}
                onPress={() => {
                  onShare();
                  setShowActions(false);
                }}
              >
                <FontAwesome name="share" size={16} color="#fff" />
                <Text style={styles.actionLabel}>Share</Text>
              </TouchableOpacity>
            )}

            {onDelete && (
              <TouchableOpacity
                style={styles.actionItem}
                onPress={() => {
                  onDelete();
                  setShowActions(false);
                }}
              >
                <FontAwesome name="trash" size={16} color={COLORS.danger} />
                <Text style={[styles.actionLabel, { color: COLORS.danger }]}>Delete</Text>
              </TouchableOpacity>
            )}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Unified WhatsApp / Instagram / Snapchat Fullscreen Media Viewer */}
      {resolvedMediaUrl && isPhotoOrVideo && (
        <MediaViewerModal
          visible={viewerVisible}
          onClose={() => setViewerVisible(false)}
          mediaUrl={resolvedMediaUrl}
          mediaType={mediaType === 'video' ? 'video' : 'photo'}
          senderName={isMe ? 'You' : senderName || 'Partner'}
          timestamp={formattedTime}
          caption={text}
          reaction={reaction}
          isViewOnce={isViewOnce && !savedInChat}
          savedInChat={savedInChat}
          onSaveInChat={onSaveInChat}
          onReply={onReply}
          onReact={onReact}
          onShare={onShare}
          onHideInGallery={onHideInGallery}
        />
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  rowLayout: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    marginVertical: 4,
  },
  myRowLayout: {
    justifyContent: 'flex-end',
  },
  partnerRowLayout: {
    justifyContent: 'flex-start',
  },
  checkboxContainer: {
    paddingHorizontal: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bubbleWrapper: {
    maxWidth: '80%',
    marginBottom: 6,
  },
  selectedBubbleWrapper: {
    opacity: 0.8,
  },
  myContainer: {
    alignSelf: 'flex-end',
    alignItems: 'flex-end',
  },
  partnerContainer: {
    alignSelf: 'flex-start',
    alignItems: 'flex-start',
  },
  replyPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 4,
    maxWidth: '100%',
  },
  myReplyPreview: { alignSelf: 'flex-end' },
  partnerReplyPreview: { alignSelf: 'flex-start' },
  replyBar: {
    width: 3,
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: 2,
    marginRight: 8,
  },
  replyText: {
    color: COLORS.subtext,
    fontSize: 11,
    flex: 1,
  },
  bubble: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    maxWidth: '100%',
  },
  mediaBubblePadding: {
    padding: 5,
  },
  myBubble: {
    backgroundColor: '#FF2D55',
    borderBottomRightRadius: 6,
  },
  partnerBubble: {
    backgroundColor: '#1E1E24',
    borderBottomLeftRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  mediaBox: {
    width: 224,
    height: 170,
    borderRadius: 15,
    overflow: 'hidden',
    backgroundColor: '#111',
    position: 'relative',
  },
  mediaImage: {
    width: '100%',
    height: '100%',
  },
  mediaSpinnerOverlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  uploadingOverlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.58)',
    gap: 6,
  },
  uploadingLabel: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '600',
  },
  videoContainer: {
    width: 224,
    height: 164,
    borderRadius: 15,
    backgroundColor: '#0E0E14',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  videoTint: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
  videoBadgeTop: {
    position: 'absolute',
    top: 8,
    left: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.65)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
  },
  videoBadgeText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  playCircleBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(0,0,0,0.62)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.75)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  mediaCaptionText: {
    paddingHorizontal: 8,
    paddingTop: 7,
    paddingBottom: 3,
  },
  voicePlayer: {
    flexDirection: 'row',
    alignItems: 'center',
    width: 205,
    paddingVertical: 3,
    gap: 10,
  },
  voicePlayCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  partnerVoicePlayCircle: {
    backgroundColor: COLORS.primary,
  },
  waveformRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 22,
  },
  waveBar: {
    width: 3,
    borderRadius: 1.5,
  },
  voiceDuration: {
    fontSize: 11,
    fontWeight: '600',
  },
  documentContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    width: 215,
    gap: 10,
    paddingVertical: 4,
  },
  docIconBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.16)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  documentInfo: {
    flex: 1,
  },
  documentName: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  documentSize: {
    fontSize: 11,
    marginTop: 2,
  },
  text: {
    fontSize: 15,
    lineHeight: 21,
  },
  myText: { color: '#fff' },
  partnerText: { color: '#f1f1f5' },
  reactionBubble: {
    position: 'absolute',
    bottom: -10,
    backgroundColor: '#1A1A22',
    borderRadius: 12,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: '#333',
    zIndex: 1,
  },
  myReactionBubble: { left: 10 },
  partnerReactionBubble: { right: 10 },
  reactionEmoji: { fontSize: 14 },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  myStatusContainer: { justifyContent: 'flex-end' },
  partnerStatusContainer: { justifyContent: 'flex-start' },
  timestamp: {
    color: COLORS.subtext,
    fontSize: 10,
  },
  playedStatusText: {
    fontSize: 10,
    fontWeight: 'bold',
  },
  actionOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionMenu: {
    backgroundColor: '#17171E',
    borderRadius: 18,
    padding: 14,
    width: 270,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  emojiRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  emojiBtn: {
    padding: 6,
    borderRadius: 20,
  },
  emojiBtnActive: {
    backgroundColor: 'rgba(255, 77, 141, 0.25)',
  },
  emojiText: { fontSize: 22 },
  actionDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
    marginVertical: 8,
  },
  actionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    gap: 12,
  },
  actionLabel: {
    color: '#fff',
    fontSize: 15,
  },
  viewOnceUnopenedBox: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: 'rgba(255, 42, 85, 0.16)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FF2A55',
    gap: 8,
  },
  viewOnceBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FF2A55',
    justifyContent: 'center',
    alignItems: 'center',
  },
  viewOnceBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  viewOnceUnopenedText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
  viewOnceOpenedBox: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 12,
    gap: 8,
  },
  viewOnceOpenedText: {
    color: '#999',
    fontSize: 13,
    fontStyle: 'italic',
  },
  savedInChatBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    position: 'absolute',
    bottom: 8,
    left: 8,
    backgroundColor: 'rgba(0,0,0,0.68)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
  },
  savedInChatText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
});
