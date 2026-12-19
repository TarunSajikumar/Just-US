import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Text,
  TouchableOpacity,
  Alert,
  Modal,
  TextInput,
  Share,
  Clipboard,
  StatusBar,
  Vibration,
  Linking,
  Keyboard,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TAB_BAR_HEIGHT, NOTCH_H } from '../../components/EnhancedTabBar';
import { COLORS } from '../../theme/colors';
import { ChatHeader } from '../../components/chat/ChatHeader';
import { MessageBubble } from '../../components/chat/MessageBubble';
import { ChatInput } from '../../components/chat/ChatInput';
import { MediaComposerModal, ComposerMediaAsset } from '../../components/chat/MediaComposerModal';
import { CameraCaptureModal } from '../../components/chat/CameraCaptureModal';
import { CollectionModal } from '../../components/chat/CollectionModal';
import { CoupleMiniGamesModal } from '../../components/chat/CoupleMiniGamesModal';
import type { ChatGameData, GameLaunchContext, GameTab } from '../../components/chat/games/gameTypes';
import { ChatProfileModal } from '../../components/chat/ChatProfileModal';
import { ThumbKissModal } from '../../components/ThumbKissModal';
import { StreakModal } from '../../components/StreakModal';
import { socketService } from '../../services/socket';
import { useAuthStore } from '../../store/authStore';
import { messageService, ChatMessage, resolveMediaUrl } from '../../services/messageService';
import { hiddenGalleryService } from '../../services/hiddenGalleryService';
import { api } from '../../services/api';
import { FontAwesome, Ionicons, Feather } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import Toast from 'react-native-toast-message';
import Animated, {
  FadeIn,
  ZoomIn,
  FadeOut,
  SlideInDown,
  SlideOutDown,
} from 'react-native-reanimated';
import {
  AudioPlayer,
  RecordingPresets,
  createAudioPlayer,
  getRecordingPermissionsAsync,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';

const PAGE_SIZE = 50;
const MAX_SELECTION = 5;

// ─── Components ──────────────────────────────────────────────────────────────

const TypingDots = () => {
  const [activeDot, setActiveDot] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setActiveDot((prev) => (prev + 1) % 3);
    }, 400);
    return () => clearInterval(interval);
  }, []);

  return (
    <View style={styles.typingDotsContainer}>
      {[0, 1, 2].map((idx) => (
        <Animated.View
          key={idx}
          entering={FadeIn.duration(300)}
          style={[
            styles.typingDot,
            {
              opacity: activeDot === idx ? 1 : 0.3,
              transform: [{ scale: activeDot === idx ? 1.25 : 1 }],
            },
          ]}
        />
      ))}
    </View>
  );
};

const VoiceRecorder = ({ onSendVoice }: { onSendVoice: (uri: string, duration: number) => void }) => {
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const intervalRef = useRef<any>(null);

  useEffect(() => {
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, []);

  const startRecording = async () => {
    try {
      const { status: existingStatus } = await getRecordingPermissionsAsync();
      let finalStatus = existingStatus;

      if (existingStatus !== 'granted') {
        const { status } = await requestRecordingPermissionsAsync();
        finalStatus = status;
      }

      if (finalStatus !== 'granted') {
        Alert.alert(
          'Microphone Permission Required 🎙️',
          'JustUs requires microphone access so you can record and send voice notes to your partner.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => Linking.openSettings() },
          ]
        );
        return;
      }

      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });

      await audioRecorder.prepareToRecordAsync();
      audioRecorder.record();
      setIsRecording(true);
      setRecordingDuration(0);

      intervalRef.current = setInterval(() => {
        setRecordingDuration(prev => prev + 1);
      }, 1000);

      Vibration.vibrate(50);
    } catch (err) {
      console.error('Failed to start recording:', err);
      Toast.show({ type: 'error', text1: 'Failed to start recording' });
    }
  };

  const stopAndSendRecording = async () => {
    if (!isRecording) return;

    setIsRecording(false);
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    setIsProcessing(true);
    try {
      const status = audioRecorder.getStatus();
      await audioRecorder.stop();
      const uri = audioRecorder.uri;
      const durationMs = typeof status?.durationMillis === 'number' ? status.durationMillis : 0;
      const duration = Math.max(recordingDuration, Math.round(durationMs / 1000));

      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      }).catch(() => {});

      if (uri && (duration >= 1 || durationMs >= 500)) {
        onSendVoice(uri, Math.max(1, duration));
      } else {
        Toast.show({ type: 'error', text1: 'Voice message too short (min 1s)' });
      }
    } catch (err) {
      console.error('Failed to stop recording:', err);
      Toast.show({ type: 'error', text1: 'Failed to send voice message' });
    } finally {
      setIsProcessing(false);
      setRecordingDuration(0);
    }
  };

  const cancelRecording = async () => {
    if (!isRecording) return;
    setIsRecording(false);
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    try {
      await audioRecorder.stop();
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      }).catch(() => {});
    } catch (err) {
      console.error('Failed to cancel recording:', err);
    } finally {
      setRecordingDuration(0);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  if (isRecording) {
    return (
      <Animated.View entering={SlideInDown} exiting={SlideOutDown} style={styles.recordingContainer}>
        <TouchableOpacity onPress={cancelRecording} style={styles.recordingCancel}>
          <FontAwesome name="trash" size={18} color="#ff4444" />
        </TouchableOpacity>
        <View style={styles.recordingIndicator}>
          <View style={styles.recordingPulse} />
          <Text style={styles.recordingTime}>{formatTime(recordingDuration)}</Text>
        </View>
        <TouchableOpacity onPress={stopAndSendRecording} style={styles.recordingStop}>
          <FontAwesome name="paper-plane" size={16} color="#ffffff" />
        </TouchableOpacity>
      </Animated.View>
    );
  }

  return (
    <TouchableOpacity
      onPress={startRecording}
      style={styles.voiceButton}
      disabled={isProcessing}
      activeOpacity={0.7}
    >
      {isProcessing ? (
        <ActivityIndicator size="small" color={COLORS.primary} />
      ) : (
        <FontAwesome name="microphone" size={22} color={COLORS.primary} />
      )}
    </TouchableOpacity>
  );
};

// ─── Main Component ─────────────────────────────────────────────────────────

export default function ChatScreen({ navigation }: any) {
  const { user, partner } = useAuthStore();
  const partnerId = partner?.id || partner?._id;
  const insets = useSafeAreaInsets();
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);

  useEffect(() => {
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const s = Keyboard.addListener(showEvt, () => setIsKeyboardOpen(true));
    const h = Keyboard.addListener(hideEvt, () => setIsKeyboardOpen(false));
    return () => {
      s.remove();
      h.remove();
    };
  }, []);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [isPartnerOnline, setIsPartnerOnline] = useState(false);
  const [partnerLastSeen, setPartnerLastSeen] = useState<string | null>(null);
  const [isTyping, setIsTyping] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isSendingMedia, setIsSendingMedia] = useState(false);
  const [replyToMessage, setReplyToMessage] = useState<ChatMessage | null>(null);
  const [searchModalVisible, setSearchModalVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<ChatMessage[]>([]);
  const [showLoveBlast, setShowLoveBlast] = useState(false);
  const [hasError, setHasError] = useState(false);

  // ─── Enhanced Features State ─────────────────────────────────────────────
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedMessages, setSelectedMessages] = useState<string[]>([]);
  const [isPlayingVoice, setIsPlayingVoice] = useState<string | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isPinModalVisible, setIsPinModalVisible] = useState(false);
  const [pinnedMessages, setPinnedMessages] = useState<ChatMessage[]>([]);
  const [isMuted, setIsMuted] = useState(false);
  const [isTypingIndicatorVisible, setIsTypingIndicatorVisible] = useState(false);
  const [messageToEdit, setMessageToEdit] = useState<ChatMessage | null>(null);
  const [editText, setEditText] = useState('');
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<
    | { mode: 'single'; messageId: string }
    | { mode: 'bulk'; messageIds: string[] }
    | null
  >(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [savedMessages, setSavedMessages] = useState<ChatMessage[]>([]);
  const [isSavedMessagesVisible, setIsSavedMessagesVisible] = useState(false);

  // Snapchat View-Once & Media Composer & Mini Games & Us Profile & Streak states
  const [isViewOnceMode, setIsViewOnceMode] = useState(false);
  const [composerAssets, setComposerAssets] = useState<ComposerMediaAsset[]>([]);
  const [isCameraVisible, setIsCameraVisible] = useState(false);
  const [isMiniGamesVisible, setIsMiniGamesVisible] = useState(false);
  const [isProfileModalVisible, setIsProfileModalVisible] = useState(false);
  const [isThumbKissVisible, setIsThumbKissVisible] = useState(false);
  const [isStreakVisible, setIsStreakVisible] = useState(false);
  const [incomingGameMove, setIncomingGameMove] = useState<any>(null);
  const [gameTurnBanner, setGameTurnBanner] = useState<string | null>(null);
  const [gameTurnTab, setGameTurnTab] = useState<GameTab>('menu');
  const [gameLaunchContext, setGameLaunchContext] = useState<(GameLaunchContext & { nonce: number }) | null>(null);
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);
  const [newMessagesBelow, setNewMessagesBelow] = useState(0);

  const flatListRef = useRef<FlatList>(null);
  const messagesRef = useRef<ChatMessage[]>([]);
  messagesRef.current = messages;
  const isNearBottomRef = useRef(true);
  const hasScrolledInitiallyRef = useRef(false);
  const isMiniGamesVisibleRef = useRef(false);
  isMiniGamesVisibleRef.current = isMiniGamesVisible;
  const typingTimeoutRef = useRef<any>(null);
  const audioRef = useRef<AudioPlayer | null>(null);
  const audioSubRef = useRef<{ remove: () => void } | null>(null);
  const isMounted = useRef(true);

  const stopCurrentAudio = useCallback(() => {
    if (audioSubRef.current) {
      try {
        audioSubRef.current.remove();
      } catch {}
      audioSubRef.current = null;
    }
    if (audioRef.current) {
      try {
        audioRef.current.pause();
      } catch {}
      try {
        audioRef.current.remove();
      } catch {}
      audioRef.current = null;
    }
  }, []);

  const scrollToBottom = useCallback((animated = true) => {
    requestAnimationFrame(() => {
      flatListRef.current?.scrollToEnd({ animated });
      isNearBottomRef.current = true;
      setShowScrollToBottom(false);
      setNewMessagesBelow(0);
    });
  }, []);

  // ─── Cleanup ──────────────────────────────────────────────────────────────
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
      stopCurrentAudio();
    };
  }, [stopCurrentAudio]);

  // ─── Load Pinned & Saved Messages ──────────────────────────────────────────
  const loadPinnedMessages = useCallback(async () => {
    if (!partnerId) return;
    try {
      const response = await api.get(`/messages/pinned/${partnerId}`);
      if (response.data) {
        setPinnedMessages(response.data);
      }
    } catch (err) {
      console.error('Failed to load pinned messages:', err);
    }
  }, [partnerId]);

  const loadSavedMessages = useCallback(async () => {
    if (!partnerId) return;
    try {
      const response = await api.get(`/messages/saved/${partnerId}`);
      if (response.data) {
        setSavedMessages(response.data);
      }
    } catch (err) {
      console.error('Failed to load saved messages:', err);
    }
  }, [partnerId]);

  const loadUnreadCount = useCallback(async () => {
    if (!partnerId) return;
    try {
      const response = await api.get(`/messages/unread/${partnerId}`);
      if (response.data) {
        setUnreadCount(response.data.count || 0);
      }
    } catch (err) {
      console.error('Failed to load unread count:', err);
    }
  }, [partnerId]);

  // ─── Load History ──────────────────────────────────────────────────────────
  const loadHistory = useCallback(async (isLoadMore = false) => {
    if (!partnerId || !isMounted.current) return;
    try {
      setHasError(false);
      const currentList = messagesRef.current;
      const beforeTimestamp =
        isLoadMore && currentList.length > 0 ? currentList[0].created_at : undefined;
      const newMessages = await messageService.getHistory(partnerId, beforeTimestamp);

      if (isMounted.current) {
        if (isLoadMore) {
          setMessages((prev) => {
            const seenIds = new Set(prev.map((m) => m.id));
            const uniqueOlder = newMessages.filter((m) => !seenIds.has(m.id));
            return [...uniqueOlder, ...prev];
          });
          setHasMore(newMessages.length >= PAGE_SIZE);
        } else {
          setMessages(newMessages);
          setHasMore(newMessages.length >= PAGE_SIZE);
          loadPinnedMessages();
          loadSavedMessages();
          if (!hasScrolledInitiallyRef.current) {
            hasScrolledInitiallyRef.current = true;
            setTimeout(() => scrollToBottom(false), 60);
          }
        }
      }
    } catch (err) {
      console.error('Failed to load chat history:', err);
      if (isMounted.current) {
        setHasError(true);
        Toast.show({ type: 'error', text1: 'Failed to load messages' });
      }
    } finally {
      if (isMounted.current) {
        setIsLoading(false);
        setIsLoadingMore(false);
      }
    }
  }, [partnerId, loadPinnedMessages, loadSavedMessages, scrollToBottom]);

  useEffect(() => {
    hasScrolledInitiallyRef.current = false;
    loadHistory(false);

    if (partnerId) {
      messageService.markAsRead(partnerId).catch(() => { });

      api.get('/users/partner-status').then(res => {
        if (res.data && isMounted.current) {
          setIsPartnerOnline(res.data.isOnline);
          setPartnerLastSeen(res.data.lastSeen);
        }
      }).catch(() => { });

      loadUnreadCount();
    }
  }, [partnerId]);

  const loadMore = useCallback(() => {
    const currentList = messagesRef.current;
    if (!isLoadingMore && hasMore && !isLoading && currentList.length > 0 && isMounted.current) {
      setIsLoadingMore(true);
      const beforeTimestamp = currentList[0].created_at;
      messageService
        .getHistory(partnerId!, beforeTimestamp)
        .then((newMessages) => {
          if (isMounted.current) {
            setMessages((prev) => {
              const seenIds = new Set(prev.map((m) => m.id));
              const uniqueOlder = newMessages.filter((m) => !seenIds.has(m.id));
              return [...uniqueOlder, ...prev];
            });
            setHasMore(newMessages.length >= PAGE_SIZE);
          }
        })
        .catch(console.error)
        .finally(() => {
          if (isMounted.current) {
            setIsLoadingMore(false);
          }
        });
    }
  }, [isLoadingMore, hasMore, isLoading, partnerId]);

  // ─── Socket Setup ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (!partnerId || !(user?.id || user?._id)) return;

    let socketInstance: any = null;
    let handleConnectFn: (() => void) | null = null;

    const setupSocket = async () => {
      const socket = await socketService.connect();
      if (!socket || !isMounted.current) return;

      socketInstance = socket;

      const handleConnect = () => {
        socketService.emitUserOnline(user.id || user._id);
        socketService.joinRoom(partnerId);
        // Only sync on subsequent reconnects, not initial mount (already loaded above)
        if (hasScrolledInitiallyRef.current) {
          api.get('/users/partner-status').then(res => {
            if (res.data && isMounted.current) {
              setIsPartnerOnline(res.data.isOnline);
              setPartnerLastSeen(res.data.lastSeen);
            }
          }).catch(() => { });
          loadUnreadCount();
        }
      };
      handleConnectFn = handleConnect;

      if (socket.connected) {
        handleConnect();
      }
      socket.on('connect', handleConnect);

      // Receive real-time messages
      socketService.onMessage((incomingMessage: any) => {
        if (!incomingMessage || !isMounted.current) return;

        const incomingId = incomingMessage.id || incomingMessage._id;
        let wasAdded = false;

        setMessages((prev) => {
          const messagesArray = Array.isArray(prev) ? prev : [];
          const exists = messagesArray.some(
            (m) =>
              (m.id && m.id === incomingId) ||
              (m.isTemp && m.message === incomingMessage.message && Math.abs(Date.now() - new Date(m.created_at).getTime()) < 5000)
          );

          if (exists) {
            return messagesArray.map(m =>
              (m.id === incomingId)
                ? { ...m, ...incomingMessage, id: m.id }
                : m
            );
          }

          wasAdded = true;
          const msg: ChatMessage = {
            id: incomingId,
            sender_id: incomingMessage.senderId || incomingMessage.sender_id,
            message: incomingMessage.message,
            read: incomingMessage.read ?? false,
            created_at: incomingMessage.createdAt || incomingMessage.created_at,
            status: 'delivered',
            media_url: incomingMessage.media_url,
            media_type: incomingMessage.media_type,
            reply_to: incomingMessage.reply_to,
            is_voice: incomingMessage.is_voice || false,
            voice_duration: incomingMessage.voice_duration || 0,
            is_view_once: incomingMessage.is_view_once || false,
            is_viewed: incomingMessage.is_viewed || false,
            is_played: incomingMessage.is_played || false,
            saved_in_chat: incomingMessage.saved_in_chat || false,
            game_data: incomingMessage.game_data || null,
          };
          return [...messagesArray, msg];
        });

        if (wasAdded) {
          if (isNearBottomRef.current) {
            scrollToBottom(true);
          } else {
            setNewMessagesBelow((c) => c + 1);
            setShowScrollToBottom(true);
          }
        }

        if (partnerId) {
          messageService.markAsRead(partnerId).catch(() => { });
          loadUnreadCount();
        }

        Vibration.vibrate(50);
      });

      // Message status updates
      socketService.onMessageStatus((data) => {
        if (!data || !data.messageId || !isMounted.current) return;
        const { messageId, status } = data;
        setMessages((prev) =>
          Array.isArray(prev)
            ? prev.map((msg) => msg.id === messageId ? { ...msg, status: status as any } : msg)
            : []
        );
      });

      // Deletion events
      socketService.onMessageDeleted((data) => {
        if (!data || !data.messageId || !isMounted.current) return;
        const { messageId } = data;
        setMessages((prev) => Array.isArray(prev) ? prev.filter((msg) => msg.id !== messageId) : []);
        setPinnedMessages(prev => prev.filter(msg => msg.id !== messageId));
        setSavedMessages(prev => prev.filter(msg => msg.id !== messageId));
      });

      // Reaction events
      socketService.onReaction((data) => {
        if (!data || !data.messageId || !isMounted.current) return;
        const { messageId, reaction } = data;
        setMessages((prev) =>
          Array.isArray(prev)
            ? prev.map((msg) =>
              msg.id === messageId
                ? { ...msg, reaction: msg.reaction === reaction ? null : reaction }
                : msg
            )
            : []
        );
      });

      // Real-time edited messages
      socket.on('message_edited', (data: { messageId: string; message: string }) => {
        if (!isMounted.current) return;
        const { messageId, message } = data;
        setMessages((prev) =>
          Array.isArray(prev)
            ? prev.map((msg) =>
              msg.id === messageId
                ? { ...msg, message, is_edited: true }
                : msg
            )
            : []
        );
      });

      // Partner online status & profile updates
      socket?.on('user_status_change', (data: { userId: string; status: string; lastSeen?: string }) => {
        if (!isMounted.current) return;
        if (data.userId === partner?.id || data.userId === partner?._id) {
          setIsPartnerOnline(data.status === 'online');
          if (data.status === 'offline' && data.lastSeen) {
            setPartnerLastSeen(data.lastSeen);
          }
        }
      });

      socket?.on('profile_updated', (data: { userId: string; profile_picture?: string; name?: string }) => {
        if (!isMounted.current) return;
        const currentPartner = useAuthStore.getState().partner;
        if (data.userId === currentPartner?.id || data.userId === currentPartner?._id) {
          useAuthStore.getState().setPartner({
            ...currentPartner,
            profile_picture: data.profile_picture ?? currentPartner.profile_picture,
            name: data.name ?? currentPartner.name,
          });
        }
      });

      // Typing indicator
      socketService.onTyping(({ userId, isTyping: typing }) => {
        if (!isMounted.current) return;
        if (userId === partner?.id || userId === partner?._id) {
          setIsTyping(typing);
          if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
          if (typing) {
            setIsTypingIndicatorVisible(true);
            typingTimeoutRef.current = setTimeout(() => {
              setIsTyping(false);
              setIsTypingIndicatorVisible(false);
            }, 4000);
          } else {
            setIsTypingIndicatorVisible(false);
          }
        }
      });

      // Read receipts
      socketService.onMessagesRead(({ readerId }) => {
        if (!isMounted.current) return;
        if (readerId === partnerId) {
          setMessages((prev) =>
            Array.isArray(prev)
              ? prev.map((msg) =>
                msg.sender_id === (user?.id || user?._id)
                  ? { ...msg, read: true, status: 'read' }
                  : msg
              )
              : []
          );
        }
      });

      // View Once Opened (Snapchat view-once sync)
      socketService.onMessageViewed(({ messageId }) => {
        if (!isMounted.current) return;
        setMessages((prev) =>
          Array.isArray(prev)
            ? prev.map((msg) => msg.id === messageId ? { ...msg, is_viewed: true } : msg)
            : []
        );
      });

      // Save in chat (Snapchat save to chat sync)
      socketService.onMessageSavedInChat(({ messageId }) => {
        if (!isMounted.current) return;
        setMessages((prev) =>
          Array.isArray(prev)
            ? prev.map((msg) => msg.id === messageId ? { ...msg, saved_in_chat: true } : msg)
            : []
        );
      });

      // Voice Note Played/Listened sync
      socketService.onVoicePlayed(({ messageId }) => {
        if (!isMounted.current) return;
        setMessages((prev) =>
          Array.isArray(prev)
            ? prev.map((msg) => msg.id === messageId ? { ...msg, is_played: true } : msg)
            : []
        );
      });

      // Live game moves & turn notifications
      socketService.onGameMove((moveData) => {
        if (!isMounted.current) return;
        setIncomingGameMove({ ...moveData, _ts: Date.now() });
        if (!isMiniGamesVisibleRef.current) {
          const pName = partner?.name || 'Partner';
          let bannerLabel = `🎮 ${pName} invited you to play! Tap to join`;
          let targetTab: GameTab = 'menu';

          switch (moveData.gameType) {
            case 'truth_dare_choice':
              bannerLabel = `🎲 ${pName} asks: Truth or Dare? Tap to pick!`;
              targetTab = 'truth_dare';
              break;
            case 'truth_dare_ask': {
              const round = moveData.gameState?.round;
              const myUid = String(user?.id || user?._id || '');
              if (round && String(round.askedBy) === myUid) {
                bannerLabel = `🎲 ${pName} picked ${round.mode}! Waiting for their reply`;
              } else {
                bannerLabel = `😄 ${pName} sent a ${round?.mode || moveData.gameState?.promptType || 'Truth/Dare'}! Tap to reply`;
              }
              targetTab = 'truth_dare';
              break;
            }
            case 'truth_dare_answer':
              bannerLabel = `💬 ${pName} replied in Truth or Dare! Tap to view`;
              targetTab = 'truth_dare';
              break;
            case 'story_builder_turn':
              bannerLabel = `📖 ${pName} continued Story Builder! Your turn to write`;
              targetTab = 'story_builder';
              break;
            case 'story_builder_finish':
              bannerLabel = `📖✨ ${pName} finished your Story Builder story! Tap to read`;
              targetTab = 'story_builder';
              break;
            case 'guess_drawing_challenge':
              bannerLabel = `🎨 ${pName} described a drawing! Tap to recreate it`;
              targetTab = 'guess_drawing';
              break;
            case 'guess_drawing_reveal':
              bannerLabel = `🎨🎉 ${pName} recreated your drawing! Tap for the reveal`;
              targetTab = 'guess_drawing';
              break;
            case 'guess_drawing_react':
              bannerLabel = `🎨 ${pName} reacted (${moveData.gameState?.reactionTag || '✨'}) to your drawing!`;
              targetTab = 'guess_drawing';
              break;
            case 'tictactoe':
              bannerLabel = moveData.gameState?.newWinner
                ? `🏆 Tic-Tac-Toe finished! Tap to view`
                : `🎮 ${pName} played in Tic-Tac-Toe — Your turn!`;
              targetTab = 'tictactoe';
              break;
            case 'quiz_ask':
              bannerLabel = `❓ ${pName} asked you a Quiz question! Tap to answer`;
              targetTab = 'quiz';
              break;
            case 'quiz_answer':
              bannerLabel = `💡 ${pName} answered your Quiz question!`;
              targetTab = 'quiz';
              break;
            case 'game_invite':
              targetTab = moveData.gameState?.game || 'menu';
              break;
          }

          setGameTurnTab(targetTab);
          setGameTurnBanner(bannerLabel);
        }
      });
    };

    setupSocket();

    return () => {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      if (socketInstance) {
        if (handleConnectFn) socketInstance.off('connect', handleConnectFn);
        socketInstance.off('message_edited');
        socketInstance.off('user_status_change');
        socketInstance.off('profile_updated');
        socketInstance.off('message');
        socketInstance.off('message_status');
        socketInstance.off('messages_read');
        socketInstance.off('message_viewed');
        socketInstance.off('message_saved_in_chat');
        socketInstance.off('voice_played');
        socketInstance.off('game_move');
        socketInstance.off('message_deleted');
        socketInstance.off('message_reaction');
        socketInstance.off('user_typing');
      }
    };
  }, [partnerId, user?.id, user?._id, partner?.id, partner?._id, partner?.name, loadUnreadCount, scrollToBottom]);

  const openMiniGames = useCallback((tab: GameTab = 'menu', gameData?: ChatGameData) => {
    setGameLaunchContext({ tab, gameData, nonce: Date.now() });
    setGameTurnBanner(null);
    setIsMiniGamesVisible(true);
  }, []);

  // ─── Send Message (Non-blocking instant optimistic UI) ─────────────────────
  const handleSend = useCallback(
    async (text: string, gameData?: ChatGameData | null) => {
      if (!partnerId || !text.trim()) return;

      const trimmedText = text.trim();
      const tempId = `temp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const userId = user?.id || user?._id || '';
      const replyRef = replyToMessage;

      const optimistic: ChatMessage = {
        id: tempId,
        sender_id: userId,
        message: trimmedText,
        read: false,
        created_at: new Date().toISOString(),
        status: 'sent',
        reply_to: replyRef?.message || null,
        game_data: gameData || null,
        isTemp: true,
      };

      setMessages((prev) => [...prev, optimistic]);
      setReplyToMessage(null);
      scrollToBottom(true);

      // Only show Love Blast overlay on normal heart/love messages so games & typing stay snappy
      if (!gameData && /[❤️💖💕💘😍]|love/i.test(trimmedText)) {
        setShowLoveBlast(true);
        setTimeout(() => {
          if (isMounted.current) setShowLoveBlast(false);
        }, 1400);
      }

      try {
        const saved = await messageService.sendMessage(
          partnerId,
          trimmedText,
          replyRef?.id,
          gameData
        );
        if (isMounted.current) {
          setMessages((prev) =>
            prev.map((msg) => (msg.id === tempId ? { ...saved, status: 'sent' } : msg))
          );
          socketService.sendMessage(partnerId, saved);
        }
      } catch (err) {
        if (isMounted.current) {
          setMessages((prev) => prev.filter((msg) => msg.id !== tempId));
          Toast.show({ type: 'error', text1: 'Failed to send message' });
        }
      }
    },
    [partnerId, user?.id, user?._id, replyToMessage, scrollToBottom]
  );

  // ─── Send Voice Message ───────────────────────────────────────────────────
  const handleSendVoice = useCallback(
    async (voiceUri: string, duration: number) => {
      if (!partnerId) return;

      setIsSending(true);
      const tempId = `temp_voice_${Date.now()}`;
      const userId = user?.id || user?._id || '';

      const optimistic: ChatMessage = {
        id: tempId,
        sender_id: userId,
        message: '🎤 Voice message',
        read: false,
        created_at: new Date().toISOString(),
        status: 'sent',
        is_voice: true,
        voice_duration: duration,
        isTemp: true,
        media_url: voiceUri,
        media_type: 'audio',
      };

      setMessages((prev) => [...prev, optimistic]);
      scrollToBottom(true);

      try {
        // Upload voice
        const saved = await messageService.sendVoiceMessage(partnerId, voiceUri, duration);
        saved.voice_duration = saved.voice_duration || duration;

        if (isMounted.current) {
          setMessages((prev) =>
            prev.map((msg) => (msg.id === tempId ? { ...saved, status: 'sent' } : msg))
          );
          socketService.sendMessage(partnerId, saved);
        }
      } catch (err: any) {
        console.error('Failed to send voice message:', err);
        if (isMounted.current) {
          setMessages((prev) => prev.filter((msg) => msg.id !== tempId));
          Toast.show({
            type: 'error',
            text1: 'Failed to send voice message',
            text2: err?.response?.data?.message || err?.message,
          });
        }
      } finally {
        if (isMounted.current) {
          setIsSending(false);
        }
      }
    },
    [partnerId, user?.id]
  );

  // ─── View Once & Save In Chat Handlers ─────────────────────────────────────
  const handleViewOnceOpened = useCallback(async (messageId: string) => {
    if (!partnerId) return;
    try {
      await messageService.markViewOnceViewed(messageId);
      socketService.viewOnceOpened(messageId, partnerId);
      setMessages(prev => prev.map(m => m.id === messageId ? { ...m, is_viewed: true } : m));
    } catch (err) {
      console.error('Failed to mark view once opened:', err);
    }
  }, [partnerId]);

  const handleSaveInChat = useCallback(async (messageId: string) => {
    if (!partnerId) return;
    try {
      await messageService.saveInChat(messageId);
      socketService.saveInChat(messageId, partnerId);
      setMessages(prev => prev.map(m => m.id === messageId ? { ...m, saved_in_chat: true } : m));
      Toast.show({ type: 'success', text1: 'Saved to Chat! 💾' });
    } catch (err) {
      console.error('Failed to save in chat:', err);
      Toast.show({ type: 'error', text1: 'Failed to save photo' });
    }
  }, [partnerId]);

  const handleVoicePlayed = useCallback(async (messageId: string) => {
    if (!partnerId) return;
    try {
      await messageService.markVoicePlayed(messageId);
      socketService.voicePlayed(messageId, partnerId);
      setMessages(prev => prev.map(m => m.id === messageId ? { ...m, is_played: true } : m));
    } catch (err) {
      console.error('Failed to mark voice note as played:', err);
    }
  }, [partnerId]);

  // ─── Send Media / Document ─────────────────────────────────────────────────
  const sendPreparedAssets = useCallback(
    async (assetsToSend: ComposerMediaAsset[], captionText: string, viewOnceFlag: boolean) => {
      if (!partnerId || assetsToSend.length === 0) return;
      setComposerAssets([]);
      setIsSendingMedia(true);

      const userId = user?.id || user?._id || '';
      const trimmedCaption = captionText.trim();
      let activeTempId: string | null = null;

      try {
        for (let i = 0; i < assetsToSend.length; i++) {
          const item = assetsToSend[i];
          const tempId = `temp_media_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
          activeTempId = tempId;
          // Attach caption to the last item in a batch (WhatsApp style) or single item
          const itemCaption = i === assetsToSend.length - 1 ? trimmedCaption : '';

          const optimisticMsg: ChatMessage = {
            id: tempId,
            sender_id: userId,
            message:
              itemCaption ||
              (item.mediaType === 'video' ? '🎥 Sent a video' : '📷 Sent a photo'),
            read: false,
            created_at: new Date().toISOString(),
            status: 'sent',
            media_url: item.uri,
            media_type: item.mediaType,
            is_view_once: viewOnceFlag,
            isTemp: true,
          };

          setMessages((prev) => [...prev, optimisticMsg]);
          setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);

          const mediaMessage = await messageService.sendMedia(
            partnerId,
            item.uri,
            item.mediaType,
            viewOnceFlag,
            {
              mimeType: item.mimeType,
              fileName: item.fileName,
              caption: itemCaption || undefined,
            },
          );
          activeTempId = null;

          if (isMounted.current) {
            setMessages((prev) =>
              prev.map((msg) => (msg.id === tempId ? { ...mediaMessage, status: 'sent' } : msg))
            );
            socketService.sendMedia(partnerId, mediaMessage);
          }
        }
        if (isViewOnceMode) setIsViewOnceMode(false);
        setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
      } catch (error: any) {
        console.error('Failed to send media:', error);
        if (isMounted.current && activeTempId) {
          setMessages((prev) => prev.filter((msg) => msg.id !== activeTempId));
        }
        Toast.show({
          type: 'error',
          text1: 'Failed to send media',
          text2: error?.response?.data?.message || error?.message,
        });
      } finally {
        if (isMounted.current) {
          setIsSendingMedia(false);
        }
      }
    },
    [partnerId, isViewOnceMode, user?.id, user?._id]
  );

  const handleSendMedia = useCallback(async () => {
    try {
      const { status: existingStatus } = await ImagePicker.getMediaLibraryPermissionsAsync();
      let finalStatus = existingStatus;

      if (existingStatus !== 'granted') {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        finalStatus = status;
      }

      if (finalStatus !== 'granted') {
        Alert.alert(
          'Gallery Permission Needed 🖼️',
          'JustUs needs permission to access your photo & video gallery so you can send media in chat.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => Linking.openSettings() },
          ]
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images', 'videos'],
        allowsEditing: false,
        quality: 0.85,
        allowsMultipleSelection: Platform.OS !== 'web',
        selectionLimit: MAX_SELECTION,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const prepared: ComposerMediaAsset[] = result.assets.map((asset, index) => ({
          id: `${Date.now()}_${index}_${Math.random().toString(36).slice(2, 6)}`,
          uri: asset.uri,
          mediaType: asset.type === 'video' ? 'video' : 'photo',
          mimeType: asset.mimeType,
          fileName: asset.fileName,
        }));
        setComposerAssets(prepared);
      }
    } catch (error) {
      console.error('Gallery picker error:', error);
    }
  }, []);

  const launchDeviceCamera = useCallback(async () => {
    try {
      const { status: existingStatus, canAskAgain } = await ImagePicker.getCameraPermissionsAsync();
      let finalStatus = existingStatus;

      if (existingStatus !== 'granted') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        finalStatus = permission.status;
        if (!permission.granted && !permission.canAskAgain && !canAskAgain) {
          Alert.alert(
            'Camera Permission Needed 📷',
            'Please allow camera access in Settings so you can take and send photos in chat.',
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Open Settings', onPress: () => Linking.openSettings() },
            ]
          );
          return;
        }
      }

      if (finalStatus !== 'granted') {
        Toast.show({ type: 'error', text1: 'Camera permission required' });
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.9,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        const asset = result.assets[0];
        setComposerAssets([
          {
            id: `${Date.now()}_cam`,
            uri: asset.uri,
            mediaType: asset.type === 'video' ? 'video' : 'photo',
            mimeType: asset.mimeType,
            fileName: asset.fileName,
            fromCamera: true,
          },
        ]);
      }
    } catch (error) {
      console.error('Camera launch error:', error);
      Toast.show({ type: 'error', text1: 'Unable to open camera on this device' });
    }
  }, []);

  const captureCameraPhoto = useCallback(async () => {
    if (Platform.OS === 'web') {
      setIsCameraVisible(true);
      return;
    }
    await launchDeviceCamera();
  }, [launchDeviceCamera]);

  const pickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets || !result.assets[0]) return;

      const asset = result.assets[0];
      setIsSendingMedia(true);

      try {
        const mediaMessage = await messageService.sendDocument(partnerId!, asset.uri, asset.name);
        if (isMounted.current) {
          setMessages((prev) => [...prev, mediaMessage]);
          socketService.sendMedia(partnerId!, mediaMessage);
        }
        setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
        Toast.show({ type: 'success', text1: 'Document sent' });
      } catch (error) {
        Toast.show({ type: 'error', text1: 'Failed to send document' });
      } finally {
        if (isMounted.current) {
          setIsSendingMedia(false);
        }
      }
    } catch (error) {
      console.error('Document picker error:', error);
    }
  };

  // ─── Voice Playback ────────────────────────────────────────────────────────
  const playVoiceMessage = useCallback(async (messageId: string, uri: string) => {
    try {
      if (isPlayingVoice === messageId) {
        stopCurrentAudio();
        setIsPlayingVoice(null);
        return;
      }

      stopCurrentAudio();

      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      }).catch(() => {});

      const resolvedUri = resolveMediaUrl(uri) || uri;
      const player = createAudioPlayer({ uri: resolvedUri });
      audioRef.current = player;
      setIsPlayingVoice(messageId);

      audioSubRef.current = player.addListener('playbackStatusUpdate', (status) => {
        if (status.error) {
          console.error('Voice playback error:', status.error);
          Toast.show({ type: 'error', text1: 'Failed to play voice message' });
          setIsPlayingVoice(null);
          stopCurrentAudio();
        } else if (status.didJustFinish) {
          setIsPlayingVoice(null);
          stopCurrentAudio();
        }
      });

      player.play();
    } catch (err) {
      console.error('Failed to play voice message:', err);
      Toast.show({ type: 'error', text1: 'Failed to play voice message' });
      stopCurrentAudio();
      setIsPlayingVoice(null);
    }
  }, [isPlayingVoice, stopCurrentAudio]);

  // ─── Pin Message ──────────────────────────────────────────────────────────
  const handlePinMessage = useCallback(async (message: ChatMessage) => {
    try {
      await api.post(`/messages/pin/${message.id}`);
      if (isMounted.current) {
        setPinnedMessages((prev) =>
          prev.some((m) => m.id === message.id) ? prev : [message, ...prev],
        );
        Toast.show({ type: 'success', text1: 'Pinned' });
      }
    } catch (err) {
      Toast.show({ type: 'error', text1: 'Failed to pin message' });
    }
  }, []);

  const handleUnpinMessage = useCallback(async (messageId: string) => {
    try {
      await api.delete(`/messages/pin/${messageId}`);
      if (isMounted.current) {
        setPinnedMessages(prev => prev.filter(msg => msg.id !== messageId));
        Toast.show({ type: 'success', text1: 'Message unpinned' });
      }
    } catch (err) {
      Toast.show({ type: 'error', text1: 'Failed to unpin message' });
    }
  }, []);

  // ─── Save Message ──────────────────────────────────────────────────────────
  const handleSaveMessage = useCallback(async (message: ChatMessage) => {
    try {
      await api.post(`/messages/save/${message.id}`);
      if (isMounted.current) {
        setSavedMessages((prev) =>
          prev.some((m) => m.id === message.id) ? prev : [message, ...prev],
        );
        Toast.show({ type: 'success', text1: 'Saved' });
      }
    } catch (err) {
      Toast.show({ type: 'error', text1: 'Failed to save message' });
    }
  }, []);

  const handleUnsaveMessage = useCallback(async (messageId: string) => {
    try {
      await api.delete(`/messages/save/${messageId}`);
      if (isMounted.current) {
        setSavedMessages(prev => prev.filter(msg => msg.id !== messageId));
        Toast.show({ type: 'success', text1: 'Message removed from saved' });
      }
    } catch (err) {
      Toast.show({ type: 'error', text1: 'Failed to unsave message' });
    }
  }, []);

  // ─── Edit Message ──────────────────────────────────────────────────────────
  const handleEditMessage = useCallback((message: ChatMessage) => {
    setMessageToEdit(message);
    setEditText(message.message);
    setEditModalVisible(true);
  }, []);

  const handleSaveEdit = useCallback(async () => {
    if (!messageToEdit || !editText.trim()) return;

    try {
      await api.put(`/messages/${messageToEdit.id}`, { message: editText.trim() });
      if (isMounted.current) {
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === messageToEdit.id
              ? { ...msg, message: editText.trim(), is_edited: true }
              : msg
          )
        );
        setEditModalVisible(false);
        setMessageToEdit(null);
        setEditText('');
        Toast.show({ type: 'success', text1: 'Message edited' });
      }
    } catch (err) {
      Toast.show({ type: 'error', text1: 'Failed to edit message' });
    }
  }, [messageToEdit, editText]);

  // ─── Hide Chat Media in Hidden Gallery ───────────────────────────────────
  const handleHideInGallery = useCallback(async (message: ChatMessage) => {
    if (!message.media_url || (message.media_type !== 'photo' && message.media_type !== 'video')) {
      return;
    }
    try {
      const res = await hiddenGalleryService.addFromChat({
        messageId: message.id,
        mediaUrl: message.media_url,
        mediaType: message.media_type,
        caption: message.message,
      });
      Toast.show({
        type: 'success',
        text1: res.alreadySaved ? 'Already in Hidden Gallery 🔒' : 'Added to Hidden Gallery 🔒',
      });
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to hide media in gallery' });
    }
  }, []);

  // ─── Forward / Share / Copy Message ────────────────────────────────────────
  const handleForwardMessage = useCallback(
    async (message: ChatMessage) => {
      if (!partnerId) return;
      try {
        const forwarded = await messageService.forwardMessage(message.id, partnerId);
        if (isMounted.current && forwarded) {
          setMessages((prev) =>
            prev.some((m) => m.id === forwarded.id) ? prev : [...prev, forwarded]
          );
          setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
        }
        Toast.show({ type: 'success', text1: `Forwarded to ${partner?.name || 'partner'}` });
      } catch {
        Toast.show({ type: 'error', text1: 'Failed to forward message' });
      }
    },
    [partnerId, partner?.name]
  );

  const handleShareMessage = useCallback(async (message: ChatMessage) => {
    try {
      const resolvedUrl = resolveMediaUrl(message.media_url);
      const shareText = resolvedUrl
        ? (message.message && !['📷 Sent a photo', '🎥 Sent a video', '🎤 Voice message', '📄 Sent a document'].includes(message.message)
            ? `${message.message}\n${resolvedUrl}`
            : resolvedUrl)
        : (message.message || 'Shared from JustUs');

      if (Platform.OS === 'web') {
        const nav: any = typeof navigator !== 'undefined' ? navigator : null;
        if (nav?.share) {
          await nav.share({
            title: 'Shared from JustUs',
            text: message.message || 'Shared from JustUs',
            url: resolvedUrl,
          });
          return;
        }
        if (nav?.clipboard?.writeText) {
          await nav.clipboard.writeText(shareText);
        } else {
          Clipboard.setString(shareText);
        }
        Toast.show({ type: 'success', text1: resolvedUrl ? 'Media link copied' : 'Message copied' });
      } else {
        await Share.share({
          url: resolvedUrl,
          message: shareText,
          title: 'Shared Message',
        });
      }
    } catch (err) {
      console.error('Failed to share message:', err);
    }
  }, []);

  const handleCopyMessage = useCallback(async (message: ChatMessage) => {
    const content = message.message || '';
    try {
      if (Platform.OS === 'web') {
        const nav: any = typeof navigator !== 'undefined' ? navigator : null;
        if (nav?.clipboard?.writeText) {
          await nav.clipboard.writeText(content);
        } else {
          Clipboard.setString(content);
        }
      } else {
        Clipboard.setString(content);
      }
      Toast.show({ type: 'success', text1: 'Message copied' });
    } catch {
      Clipboard.setString(content);
      Toast.show({ type: 'success', text1: 'Message copied' });
    }
  }, []);

  // ─── Delete Message ────────────────────────────────────────────────────────
  const handleDeleteMessage = useCallback((messageId: string) => {
    setDeleteConfirm({ mode: 'single', messageId });
  }, []);

  const confirmDeleteForMe = useCallback(async () => {
    if (!deleteConfirm || deleteConfirm.mode !== 'single' || isDeleting) return;
    const { messageId } = deleteConfirm;
    setIsDeleting(true);
    try {
      await messageService.deleteMessageForMe(messageId);
      setMessages((prev) => prev.filter((msg) => msg.id !== messageId));
      setPinnedMessages((prev) => prev.filter((msg) => msg.id !== messageId));
      setSavedMessages((prev) => prev.filter((msg) => msg.id !== messageId));
      setDeleteConfirm(null);
      Toast.show({ type: 'success', text1: 'Message deleted for you' });
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to delete message' });
    } finally {
      setIsDeleting(false);
    }
  }, [deleteConfirm, isDeleting]);

  const confirmDeleteForEveryone = useCallback(async () => {
    if (!deleteConfirm || isDeleting) return;
    setIsDeleting(true);
    try {
      if (deleteConfirm.mode === 'single') {
        const { messageId } = deleteConfirm;
        await messageService.deleteMessage(messageId);
        setMessages((prev) => prev.filter((msg) => msg.id !== messageId));
        setPinnedMessages((prev) => prev.filter((msg) => msg.id !== messageId));
        setSavedMessages((prev) => prev.filter((msg) => msg.id !== messageId));
        socketService.deleteMessage(messageId);
        setDeleteConfirm(null);
        Toast.show({ type: 'success', text1: 'Message deleted' });
      } else {
        const ids = deleteConfirm.messageIds;
        for (const id of ids) {
          await messageService.deleteMessage(id);
          socketService.deleteMessage(id);
        }
        setMessages((prev) => prev.filter((msg) => !ids.includes(msg.id)));
        setPinnedMessages((prev) => prev.filter((msg) => !ids.includes(msg.id)));
        setSavedMessages((prev) => prev.filter((msg) => !ids.includes(msg.id)));
        setSelectedMessages([]);
        setIsSelectionMode(false);
        setDeleteConfirm(null);
        Toast.show({ type: 'success', text1: `${ids.length} messages deleted` });
      }
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to delete message' });
    } finally {
      setIsDeleting(false);
    }
  }, [deleteConfirm, isDeleting]);

  // ─── React to Message ──────────────────────────────────────────────────────
  const handleReactToMessage = useCallback(async (messageId: string, reaction: string) => {
    try {
      await messageService.addReaction(messageId, reaction);
      if (isMounted.current) {
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === messageId
              ? { ...msg, reaction: msg.reaction === reaction ? null : reaction }
              : msg
          )
        );
        socketService.sendReaction(messageId, reaction);
        Vibration.vibrate(30);
      }
    } catch {
      console.error('Failed to add reaction');
    }
  }, []);

  // ─── Selection Mode ──────────────────────────────────────────────────────
  const toggleSelectionMode = useCallback(() => {
    setIsSelectionMode(prev => !prev);
    if (isSelectionMode) {
      setSelectedMessages([]);
    }
  }, [isSelectionMode]);

  const toggleMessageSelection = useCallback((messageId: string) => {
    setSelectedMessages(prev =>
      prev.includes(messageId)
        ? prev.filter(id => id !== messageId)
        : [...prev, messageId]
    );
  }, []);

  const handleDeleteSelected = useCallback(() => {
    if (selectedMessages.length === 0) return;
    setDeleteConfirm({ mode: 'bulk', messageIds: [...selectedMessages] });
  }, [selectedMessages]);

  // ─── Mute Chat ────────────────────────────────────────────────────────────
  const toggleMute = useCallback(() => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    Toast.show({
      type: 'success',
      text1: nextMuted ? 'Chat muted' : 'Chat unmuted',
      text2: nextMuted ? "You won't receive notifications" : 'You will receive notifications'
    });
    api.post(`/chat/mute/${partnerId}`, { muted: nextMuted }).catch(() => { });
  }, [isMuted, partnerId]);

  // ─── Typing Indicator ──────────────────────────────────────────────────────
  const handleTyping = useCallback(
    (isTypingNow: boolean) => {
      if (partnerId) socketService.emitTyping(partnerId, isTypingNow);
    },
    [partnerId]
  );

  // ─── Search Messages ───────────────────────────────────────────────────────
  const handleSearchQueryChange = useCallback(
    (q: string) => {
      setSearchQuery(q);
      const trimmed = q.trim().toLowerCase();
      if (!trimmed) {
        setSearchResults([]);
        return;
      }
      const localMatches = messages.filter(
        (m) =>
          typeof m.message === 'string' && m.message.toLowerCase().includes(trimmed)
      );
      setSearchResults([...localMatches].reverse());
    },
    [messages]
  );

  const handleSearchMessages = useCallback(async () => {
    const trimmed = searchQuery.trim();
    if (!trimmed || !partnerId) return;
    try {
      const results = await messageService.searchMessages(partnerId, trimmed);
      const lower = trimmed.toLowerCase();
      const localMatches = messages.filter(
        (m) => typeof m.message === 'string' && m.message.toLowerCase().includes(lower)
      );
      const seenIds = new Set<string>();
      const merged: ChatMessage[] = [];
      for (const item of [...results, ...localMatches]) {
        if (!seenIds.has(item.id)) {
          seenIds.add(item.id);
          merged.push(item);
        }
      }
      setSearchResults(merged);
    } catch {
      Toast.show({ type: 'error', text1: 'Search failed' });
    }
  }, [partnerId, searchQuery, messages]);

  // ─── Jump to Message ──────────────────────────────────────────────────────
  const jumpToMessage = useCallback((messageId: string) => {
    const index = messages.findIndex(msg => msg.id === messageId);
    if (index !== -1 && flatListRef.current) {
      flatListRef.current.scrollToIndex({ index, animated: true, viewPosition: 0.5 });
      setSearchModalVisible(false);
      setIsPinModalVisible(false);
      setIsSavedMessagesVisible(false);
    } else {
      Toast.show({ type: 'info', text1: 'Message not in loaded list' });
    }
  }, [messages]);

  // ─── Render ────────────────────────────────────────────────────────────────
  const pinnedIds = useMemo(() => new Set(pinnedMessages.map((m) => m.id)), [pinnedMessages]);
  const savedIds = useMemo(() => new Set(savedMessages.map((m) => m.id)), [savedMessages]);
  const selectedIds = useMemo(() => new Set(selectedMessages), [selectedMessages]);
  const messageTextById = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of messages) {
      if (m.id) map.set(String(m.id), m.message || '');
    }
    return map;
  }, [messages]);
  const currentUid = user?.id || user?._id || '';

  const renderItem = useCallback(
    ({ item, index }: { item: ChatMessage; index: number }) => {
      const list = messagesRef.current;
      const prevItem = index > 0 ? list[index - 1] : null;
      const showDateHeader =
        index === 0 ||
        !prevItem ||
        new Date(prevItem.created_at).toDateString() !==
          new Date(item.created_at).toDateString();

      const itemDateObj = new Date(item.created_at);
      const isInvalidDate = isNaN(itemDateObj.getTime());

      const dateStr = isInvalidDate
        ? 'Unknown Date'
        : itemDateObj.toLocaleDateString(undefined, {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
          });

      const today = new Date().toDateString();
      const yesterday = new Date(Date.now() - 86400000).toDateString();
      const itemDateString = isInvalidDate ? '' : itemDateObj.toDateString();

      const displayDate =
        itemDateString === today
          ? 'Today'
          : itemDateString === yesterday
            ? 'Yesterday'
            : dateStr;

      const resolvedReplyText = item.reply_to
        ? (messageTextById.get(String(item.reply_to)) ||
           (/^[a-f0-9]{24}$/i.test(String(item.reply_to)) ? 'Original message' : item.reply_to))
        : null;

      return (
        <View>
          {showDateHeader && (
            <View style={styles.dateHeader}>
              <View style={styles.dateLine} />
              <Text style={styles.dateText}>{displayDate}</Text>
              <View style={styles.dateLine} />
            </View>
          )}
          <MessageBubble
            id={item.id}
            text={item.message}
            isMe={item.sender_id === currentUid}
            senderName={partner?.name || 'Partner'}
            timestamp={item.created_at}
            seen={item.read}
            status={item.status}
            mediaUrl={item.media_url}
            mediaType={item.media_type}
            reaction={item.reaction}
            replyTo={resolvedReplyText}
            isVoice={item.is_voice}
            voiceDuration={item.voice_duration}
            isPlaying={isPlayingVoice === item.id}
            isTemp={Boolean(item.isTemp)}
            isPinned={pinnedIds.has(item.id)}
            isSaved={savedIds.has(item.id)}
            isViewOnce={item.is_view_once}
            isViewed={item.is_viewed}
            isPlayed={item.is_played}
            savedInChat={item.saved_in_chat}
            gameData={item.game_data}
            onOpenGame={(gd) => openMiniGames(gd.game, gd)}
            onViewOnceOpened={() => handleViewOnceOpened(item.id)}
            onSaveInChat={() => handleSaveInChat(item.id)}
            onPlayVoice={() => {
              if (item.media_url) {
                playVoiceMessage(item.id, item.media_url);
              }
              if (!item.is_played && item.sender_id !== currentUid) {
                handleVoicePlayed(item.id);
              }
            }}
            onDelete={() => handleDeleteMessage(item.id)}
            onReact={(reaction) => handleReactToMessage(item.id, reaction)}
            onReply={() => setReplyToMessage(item)}
            onPin={() => handlePinMessage(item)}
            onUnpin={() => handleUnpinMessage(item.id)}
            onSave={() => handleSaveMessage(item)}
            onUnsave={() => handleUnsaveMessage(item.id)}
            onShare={() => handleShareMessage(item)}
            onCopy={() => handleCopyMessage(item)}
            onForward={() => handleForwardMessage(item)}
            onEdit={() => handleEditMessage(item)}
            onHideInGallery={() => handleHideInGallery(item)}
            isNew={Boolean(item.isTemp)}
            isSelected={selectedIds.has(item.id)}
            onSelect={() => toggleMessageSelection(item.id)}
            isSelectionMode={isSelectionMode}
            isEdited={item.is_edited}
          />
        </View>
      );
    },
    [
      currentUid,
      partner?.name,
      pinnedIds,
      savedIds,
      selectedIds,
      messageTextById,
      isPlayingVoice,
      isSelectionMode,
      playVoiceMessage,
      handleDeleteMessage,
      handleReactToMessage,
      handlePinMessage,
      handleUnpinMessage,
      handleSaveMessage,
      handleUnsaveMessage,
      handleShareMessage,
      handleCopyMessage,
      handleForwardMessage,
      handleEditMessage,
      handleHideInGallery,
      toggleMessageSelection,
      handleViewOnceOpened,
      handleSaveInChat,
      handleVoicePlayed,
      openMiniGames,
    ]
  );

  if (!partnerId) {
    return (
      <View style={[styles.container, styles.centered]}>
        <FontAwesome name="heart-o" size={48} color={COLORS.primary} />
        <Text style={styles.emptyTitle}>No Connection Yet 💔</Text>
        <Text style={styles.emptyText}>Connect with a partner to start chatting</Text>
        <TouchableOpacity
          style={styles.connectButton}
          onPress={() => navigation?.navigate('SoloHome')}
        >
          <Text style={styles.connectButtonText}>Find Your Partner</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      <ChatHeader
        partnerName={partner?.name || 'My Partner'}
        partnerProfilePicture={partner?.profile_picture}
        isOnline={isPartnerOnline}
        lastSeen={partnerLastSeen || partner?.lastSeen}
        onSearch={() => setSearchModalVisible(true)}
        onCall={() => Alert.alert('Coming Soon', 'Video/Audio calls coming soon! 💕')}
        isTyping={isTyping}
        unreadCount={unreadCount}
        onMute={toggleMute}
        isMuted={isMuted}
        onPinMessages={() => {
          loadPinnedMessages();
          setIsPinModalVisible(true);
        }}
        onSavedMessages={() => {
          loadSavedMessages();
          setIsSavedMessagesVisible(true);
        }}
        onSelectMessages={toggleSelectionMode}
        isSelectionMode={isSelectionMode}
        selectedCount={selectedMessages.length}
        onDeleteSelected={handleDeleteSelected}
        onProfilePress={() => setIsProfileModalVisible(true)}
        onOpenMiniGames={() => openMiniGames('menu')}
      />

      {isSelectionMode && selectedMessages.length > 0 && (
        <Animated.View entering={SlideInDown} exiting={SlideOutDown} style={styles.selectionBar}>
          <TouchableOpacity onPress={handleDeleteSelected} style={styles.selectionAction}>
            <FontAwesome name="trash" size={18} color="#ff4444" />
            <Text style={styles.selectionActionText}>Delete</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setSelectedMessages([])} style={styles.selectionAction}>
            <FontAwesome name="times" size={18} color="#fff" />
            <Text style={styles.selectionActionText}>Clear</Text>
          </TouchableOpacity>
          <Text style={styles.selectionCount}>{selectedMessages.length} selected</Text>
        </Animated.View>
      )}

      {gameTurnBanner && (
        <TouchableOpacity
          style={styles.gameTurnBanner}
          onPress={() => openMiniGames(gameTurnTab)}
        >
          <Text style={styles.gameTurnBannerText} numberOfLines={1}>
            {gameTurnBanner}
          </Text>
          <TouchableOpacity onPress={() => setGameTurnBanner(null)} style={{ paddingLeft: 8 }}>
            <FontAwesome name="times" size={14} color="#fff" />
          </TouchableOpacity>
        </TouchableOpacity>
      )}

      {pinnedMessages.length > 0 && (
        <TouchableOpacity
          style={styles.pinnedBanner}
          onPress={() => {
            loadPinnedMessages();
            setIsPinModalVisible(true);
          }}
        >
          <FontAwesome name="thumb-tack" size={14} color={COLORS.primary} />
          <Text style={styles.pinnedBannerText}>
            {pinnedMessages.length} pinned message{pinnedMessages.length > 1 ? 's' : ''}
          </Text>
          <Feather name="chevron-right" size={16} color={COLORS.subtext} />
        </TouchableOpacity>
      )}

      {replyToMessage && (
        <View style={styles.replyBar}>
          <View style={styles.replyBarContent}>
            <FontAwesome name="reply" size={12} color={COLORS.primary} style={{ marginRight: 8 }} />
            <Text style={styles.replyBarText} numberOfLines={1}>
              Replying to: {replyToMessage.message}
            </Text>
          </View>
          <TouchableOpacity onPress={() => setReplyToMessage(null)}>
            <FontAwesome name="times" size={14} color={COLORS.subtext} />
          </TouchableOpacity>
        </View>
      )}

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : (
        <View style={{ flex: 1, position: 'relative' }}>
          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={(item) => item.id || `msg_${Date.now()}_${Math.random()}`}
            renderItem={renderItem}
            contentContainerStyle={styles.listContent}
            scrollEventThrottle={64}
            onScroll={(e) => {
              const { contentOffset, layoutMeasurement, contentSize } = e.nativeEvent;
              const distFromBottom =
                contentSize.height - (contentOffset.y + layoutMeasurement.height);
              const nearBottom = distFromBottom < 140;
              isNearBottomRef.current = nearBottom;

              if (nearBottom) {
                if (showScrollToBottom) setShowScrollToBottom(false);
                if (newMessagesBelow > 0) setNewMessagesBelow(0);
              } else if (distFromBottom > 260 && !showScrollToBottom) {
                setShowScrollToBottom(true);
              }

              // Load older messages ONLY when scrolling near the TOP
              if (contentOffset.y < 80 && hasMore && !isLoadingMore && messages.length > 0) {
                loadMore();
              }
            }}
            onScrollToIndexFailed={(info) => {
              flatListRef.current?.scrollToOffset({
                offset: info.averageItemLength * info.index,
                animated: true,
              });
            }}
            removeClippedSubviews={Platform.OS !== 'web'}
            initialNumToRender={18}
            maxToRenderPerBatch={12}
            windowSize={7}
            extraData={[selectedMessages, isSelectionMode, isPlayingVoice, pinnedMessages, savedMessages]}
            ListHeaderComponent={
              isLoadingMore ? (
                <View style={styles.loadingMore}>
                  <ActivityIndicator size="small" color={COLORS.subtext} />
                </View>
              ) : hasMore && messages.length >= PAGE_SIZE ? (
                <TouchableOpacity style={styles.loadOlderBtn} onPress={loadMore}>
                  <Text style={styles.loadOlderText}>Load older messages</Text>
                </TouchableOpacity>
              ) : null
            }
            ListEmptyComponent={
              hasError ? (
                <View style={styles.centered}>
                  <Feather name="alert-triangle" size={48} color="#ff4444" />
                  <Text style={[styles.emptyTitle, { color: '#ff4444' }]}>Failed to load messages</Text>
                  <Text style={styles.emptyText}>Please check your connection and try again.</Text>
                  <TouchableOpacity
                    style={styles.retryButton}
                    onPress={() => loadHistory(false)}
                  >
                    <Text style={styles.retryButtonText}>Retry</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.centered}>
                  <FontAwesome name="comments-o" size={48} color={COLORS.border} />
                  <Text style={styles.emptyTitle}>No messages yet</Text>
                  <Text style={styles.emptyText}>Send a message to start the conversation 👋</Text>
                </View>
              )
            }
          />

          {showScrollToBottom && (
            <TouchableOpacity
              style={styles.scrollBottomBtn}
              onPress={() => scrollToBottom(true)}
              activeOpacity={0.85}
            >
              <FontAwesome name="chevron-down" size={14} color="#fff" />
              {newMessagesBelow > 0 && (
                <View style={styles.scrollBottomBadge}>
                  <Text style={styles.scrollBottomBadgeText}>{newMessagesBelow}</Text>
                </View>
              )}
            </TouchableOpacity>
          )}
        </View>
      )}

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        {(isTyping || isTypingIndicatorVisible) && (
          <Animated.View
            entering={FadeIn.duration(200)}
            exiting={FadeOut.duration(200)}
            style={styles.typingBubbleContainer}
          >
            <View style={styles.typingBubble}>
              <TypingDots />
            </View>
            <Text style={styles.typingBubbleText}>
              {partner?.name || 'Partner'} is typing
            </Text>
          </Animated.View>
        )}
        <ChatInput
          onSendMessage={handleSend}
          onSendMedia={handleSendMedia}
          onCameraPress={captureCameraPhoto}
          onSendDocument={pickDocument}
          onTyping={handleTyping}
          partnerId={partnerId}
          isSendingMedia={isSendingMedia}
          isSending={isSending}
          isViewOnceMode={isViewOnceMode}
          onToggleViewOnce={() => setIsViewOnceMode((prev) => !prev)}
          onOpenMiniGames={() => openMiniGames('menu')}
          voiceRecorder={<VoiceRecorder onSendVoice={handleSendVoice} />}
        />
        {!isKeyboardOpen && (
          <View
            style={{
              height:
                TAB_BAR_HEIGHT +
                NOTCH_H +
                (insets.bottom > 0 ? insets.bottom : Platform.OS === 'ios' ? 20 : 10),
              backgroundColor: '#000000',
            }}
          />
        )}
      </KeyboardAvoidingView>

      {/* ─── Search Modal ─────────────────────────────────────── */}
      <Modal
        visible={searchModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setSearchModalVisible(false)}
      >
        <View style={styles.searchOverlay}>
          <View style={styles.searchHeaderRow}>
            <TouchableOpacity
              onPress={() => {
                setSearchModalVisible(false);
                setSearchQuery('');
                setSearchResults([]);
              }}
              style={styles.searchCloseBtn}
            >
              <Ionicons name="arrow-back" size={24} color="#fff" />
            </TouchableOpacity>
            <TextInput
              style={styles.searchInputField}
              placeholder="Search messages..."
              placeholderTextColor={COLORS.subtext}
              value={searchQuery}
              onChangeText={handleSearchQueryChange}
              onSubmitEditing={handleSearchMessages}
              autoFocus
            />
            <TouchableOpacity onPress={handleSearchMessages} style={styles.searchGoBtn}>
              <FontAwesome name="search" size={16} color="#fff" />
            </TouchableOpacity>
          </View>
          <FlatList
            data={searchResults}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{ padding: 20 }}
            renderItem={({ item }) => (
              <TouchableOpacity style={styles.searchResultItem} onPress={() => jumpToMessage(item.id)}>
                <Text style={styles.searchResultSender}>{item.sender_id === (user?.id || user?._id) ? 'Me' : (partner?.name || 'Partner')}</Text>
                <Text style={styles.searchResultText}>{item.message}</Text>
                <Text style={styles.searchResultDate}>{new Date(item.created_at).toLocaleString()}</Text>
              </TouchableOpacity>
            )}
            ListEmptyComponent={
              searchQuery.trim() !== '' ? (
                <Text style={styles.searchNoResults}>No messages matched your query</Text>
              ) : null
            }
          />
        </View>
      </Modal>

      {/* ─── Pinned Messages Collection Modal ────────────────────── */}
      <CollectionModal
        visible={isPinModalVisible}
        mode="pinned"
        items={pinnedMessages}
        currentUserId={user?.id || user?._id || ''}
        partnerName={partner?.name || 'Partner'}
        playingMessageId={isPlayingVoice}
        onClose={() => setIsPinModalVisible(false)}
        onJumpToMessage={jumpToMessage}
        onRemoveItem={handleUnpinMessage}
        onPlayVoice={playVoiceMessage}
        onReplyMessage={(msg) => setReplyToMessage(msg)}
      />

      {/* ─── Saved Messages Collection Modal ─────────────────────── */}
      <CollectionModal
        visible={isSavedMessagesVisible}
        mode="saved"
        items={savedMessages}
        currentUserId={user?.id || user?._id || ''}
        partnerName={partner?.name || 'Partner'}
        playingMessageId={isPlayingVoice}
        onClose={() => setIsSavedMessagesVisible(false)}
        onJumpToMessage={jumpToMessage}
        onRemoveItem={handleUnsaveMessage}
        onPlayVoice={playVoiceMessage}
        onReplyMessage={(msg) => setReplyToMessage(msg)}
      />

      {/* ─── Edit Message Modal ──────────────────────────────────── */}
      <Modal
        visible={editModalVisible}
        animationType="fade"
        transparent={true}
        onRequestClose={() => { setEditModalVisible(false); setMessageToEdit(null); }}
      >
        <View style={styles.editOverlay}>
          <View style={styles.editContainer}>
            <Text style={styles.editTitle}>Edit Message</Text>
            <TextInput
              style={styles.editInput}
              value={editText}
              onChangeText={setEditText}
              multiline
              placeholder="Edit your message..."
              placeholderTextColor={COLORS.subtext}
            />
            <View style={styles.editActions}>
              <TouchableOpacity
                style={[styles.editBtn, styles.editCancelBtn]}
                onPress={() => { setEditModalVisible(false); setMessageToEdit(null); }}
              >
                <Text style={styles.editBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.editBtn, styles.editSaveBtn]}
                onPress={handleSaveEdit}
              >
                <Text style={styles.editBtnText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ─── Delete Message Confirmation Modal ───────────────────── */}
      <Modal
        visible={Boolean(deleteConfirm)}
        animationType="fade"
        transparent={true}
        onRequestClose={() => !isDeleting && setDeleteConfirm(null)}
      >
        <View style={styles.editOverlay}>
          <View style={styles.editContainer}>
            <Text style={styles.editTitle}>
              {deleteConfirm?.mode === 'bulk' ? 'Delete Messages' : 'Delete Message'}
            </Text>
            <Text style={styles.deletePromptText}>
              {deleteConfirm?.mode === 'bulk'
                ? `Delete ${deleteConfirm.messageIds.length} selected message${deleteConfirm.messageIds.length > 1 ? 's' : ''} for everyone?`
                : 'How would you like to delete this message?'}
            </Text>
            <View style={styles.deleteActionsCol}>
              {deleteConfirm?.mode === 'single' && (
                <TouchableOpacity
                  style={[styles.editBtn, styles.editCancelBtn, styles.deleteActionFull]}
                  onPress={confirmDeleteForMe}
                  disabled={isDeleting}
                >
                  <Text style={styles.editBtnText}>Delete for me</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={[styles.editBtn, styles.deleteDangerBtn, styles.deleteActionFull]}
                onPress={confirmDeleteForEveryone}
                disabled={isDeleting}
              >
                <Text style={styles.editBtnText}>
                  {isDeleting
                    ? 'Deleting...'
                    : deleteConfirm?.mode === 'bulk'
                      ? 'Delete'
                      : 'Delete for everyone'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.editBtn, styles.editCancelBtn, styles.deleteActionFull]}
                onPress={() => setDeleteConfirm(null)}
                disabled={isDeleting}
              >
                <Text style={styles.editBtnText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Love Blast Animation */}
      {showLoveBlast && (
        <View style={styles.blastOverlay} pointerEvents="none">
          <Animated.View entering={ZoomIn.duration(500)} exiting={FadeOut}>
            <FontAwesome name="heart" size={100} color={COLORS.primary} opacity={0.6} />
          </Animated.View>
        </View>
      )}

      {/* ─── Web Live Camera Capture Modal ─────────────────────── */}
      <CameraCaptureModal
        visible={isCameraVisible}
        onClose={() => setIsCameraVisible(false)}
        onCapture={(captured) => {
          setIsCameraVisible(false);
          setComposerAssets([
            {
              id: `${Date.now()}_cam`,
              uri: captured.uri,
              mediaType: 'photo',
              mimeType: captured.mimeType,
              fileName: captured.fileName,
              fromCamera: true,
            },
          ]);
        }}
        onFallbackPicker={launchDeviceCamera}
      />

      {/* ─── WhatsApp / Snapchat Media Preview & Caption Composer ── */}
      <MediaComposerModal
        visible={composerAssets.length > 0}
        assets={composerAssets}
        initialViewOnce={isViewOnceMode}
        isSending={isSendingMedia}
        onCancel={() => setComposerAssets([])}
        onRemoveAsset={(id) =>
          setComposerAssets((prev) => prev.filter((item) => item.id !== id))
        }
        onUpdateAsset={(id, updated) =>
          setComposerAssets((prev) =>
            prev.map((item) => (item.id === id ? { ...item, ...updated } : item))
          )
        }
        onSend={(caption, viewOnce) =>
          sendPreparedAssets(composerAssets, caption, viewOnce)
        }
      />

      {/* ─── Couple Mini Games Modal ───────────────────────────── */}
      <CoupleMiniGamesModal
        visible={isMiniGamesVisible}
        onClose={() => setIsMiniGamesVisible(false)}
        partnerName={partner?.name || 'Partner'}
        partnerId={partnerId}
        currentUserId={user?.id || user?._id || ''}
        currentUserName={user?.name || 'Me'}
        onSendGameMessage={(msg, gameData) => handleSend(msg, gameData)}
        socketGameMove={(gameType, gameState) => partnerId && socketService.sendGameMove(partnerId, gameType, gameState)}
        incomingGameMove={incomingGameMove}
        messages={messages}
        launchContext={gameLaunchContext}
        onOpenQuestionPacks={() => navigation.navigate('QuestionPacks')}
        onOpenThumbKiss={() => setIsThumbKissVisible(true)}
        onOpenStreak={() => setIsStreakVisible(true)}
      />

      {/* ─── Us Chat Profile Modal ─────────────────────────────── */}
      <ChatProfileModal
        visible={isProfileModalVisible}
        onClose={() => setIsProfileModalVisible(false)}
        partnerName={partner?.name || 'Partner'}
        partnerProfilePicture={partner?.profile_picture}
        isOnline={isPartnerOnline}
        lastSeen={partnerLastSeen || partner?.lastSeen}
        messages={messages}
        onOpenMiniGames={() => openMiniGames('menu')}
      />

      {/* ─── Thumb Kiss Modal ───────────────────────────────────── */}
      <ThumbKissModal
        visible={isThumbKissVisible}
        onClose={() => setIsThumbKissVisible(false)}
        partnerName={partner?.name || 'Partner'}
        partnerId={partnerId}
        onSendChatMessage={(msg) => handleSend(msg)}
      />

      {/* ─── Daily Game Streak Modal ────────────────────────────── */}
      <StreakModal
        visible={isStreakVisible}
        onClose={() => setIsStreakVisible(false)}
        onStartActivity={() => openMiniGames('menu')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000000' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  emptyTitle: { color: '#fff', fontSize: 18, fontWeight: 'bold', marginTop: 16 },
  emptyText: { color: COLORS.subtext, fontSize: 14, textAlign: 'center', marginTop: 8 },
  connectButton: { backgroundColor: COLORS.primary, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 24, marginTop: 16 },
  connectButtonText: { color: '#fff', fontWeight: 'bold' },
  retryButton: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24,
    marginTop: 16,
  },
  retryButtonText: {
    color: COLORS.primary,
    fontWeight: 'bold',
  },
  listContent: { padding: 20, paddingBottom: 20, flexGrow: 1 },
  // Typing Indicator Styles
  typingBubbleContainer: {
    paddingHorizontal: 20,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  typingBubble: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomLeftRadius: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  typingDotsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  typingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.primary,
  },
  typingBubbleText: {
    color: COLORS.subtext,
    fontSize: 12,
    fontStyle: 'italic',
  },
  replyBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, backgroundColor: '#1a1a1a', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  replyBarContent: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  replyBarText: { color: COLORS.subtext, fontSize: 12, flex: 1 },
  loadingMore: { padding: 16, alignItems: 'center' },
  // Date Header
  dateHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 20,
    opacity: 0.5,
  },
  dateLine: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.border,
  },
  dateText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
    marginHorizontal: 15,
  },
  // Selection mode bar
  selectionBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.card,
    padding: 15,
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  selectionAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  selectionActionText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  selectionCount: {
    color: COLORS.primary,
    fontWeight: 'bold',
  },
  // Pinned message banner
  pinnedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1b1319',
    padding: 10,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#3a2034',
  },
  pinnedBannerText: {
    flex: 1,
    color: '#fff',
    fontSize: 13,
    marginLeft: 10,
  },
  // Voice recording layout
  recordingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    backgroundColor: COLORS.card,
    borderRadius: 24,
    marginHorizontal: 15,
    marginBottom: 5,
    borderWidth: 1,
    borderColor: '#333',
  },
  recordingCancel: {
    padding: 8,
  },
  recordingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  recordingPulse: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#ff4444',
    marginRight: 8,
  },
  recordingTime: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  recordingStop: {
    padding: 4,
  },
  voiceButton: {
    padding: 8,
    marginRight: 5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gameTurnBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 45, 85, 0.22)',
    borderBottomWidth: 1,
    borderBottomColor: '#FF2D55',
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  gameTurnBannerText: {
    flex: 1,
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  loadOlderBtn: {
    alignSelf: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 14,
    marginBottom: 12,
  },
  loadOlderText: {
    color: '#ccc',
    fontSize: 12,
    fontWeight: '600',
  },
  scrollBottomBtn: {
    position: 'absolute',
    right: 16,
    bottom: 14,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#1E1E28',
    borderWidth: 1,
    borderColor: 'rgba(255, 45, 85, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.45,
    shadowRadius: 6,
    elevation: 6,
  },
  scrollBottomBadge: {
    position: 'absolute',
    top: -6,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#FF2D55',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  scrollBottomBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '800',
  },
  // Search Overlay
  searchOverlay: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingTop: Platform.OS === 'ios' ? 50 : 20,
  },
  searchHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#222',
  },
  searchCloseBtn: {
    padding: 5,
  },
  searchInputField: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 8,
    color: '#fff',
    marginHorizontal: 12,
    fontSize: 15,
  },
  searchGoBtn: {
    backgroundColor: COLORS.primary,
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchResultItem: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 15,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#222',
  },
  searchResultSender: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  searchResultText: {
    color: '#fff',
    fontSize: 15,
    marginBottom: 6,
  },
  searchResultDate: {
    color: COLORS.subtext,
    fontSize: 10,
  },
  searchNoResults: {
    color: COLORS.subtext,
    textAlign: 'center',
    marginTop: 40,
    fontSize: 15,
  },
  // Generic Modal styles
  modalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: COLORS.background,
    borderRadius: 16,
    width: '90%',
    maxHeight: '80%',
    padding: 20,
    borderWidth: 1,
    borderColor: '#333',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  modalEmpty: {
    alignItems: 'center',
    paddingVertical: 40,
    gap: 15,
  },
  modalEmptyText: {
    color: COLORS.subtext,
    fontSize: 14,
  },
  modalItem: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 15,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  modalItemSender: {
    color: COLORS.primary,
    fontSize: 11,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  modalItemText: {
    color: '#fff',
    fontSize: 14,
  },
  modalActionBtn: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: '#444',
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  modalActionBtnText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  // Edit overlay styles
  editOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  editContainer: {
    backgroundColor: '#171720',
    borderRadius: 16,
    width: '85%',
    maxWidth: 360,
    padding: 20,
    borderWidth: 1,
    borderColor: '#333342',
  },
  deletePromptText: {
    color: '#B5B5C3',
    fontSize: 14,
    marginBottom: 16,
    lineHeight: 20,
  },
  deleteActionsCol: {
    gap: 10,
  },
  deleteActionFull: {
    alignItems: 'center',
  },
  deleteDangerBtn: {
    backgroundColor: COLORS.danger,
  },
  editTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 15,
  },
  editInput: {
    backgroundColor: COLORS.background,
    borderRadius: 8,
    color: '#fff',
    padding: 12,
    fontSize: 16,
    minHeight: 80,
    textAlignVertical: 'top',
    marginBottom: 20,
  },
  editActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
  },
  editBtn: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
  },
  editCancelBtn: {
    backgroundColor: '#333',
  },
  editSaveBtn: {
    backgroundColor: COLORS.primary,
  },
  editBtnText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 14,
  },
  blastOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 999,
  },
});
