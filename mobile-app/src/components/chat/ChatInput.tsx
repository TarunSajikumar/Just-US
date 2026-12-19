import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Modal,
  Platform,
} from 'react-native';
import { FontAwesome } from '@expo/vector-icons';

interface ChatInputProps {
  onSendMessage: (text: string) => void;
  onSendMedia?: () => void;
  onCameraPress?: () => void;
  onSendDocument?: () => void;
  onTyping?: (isTyping: boolean) => void;
  partnerId?: string;
  isSendingMedia?: boolean;
  isSending?: boolean;
  voiceRecorder?: React.ReactNode;
  isViewOnceMode?: boolean;
  onToggleViewOnce?: () => void;
  onOpenMiniGames?: () => void;
}

export const ChatInput = ({
  onSendMessage,
  onSendMedia,
  onCameraPress,
  onSendDocument,
  onTyping,
  isSendingMedia,
  isSending,
  voiceRecorder,
  isViewOnceMode = false,
  onToggleViewOnce,
  onOpenMiniGames,
}: ChatInputProps) => {
  const [text, setText] = useState('');
  const [showAttachSheet, setShowAttachSheet] = useState(false);
  const typingTimeoutRef = useRef<any>(null);
  const isTypingRef = useRef(false);

  const handleTextChange = (newText: string) => {
    setText(newText);

    if (onTyping && newText.trim() && !isTypingRef.current) {
      isTypingRef.current = true;
      onTyping(true);
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    typingTimeoutRef.current = setTimeout(() => {
      if (isTypingRef.current) {
        isTypingRef.current = false;
        onTyping?.(false);
      }
    }, 2000);
  };

  const handleSend = () => {
    const trimmed = text.trim();
    if (!trimmed) return;

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    if (isTypingRef.current) {
      isTypingRef.current = false;
      onTyping?.(false);
    }

    onSendMessage(trimmed);
    setText('');
  };

  const handleKeyPress = (e: any) => {
    if (Platform.OS === 'web' && e?.nativeEvent?.key === 'Enter' && !e?.nativeEvent?.shiftKey) {
      e.preventDefault?.();
      handleSend();
    }
  };

  return (
    <>
      <View style={styles.container}>
        {/* WhatsApp-style + Attachment Sheet Trigger */}
        <TouchableOpacity
          style={styles.outsideIconBtn}
          onPress={() => setShowAttachSheet(true)}
          disabled={isSendingMedia}
          activeOpacity={0.7}
        >
          {isSendingMedia ? (
            <ActivityIndicator size="small" color="#FF2D55" />
          ) : (
            <View style={styles.attachCircleBtn}>
              <FontAwesome name="plus" size={16} color="#ffffff" />
            </View>
          )}
        </TouchableOpacity>

        {/* Rounded Capsule Composer */}
        <View style={[styles.inputCapsule, isViewOnceMode && styles.inputCapsuleViewOnce]}>
          <TextInput
            style={styles.input}
            placeholder={isViewOnceMode ? 'View-once mode active...' : 'Write a love note...'}
            placeholderTextColor={isViewOnceMode ? '#FF7296' : '#888888'}
            value={text}
            onChangeText={handleTextChange}
            onKeyPress={handleKeyPress}
            multiline
            maxLength={1000}
          />

          {onCameraPress && (
            <TouchableOpacity
              style={styles.capsuleIconBtn}
              onPress={onCameraPress}
              disabled={isSendingMedia}
              activeOpacity={0.7}
            >
              <FontAwesome name="camera" size={16} color="#bbbbbb" />
            </TouchableOpacity>
          )}

          {onToggleViewOnce && (
            <TouchableOpacity
              style={[styles.viewOnceBtn, isViewOnceMode && styles.viewOnceBtnActive]}
              onPress={onToggleViewOnce}
              activeOpacity={0.75}
            >
              <Text style={[styles.viewOnceText, isViewOnceMode && styles.viewOnceTextActive]}>
                1x
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Send or Voice Mic */}
        {text.trim() ? (
          <TouchableOpacity
            style={[styles.sendBtn, isSending && styles.sendBtnDisabled]}
            onPress={handleSend}
            disabled={isSending}
          >
            {isSending ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <FontAwesome name="paper-plane" size={16} color="#fff" />
            )}
          </TouchableOpacity>
        ) : voiceRecorder ? (
          voiceRecorder
        ) : (
          <TouchableOpacity style={styles.outsideIconBtn}>
            <FontAwesome name="microphone" size={22} color="#FF2D55" />
          </TouchableOpacity>
        )}
      </View>

      {/* WhatsApp-style Dark Glass Attachment Sheet */}
      <Modal
        visible={showAttachSheet}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAttachSheet(false)}
      >
        <TouchableOpacity
          style={styles.sheetOverlay}
          activeOpacity={1}
          onPress={() => setShowAttachSheet(false)}
        >
          <View style={styles.sheetCard}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Share in Chat</Text>

            <View style={styles.sheetGrid}>
              {onSendMedia && (
                <TouchableOpacity
                  style={styles.sheetOption}
                  onPress={() => {
                    setShowAttachSheet(false);
                    onSendMedia();
                  }}
                >
                  <View style={[styles.sheetIconCircle, { backgroundColor: 'rgba(139, 92, 246, 0.2)', borderColor: '#8B5CF6' }]}>
                    <FontAwesome name="image" size={20} color="#A78BFA" />
                  </View>
                  <Text style={styles.sheetLabel}>Photo & Video</Text>
                </TouchableOpacity>
              )}

              {onCameraPress && (
                <TouchableOpacity
                  style={styles.sheetOption}
                  onPress={() => {
                    setShowAttachSheet(false);
                    onCameraPress();
                  }}
                >
                  <View style={[styles.sheetIconCircle, { backgroundColor: 'rgba(255, 45, 85, 0.2)', borderColor: '#FF2D55' }]}>
                    <FontAwesome name="camera" size={20} color="#FF5C97" />
                  </View>
                  <Text style={styles.sheetLabel}>Camera</Text>
                </TouchableOpacity>
              )}

              {onSendDocument && (
                <TouchableOpacity
                  style={styles.sheetOption}
                  onPress={() => {
                    setShowAttachSheet(false);
                    onSendDocument();
                  }}
                >
                  <View style={[styles.sheetIconCircle, { backgroundColor: 'rgba(59, 130, 246, 0.2)', borderColor: '#3B82F6' }]}>
                    <FontAwesome name="file-text" size={20} color="#60A5FA" />
                  </View>
                  <Text style={styles.sheetLabel}>Document</Text>
                </TouchableOpacity>
              )}

              {onToggleViewOnce && (
                <TouchableOpacity
                  style={styles.sheetOption}
                  onPress={() => {
                    onToggleViewOnce();
                    setShowAttachSheet(false);
                  }}
                >
                  <View
                    style={[
                      styles.sheetIconCircle,
                      {
                        backgroundColor: isViewOnceMode ? '#FF2D55' : 'rgba(236, 72, 153, 0.16)',
                        borderColor: '#EC4899',
                      },
                    ]}
                  >
                    <Text style={styles.sheetOneX}>1x</Text>
                  </View>
                  <Text style={styles.sheetLabel}>
                    {isViewOnceMode ? 'View Once: ON' : 'View Once'}
                  </Text>
                </TouchableOpacity>
              )}

              {onOpenMiniGames && (
                <TouchableOpacity
                  style={styles.sheetOption}
                  onPress={() => {
                    setShowAttachSheet(false);
                    onOpenMiniGames();
                  }}
                >
                  <View style={[styles.sheetIconCircle, { backgroundColor: 'rgba(16, 185, 129, 0.18)', borderColor: '#10B981' }]}>
                    <FontAwesome name="gamepad" size={20} color="#34D399" />
                  </View>
                  <Text style={styles.sheetLabel}>Chat Games</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: '#000000',
    borderTopWidth: 1,
    borderTopColor: '#1A1A1A',
  },
  outsideIconBtn: {
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attachCircleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#14141A',
  },
  inputCapsule: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0D0D12',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#33333D',
    paddingHorizontal: 14,
    paddingVertical: 3,
    marginHorizontal: 8,
    minHeight: 44,
  },
  inputCapsuleViewOnce: {
    borderColor: '#FF2D55',
  },
  input: {
    flex: 1,
    color: '#ffffff',
    fontSize: 15,
    maxHeight: 100,
    paddingVertical: 7,
  },
  capsuleIconBtn: {
    padding: 6,
    marginLeft: 2,
  },
  viewOnceBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.3,
    borderColor: '#666',
    marginLeft: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewOnceBtnActive: {
    backgroundColor: '#FF2D55',
    borderColor: '#FF2D55',
  },
  viewOnceText: {
    color: '#aaaaaa',
    fontSize: 10,
    fontWeight: '800',
  },
  viewOnceTextActive: {
    color: '#ffffff',
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FF2D55',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendBtnDisabled: {
    backgroundColor: '#333333',
  },
  sheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'flex-end',
  },
  sheetCard: {
    backgroundColor: '#121218',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 32 : 24,
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  sheetHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignSelf: 'center',
    marginBottom: 14,
  },
  sheetTitle: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 18,
    textAlign: 'center',
  },
  sheetGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    flexWrap: 'wrap',
    gap: 12,
  },
  sheetOption: {
    alignItems: 'center',
    width: 74,
    gap: 8,
  },
  sheetIconCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 1.2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sheetOneX: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '800',
  },
  sheetLabel: {
    color: '#ddd',
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
});
