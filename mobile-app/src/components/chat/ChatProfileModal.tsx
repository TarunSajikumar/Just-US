import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
  Image,
  SafeAreaView,
} from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import { COLORS } from '../../theme/colors';
import { ChatMessage, resolveMediaUrl } from '../../services/messageService';
import { MediaViewerModal } from './MediaViewerModal';

interface ChatProfileModalProps {
  visible: boolean;
  onClose: () => void;
  partnerName: string;
  partnerProfilePicture?: string | null;
  isOnline: boolean;
  lastSeen?: string | Date | null;
  messages: ChatMessage[];
  onOpenMiniGames: () => void;
}

export const ChatProfileModal: React.FC<ChatProfileModalProps> = ({
  visible,
  onClose,
  partnerName,
  partnerProfilePicture,
  isOnline,
  lastSeen,
  messages,
  onOpenMiniGames,
}) => {
  const [tab, setTab] = useState<'media' | 'saved' | 'pinned'>('media');
  const [viewerItem, setViewerItem] = useState<ChatMessage | null>(null);

  const mediaMessages = messages.filter(
    (m) => m.media_url && (m.media_type === 'photo' || m.media_type === 'video') && (!m.is_view_once || m.saved_in_chat)
  );
  const savedMessages = messages.filter((m) => m.is_saved || m.saved_in_chat);
  const pinnedMessages = messages.filter((m) => m.is_pinned);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <SafeAreaView style={styles.modalOverlay}>
        <View style={styles.container}>
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <FontAwesome name="times" size={20} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Us Chat Profile</Text>
            <TouchableOpacity onPress={() => { onClose(); onOpenMiniGames(); }}>
              <FontAwesome name="gamepad" size={22} color={COLORS.primary} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.body}>
            {/* User Profile Info Card */}
            <View style={styles.profileCard}>
              <View style={styles.avatar}>
                {partnerProfilePicture ? (
                  <Image source={{ uri: partnerProfilePicture }} style={styles.avatarImg} />
                ) : (
                  <Text style={styles.avatarInitials}>{partnerName?.charAt(0)?.toUpperCase() || 'P'}</Text>
                )}
                <View style={[styles.statusDot, isOnline ? styles.statusOnline : styles.statusOffline]} />
              </View>
              <Text style={styles.partnerName}>{partnerName}</Text>
              <Text style={[styles.statusText, isOnline && styles.onlineText]}>
                {isOnline ? 'Online now ❤️' : 'Offline'}
              </Text>
            </View>

            {/* Quick Action Button */}
            <TouchableOpacity
              style={styles.gameBanner}
              onPress={() => { onClose(); onOpenMiniGames(); }}
            >
              <FontAwesome name="gamepad" size={24} color="#fff" />
              <View style={styles.gameBannerText}>
                <Text style={styles.gameBannerTitle}>Couple Mini Games</Text>
                <Text style={styles.gameBannerSub}>Truth or Dare, Story Builder, Guess My Drawing &amp; more!</Text>
              </View>
              <FontAwesome name="chevron-right" size={14} color="#fff" />
            </TouchableOpacity>

            {/* Section Tabs */}
            <View style={styles.tabsRow}>
              <TouchableOpacity
                style={[styles.tabBtn, tab === 'media' && styles.tabBtnActive]}
                onPress={() => setTab('media')}
              >
                <Text style={[styles.tabText, tab === 'media' && styles.tabTextActive]}>
                  Media ({mediaMessages.length})
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.tabBtn, tab === 'saved' && styles.tabBtnActive]}
                onPress={() => setTab('saved')}
              >
                <Text style={[styles.tabText, tab === 'saved' && styles.tabTextActive]}>
                  Saved ({savedMessages.length})
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.tabBtn, tab === 'pinned' && styles.tabBtnActive]}
                onPress={() => setTab('pinned')}
              >
                <Text style={[styles.tabText, tab === 'pinned' && styles.tabTextActive]}>
                  Pinned ({pinnedMessages.length})
                </Text>
              </TouchableOpacity>
            </View>

            {/* Tab Contents */}
            {tab === 'media' && (
              <View style={styles.gridContainer}>
                {mediaMessages.length === 0 ? (
                  <Text style={styles.emptyText}>No photos or videos shared yet.</Text>
                ) : (
                  mediaMessages.map((m) => {
                    const resolvedUrl = resolveMediaUrl(m.media_url);
                    return (
                      <TouchableOpacity
                        key={m.id}
                        style={styles.gridItem}
                        onPress={() => setViewerItem(m)}
                        activeOpacity={0.8}
                      >
                        {m.media_type === 'video' ? (
                          <View style={styles.videoGridBox}>
                            <FontAwesome name="play-circle" size={28} color="#fff" />
                            <Text style={styles.videoGridTag}>VIDEO</Text>
                          </View>
                        ) : (
                          <Image source={{ uri: resolvedUrl }} style={styles.gridImage} resizeMode="cover" />
                        )}
                      </TouchableOpacity>
                    );
                  })
                )}
              </View>
            )}

            {tab === 'saved' && (
              <View style={styles.listContainer}>
                {savedMessages.length === 0 ? (
                  <Text style={styles.emptyText}>No saved messages or photos.</Text>
                ) : (
                  savedMessages.map(m => (
                    <View key={m.id} style={styles.savedCard}>
                      <FontAwesome name="bookmark" size={14} color={COLORS.primary} style={{ marginRight: 10 }} />
                      <Text style={styles.savedCardText} numberOfLines={2}>
                        {m.message || 'Saved photo/media'}
                      </Text>
                    </View>
                  ))
                )}
              </View>
            )}

            {tab === 'pinned' && (
              <View style={styles.listContainer}>
                {pinnedMessages.length === 0 ? (
                  <Text style={styles.emptyText}>No pinned messages.</Text>
                ) : (
                  pinnedMessages.map(m => (
                    <View key={m.id} style={styles.savedCard}>
                      <FontAwesome name="thumb-tack" size={14} color={COLORS.primary} style={{ marginRight: 10 }} />
                      <Text style={styles.savedCardText} numberOfLines={2}>
                        {m.message || 'Pinned media'}
                      </Text>
                    </View>
                  ))
                )}
              </View>
            )}
          </ScrollView>
        </View>
      </SafeAreaView>

      {viewerItem && (
        <MediaViewerModal
          visible={Boolean(viewerItem)}
          onClose={() => setViewerItem(null)}
          mediaUrl={resolveMediaUrl(viewerItem.media_url)}
          mediaType={viewerItem.media_type === 'video' ? 'video' : 'photo'}
          senderName={partnerName}
          caption={viewerItem.message}
        />
      )}
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'flex-end',
  },
  container: {
    backgroundColor: COLORS.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    minHeight: '80%',
    maxHeight: '92%',
    paddingHorizontal: 20,
    paddingTop: 16,
    borderWidth: 1,
    borderColor: '#333',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#222',
  },
  closeBtn: {
    padding: 6,
  },
  headerTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  body: {
    paddingVertical: 20,
  },
  profileCard: {
    alignItems: 'center',
    marginBottom: 20,
  },
  avatar: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#FF2D55',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
    overflow: 'hidden',
  },
  avatarImg: {
    width: 70,
    height: 70,
    borderRadius: 35,
  },
  avatarInitials: {
    color: '#ffffff',
    fontSize: 28,
    fontWeight: 'bold',
  },
  statusDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    position: 'absolute',
    bottom: 2,
    right: 2,
    borderWidth: 2,
    borderColor: COLORS.card,
  },
  statusOnline: { backgroundColor: COLORS.success },
  statusOffline: { backgroundColor: COLORS.subtext },
  partnerName: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
  },
  statusText: {
    color: COLORS.subtext,
    fontSize: 13,
    marginTop: 2,
  },
  onlineText: { color: COLORS.success },
  gameBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
    gap: 14,
  },
  gameBannerText: { flex: 1 },
  gameBannerTitle: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  gameBannerSub: { color: '#eee', fontSize: 12, marginTop: 2 },
  tabsRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#333',
    marginBottom: 16,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
  },
  tabBtnActive: {
    borderBottomWidth: 2,
    borderBottomColor: COLORS.primary,
  },
  tabText: {
    color: COLORS.subtext,
    fontSize: 13,
    fontWeight: '600',
  },
  tabTextActive: {
    color: COLORS.primary,
    fontWeight: 'bold',
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  gridItem: {
    width: '31%',
    height: 100,
    borderRadius: 8,
    overflow: 'hidden',
  },
  gridImage: {
    width: '100%',
    height: '100%',
  },
  videoGridBox: {
    flex: 1,
    backgroundColor: '#14141D',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2A2A36',
    borderRadius: 8,
    gap: 4,
  },
  videoGridTag: {
    color: '#ccc',
    fontSize: 9,
    fontWeight: '700',
  },
  listContainer: {
    gap: 10,
  },
  savedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A1A',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#333',
  },
  savedCardText: {
    color: '#fff',
    fontSize: 14,
    flex: 1,
  },
  emptyText: {
    color: COLORS.subtext,
    fontSize: 14,
    textAlign: 'center',
    marginVertical: 20,
    width: '100%',
  },
});
