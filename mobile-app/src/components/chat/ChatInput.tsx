import React, { useState, useRef } from 'react';
import {
  View,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import { COLORS } from '../../theme/colors';

interface ChatInputProps {
  onSendMessage: (text: string) => void;
  onSendMedia?: () => void;
  onCameraPress?: () => void;
  onTyping?: (isTyping: boolean) => void;
  partnerId?: string;
  isSendingMedia?: boolean;
  isSending?: boolean;
  voiceRecorder?: React.ReactNode;
  isViewOnceMode?: boolean;
  onToggleViewOnce?: () => void;
}

export const ChatInput = ({
  onSendMessage,
  onSendMedia,
  onCameraPress,
  onTyping,
  partnerId,
  isSendingMedia,
  isSending,
  voiceRecorder,
  isViewOnceMode = false,
  onToggleViewOnce,
}: ChatInputProps) => {
  const [text, setText] = useState('');
  const typingTimeoutRef = useRef<any>(null);
  const isTypingRef = useRef(false);

  const handleTextChange = (newText: string) => {
    setText(newText);

    // Emit typing started
    if (onTyping && newText.trim() && !isTypingRef.current) {
      isTypingRef.current = true;
      onTyping(true);
    }

    // Reset typing timeout — stop typing after 2s of inactivity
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

    // Stop typing indicator on send
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    if (isTypingRef.current) {
      isTypingRef.current = false;
      onTyping?.(false);
    }

    onSendMessage(trimmed);
    setText('');
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={styles.outsideIconBtn}
        onPress={onSendMedia}
        disabled={isSendingMedia}
        activeOpacity={0.7}
      >
        {isSendingMedia ? (
          <ActivityIndicator size="small" color="#FF2D55" />
        ) : (
          <View style={styles.gallerySquareBtn}>
            <FontAwesome name="image" size={17} color="#cccccc" />
          </View>
        )}
      </TouchableOpacity>

      <View style={styles.inputCapsule}>
        <TextInput
          style={styles.input}
          placeholder="Write a love note..."
          placeholderTextColor="#888888"
          value={text}
          onChangeText={handleTextChange}
          multiline
          maxLength={1000}
        />

        {onCameraPress && (
          <TouchableOpacity style={styles.capsuleIconBtn} onPress={onCameraPress} disabled={isSendingMedia}>
            <FontAwesome name="camera" size={17} color="#aaaaaa" />
          </TouchableOpacity>
        )}

        {onToggleViewOnce && (
          <TouchableOpacity
            style={[styles.viewOnceBtn, isViewOnceMode && styles.viewOnceBtnActive]}
            onPress={onToggleViewOnce}
          >
            <FontAwesome name="eye" size={13} color={isViewOnceMode ? '#fff' : '#aaaaaa'} />
          </TouchableOpacity>
        )}
      </View>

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
  gallerySquareBtn: {
    width: 36,
    height: 36,
    borderRadius: 9,
    borderWidth: 1.2,
    borderColor: '#666666',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#111111',
  },
  inputCapsule: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0A0A0A',
    borderRadius: 25,
    borderWidth: 1,
    borderColor: '#444444',
    paddingHorizontal: 16,
    paddingVertical: 4,
    marginHorizontal: 8,
    minHeight: 46,
  },
  input: {
    flex: 1,
    color: '#ffffff',
    fontSize: 15,
    maxHeight: 100,
    paddingVertical: 8,
  },
  capsuleIconBtn: {
    padding: 6,
    marginLeft: 4,
  },
  viewOnceBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#555',
    marginLeft: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewOnceBtnActive: {
    backgroundColor: '#FF2D55',
    borderColor: '#FF2D55',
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
});
