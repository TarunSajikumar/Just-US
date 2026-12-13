import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, SafeAreaView, Platform, Image } from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import { COLORS } from '../../theme/colors';

interface ChatHeaderProps {
  partnerName: string;
  partnerProfilePicture?: string | null;
  isOnline: boolean;
  lastSeen?: string | Date | null;
  onSearch?: () => void;
  onCall?: () => void;
  isTyping?: boolean;
  unreadCount?: number;
  onMute?: () => void;
  isMuted?: boolean;
  onPinMessages?: () => void;
  onSavedMessages?: () => void;
  onSelectMessages?: () => void;
  isSelectionMode?: boolean;
  selectedCount?: number;
  onDeleteSelected?: () => void;
  onProfilePress?: () => void;
  onOpenMiniGames?: () => void;
}

function formatLastSeen(lastSeenDateStr?: string | Date | null): string {
  if (!lastSeenDateStr) return 'Offline';
  try {
    const lastSeen = new Date(lastSeenDateStr);
    if (isNaN(lastSeen.getTime())) return 'Offline';

    const now = new Date();
    const diffMs = now.getTime() - lastSeen.getTime();

    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'Away (just now)';
    if (mins < 60) return `Away (${mins}m ago)`;

    const hours = Math.floor(mins / 60);
    if (hours < 24) return `Away (${hours}h ago)`;

    const days = Math.floor(hours / 24);
    if (days < 7) return `Away (${days}d ago)`;

    return `Last seen ${lastSeen.toLocaleDateString()}`;
  } catch {
    return 'Offline';
  }
}

export const ChatHeader = ({
  partnerName,
  partnerProfilePicture,
  isOnline,
  lastSeen,
  onSearch,
  onCall,
  isTyping,
  unreadCount = 0,
  onMute,
  isMuted = false,
  onPinMessages,
  onSavedMessages,
  onSelectMessages,
  isSelectionMode = false,
  selectedCount = 0,
  onDeleteSelected,
  onProfilePress,
  onOpenMiniGames,
}: ChatHeaderProps) => {
  if (isSelectionMode) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.container}>
          <View style={styles.left}>
            <TouchableOpacity style={styles.iconBtn} onPress={onSelectMessages}>
              <FontAwesome name="arrow-left" size={18} color="#fff" />
            </TouchableOpacity>
            <Text style={[styles.name, { marginLeft: 15 }]}>{selectedCount} Selected</Text>
          </View>
          <View style={styles.right}>
            {onDeleteSelected && selectedCount > 0 && (
              <TouchableOpacity style={styles.iconBtn} onPress={onDeleteSelected}>
                <FontAwesome name="trash" size={18} color="#ff4444" />
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.iconBtn} onPress={onSelectMessages}>
              <FontAwesome name="times" size={18} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <TouchableOpacity style={styles.left} onPress={onProfilePress} activeOpacity={0.7}>
          <View style={styles.avatar}>
            {partnerProfilePicture ? (
              <Image source={{ uri: partnerProfilePicture }} style={styles.avatarImg} />
            ) : (
              <Text style={styles.avatarInitial}>{partnerName?.charAt(0)?.toUpperCase() || 'P'}</Text>
            )}
          </View>
          <View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={styles.name}>{partnerName}</Text>
              {isMuted && <FontAwesome name="volume-off" size={12} color={COLORS.subtext} />}
            </View>
            <View style={styles.statusRow}>
              <View style={[
                styles.statusDot, 
                isOnline && styles.statusDotOnline,
                isTyping && styles.statusDotTyping
              ]} />
              <Text style={[
                styles.status, 
                isOnline && styles.onlineText,
                isTyping && styles.typingTextHeader
              ]}>
                {isTyping ? 'typing...' : isOnline ? 'Online now ❤️' : formatLastSeen(lastSeen)}
              </Text>
            </View>
          </View>
        </TouchableOpacity>

        <View style={styles.right}>
          {onOpenMiniGames && (
            <TouchableOpacity style={styles.iconBtn} onPress={onOpenMiniGames}>
              <FontAwesome name="gamepad" size={18} color={COLORS.primary} />
            </TouchableOpacity>
          )}
          {onSearch && (
            <TouchableOpacity style={styles.iconBtn} onPress={onSearch}>
              <FontAwesome name="search" size={16} color="#fff" />
            </TouchableOpacity>
          )}
          {onPinMessages && (
            <TouchableOpacity style={styles.iconBtn} onPress={onPinMessages}>
              <FontAwesome name="thumb-tack" size={16} color="#fff" />
            </TouchableOpacity>
          )}
          {onSavedMessages && (
            <TouchableOpacity style={styles.iconBtn} onPress={onSavedMessages}>
              <FontAwesome name="bookmark" size={16} color="#fff" />
            </TouchableOpacity>
          )}
          {onSelectMessages && (
            <TouchableOpacity style={styles.iconBtn} onPress={onSelectMessages}>
              <FontAwesome name="check-square-o" size={16} color="#fff" />
            </TouchableOpacity>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: '#000000',
    borderBottomWidth: 1,
    borderBottomColor: '#1A1A1A',
  },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginTop: Platform.OS === 'android' ? 30 : 0,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FF2D55',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
    overflow: 'hidden',
  },
  avatarImg: {
    width: 38,
    height: 38,
    borderRadius: 19,
  },
  avatarInitial: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  name: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#666',
  },
  statusDotOnline: {
    backgroundColor: '#4CAF50',
  },
  statusDotTyping: {
    backgroundColor: '#FF2D55',
  },
  status: {
    color: '#888888',
    fontSize: 12,
  },
  onlineText: {
    color: '#4CAF50',
  },
  typingTextHeader: {
    color: '#FF2D55',
    fontWeight: '600',
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconBtn: {
    marginLeft: 14,
    padding: 6,
  },
});
