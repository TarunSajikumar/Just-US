import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
  Image,
  TextInput,
  Linking,
  Platform,
  Clipboard,
  SafeAreaView,
} from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import Toast from 'react-native-toast-message';
import { COLORS } from '../../theme/colors';
import { ChatMessage, resolveMediaUrl } from '../../services/messageService';
import { MediaViewerModal } from './MediaViewerModal';

export type CollectionCategory =
  | 'all'
  | 'photo'
  | 'video'
  | 'message'
  | 'link'
  | 'audio'
  | 'document';

interface CollectionModalProps {
  visible: boolean;
  mode: 'pinned' | 'saved';
  items: ChatMessage[];
  currentUserId: string;
  partnerName: string;
  playingMessageId?: string | null;
  onClose: () => void;
  onJumpToMessage: (messageId: string) => void;
  onRemoveItem: (messageId: string) => void;
  onPlayVoice?: (messageId: string, mediaUrl: string) => void;
  onReplyMessage?: (message: ChatMessage) => void;
}

const URL_EXTRACT_RE = /(https?:\/\/[^\s]+|www\.[^\s]+)/i;

function extractFirstUrl(text?: string | null): string | null {
  if (!text) return null;
  const match = text.match(URL_EXTRACT_RE);
  return match ? match[0] : null;
}

function normalizeUrl(raw: string): string {
  return /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
}

function getDomainLabel(rawUrl: string): string {
  try {
    const parsed = new URL(normalizeUrl(rawUrl));
    return parsed.hostname.replace(/^www\./, '');
  } catch {
    return rawUrl;
  }
}

function categorizeMessage(item: ChatMessage): Exclude<CollectionCategory, 'all'> {
  if (item.media_type === 'photo' && item.media_url) return 'photo';
  if (item.media_type === 'video' && item.media_url) return 'video';
  if ((item.is_voice || item.media_type === 'audio') && item.media_url) return 'audio';
  if (item.media_type === 'document' && item.media_url) return 'document';
  if (extractFirstUrl(item.message)) return 'link';
  return 'message';
}

function formatDateTime(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' }) +
    ' • ' +
    d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
}

function formatDuration(secs?: number): string {
  if (!secs) return '0:00';
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

const CATEGORY_META: {
  key: Exclude<CollectionCategory, 'all'>;
  label: string;
  icon: React.ComponentProps<typeof FontAwesome>['name'];
}[] = [
  { key: 'photo', label: 'Photos', icon: 'image' },
  { key: 'video', label: 'Videos', icon: 'video-camera' },
  { key: 'message', label: 'Messages', icon: 'comment' },
  { key: 'link', label: 'Links', icon: 'link' },
  { key: 'audio', label: 'Audio', icon: 'microphone' },
  { key: 'document', label: 'Docs', icon: 'file-text' },
];

export const CollectionModal: React.FC<CollectionModalProps> = ({
  visible,
  mode,
  items,
  currentUserId,
  partnerName,
  playingMessageId,
  onClose,
  onJumpToMessage,
  onRemoveItem,
  onPlayVoice,
  onReplyMessage,
}) => {
  const [activeTab, setActiveTab] = useState<CollectionCategory>('all');
  const [searchText, setSearchText] = useState('');
  const [viewerItem, setViewerItem] = useState<ChatMessage | null>(null);

  const isPinnedMode = mode === 'pinned';
  const titleText = isPinnedMode ? 'Pinned Collection' : 'Saved Collection';
  const removeLabel = isPinnedMode ? 'Unpin' : 'Unsave';
  const emptyLabel = isPinnedMode ? 'No pinned items yet' : 'No saved items yet';

  const filteredBySearch = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => {
      const textMatch = item.message?.toLowerCase().includes(q);
      const urlMatch = item.media_url?.toLowerCase().includes(q);
      return Boolean(textMatch || urlMatch);
    });
  }, [items, searchText]);

  const grouped = useMemo(() => {
    const buckets: Record<Exclude<CollectionCategory, 'all'>, ChatMessage[]> = {
      photo: [],
      video: [],
      message: [],
      link: [],
      audio: [],
      document: [],
    };
    for (const item of filteredBySearch) {
      buckets[categorizeMessage(item)].push(item);
    }
    return buckets;
  }, [filteredBySearch]);

  const totalCount = filteredBySearch.length;

  const copyText = async (value: string, feedback: string) => {
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        Clipboard.setString(value);
      }
      Toast.show({ type: 'success', text1: feedback });
    } catch {
      Clipboard.setString(value);
      Toast.show({ type: 'success', text1: feedback });
    }
  };

  const renderMediaGrid = (list: ChatMessage[], kind: 'photo' | 'video') => (
    <View style={styles.mediaGrid}>
      {list.map((item) => {
        const resolvedUrl = resolveMediaUrl(item.media_url);
        const isMe = item.sender_id === currentUserId;
        const lockedViewOnce =
          Boolean(item.is_view_once) && !item.saved_in_chat && Boolean(item.is_viewed) && !isMe;

        return (
          <View key={item.id} style={styles.gridCard}>
            <TouchableOpacity
              style={styles.gridMediaTouch}
              activeOpacity={0.85}
              onPress={() => {
                if (lockedViewOnce) {
                  Toast.show({ type: 'info', text1: 'View-once media already opened' });
                  return;
                }
                setViewerItem(item);
              }}
            >
              {lockedViewOnce ? (
                <View style={styles.gridLockedBox}>
                  <FontAwesome name="lock" size={20} color="#888" />
                  <Text style={styles.gridLockedText}>Opened</Text>
                </View>
              ) : kind === 'photo' ? (
                <Image
                  source={{ uri: resolvedUrl }}
                  style={styles.gridImage}
                  resizeMode="cover"
                />
              ) : (
                <View style={styles.gridVideoBox}>
                  {Platform.OS === 'web' &&
                    resolvedUrl &&
                    React.createElement('video', {
                      src: `${resolvedUrl}#t=0.1`,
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
                  <View style={styles.gridVideoShade} />
                  <View style={styles.gridPlayCircle}>
                    <FontAwesome name="play" size={14} color="#fff" style={{ marginLeft: 2 }} />
                  </View>
                  <View style={styles.gridVideoTag}>
                    <Text style={styles.gridVideoTagText}>VIDEO</Text>
                  </View>
                </View>
              )}
            </TouchableOpacity>

            {/* Quick Go & Remove action strip */}
            <View style={styles.gridFooterRow}>
              <TouchableOpacity
                style={styles.gridMiniBtn}
                onPress={() => onJumpToMessage(item.id)}
              >
                <FontAwesome name="location-arrow" size={11} color="#fff" />
                <Text style={styles.gridMiniBtnText}>Chat</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.gridMiniBtn, styles.gridRemoveBtn]}
                onPress={() => onRemoveItem(item.id)}
              >
                <FontAwesome name="times" size={11} color="#FF5C7C" />
              </TouchableOpacity>
            </View>
          </View>
        );
      })}
    </View>
  );

  const renderCardItem = (
    item: ChatMessage,
    category: Exclude<CollectionCategory, 'all'>,
  ) => {
    const isMe = item.sender_id === currentUserId;
    const senderLabel = isMe ? 'You' : partnerName;
    const timeLabel = formatDateTime(item.created_at);
    const resolvedUrl = resolveMediaUrl(item.media_url);
    const linkUrl = category === 'link' ? extractFirstUrl(item.message) : null;
    const isPlaying = playingMessageId === item.id;

    return (
      <View key={item.id} style={styles.itemCard}>
        <View style={styles.itemHeaderRow}>
          <View style={styles.itemSenderRow}>
            <View style={styles.categoryBadge}>
              <FontAwesome
                name={
                  category === 'link'
                    ? 'link'
                    : category === 'audio'
                      ? 'microphone'
                      : category === 'document'
                        ? 'file-text'
                        : 'comment'
                }
                size={10}
                color={COLORS.primary}
              />
            </View>
            <Text style={styles.itemSender}>{senderLabel}</Text>
          </View>
          <Text style={styles.itemTime}>{timeLabel}</Text>
        </View>

        {/* Link card body */}
        {category === 'link' && linkUrl && (
          <TouchableOpacity
            style={styles.linkPreviewBox}
            activeOpacity={0.8}
            onPress={() => Linking.openURL(normalizeUrl(linkUrl))}
          >
            <View style={styles.linkIconWrap}>
              <FontAwesome name="globe" size={18} color="#60A5FA" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.linkDomain} numberOfLines={1}>
                {getDomainLabel(linkUrl)}
              </Text>
              <Text style={styles.linkUrlText} numberOfLines={1}>
                {linkUrl}
              </Text>
              {item.message.trim() !== linkUrl && (
                <Text style={styles.linkMsgSnippet} numberOfLines={2}>
                  {item.message}
                </Text>
              )}
            </View>
            <FontAwesome name="external-link" size={14} color="#888" />
          </TouchableOpacity>
        )}

        {/* Audio card body */}
        {category === 'audio' && resolvedUrl && (
          <TouchableOpacity
            style={styles.audioBox}
            activeOpacity={0.8}
            onPress={() => onPlayVoice?.(item.id, resolvedUrl)}
          >
            <View style={styles.audioPlayBtn}>
              <FontAwesome
                name={isPlaying ? 'pause' : 'play'}
                size={13}
                color="#fff"
                style={!isPlaying ? { marginLeft: 2 } : undefined}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.audioTitle}>
                {isPlaying ? 'Playing voice note...' : 'Voice Message'}
              </Text>
              <Text style={styles.audioSub}>{formatDuration(item.voice_duration)}</Text>
            </View>
          </TouchableOpacity>
        )}

        {/* Document card body */}
        {category === 'document' && resolvedUrl && (
          <TouchableOpacity
            style={styles.docBox}
            activeOpacity={0.8}
            onPress={() => Linking.openURL(resolvedUrl)}
          >
            <FontAwesome name="file-pdf-o" size={20} color="#60A5FA" />
            <Text style={styles.docName} numberOfLines={1}>
              {resolvedUrl.split('/').pop() || 'Document'}
            </Text>
            <FontAwesome name="external-link" size={13} color="#888" />
          </TouchableOpacity>
        )}

        {/* Standard text message body */}
        {category === 'message' && (
          <Text style={styles.messageText}>{item.message}</Text>
        )}

        {/* Action footer */}
        <View style={styles.itemActionsRow}>
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => onJumpToMessage(item.id)}
          >
            <FontAwesome name="location-arrow" size={11} color="#fff" />
            <Text style={styles.actionBtnText}>Go to chat</Text>
          </TouchableOpacity>

          {category === 'link' && linkUrl && (
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => copyText(linkUrl, 'Link copied')}
            >
              <FontAwesome name="copy" size={11} color="#fff" />
              <Text style={styles.actionBtnText}>Copy link</Text>
            </TouchableOpacity>
          )}

          {category === 'message' && (
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => copyText(item.message, 'Message copied')}
            >
              <FontAwesome name="copy" size={11} color="#fff" />
              <Text style={styles.actionBtnText}>Copy</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[styles.actionBtn, styles.removeActionBtn]}
            onPress={() => onRemoveItem(item.id)}
          >
            <FontAwesome name="times" size={11} color="#FF5C7C" />
            <Text style={[styles.actionBtnText, { color: '#FF5C7C' }]}>{removeLabel}</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderSection = (
    key: Exclude<CollectionCategory, 'all'>,
    label: string,
    icon: React.ComponentProps<typeof FontAwesome>['name'],
    list: ChatMessage[],
    showHeader: boolean,
  ) => {
    if (list.length === 0) return null;
    return (
      <View key={key} style={styles.sectionBlock}>
        {showHeader && (
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleRow}>
              <FontAwesome name={icon} size={13} color={COLORS.primary} />
              <Text style={styles.sectionTitle}>
                {label} ({list.length})
              </Text>
            </View>
            <TouchableOpacity onPress={() => setActiveTab(key)}>
              <Text style={styles.seeAllText}>See only {label} →</Text>
            </TouchableOpacity>
          </View>
        )}

        {key === 'photo' || key === 'video' ? (
          renderMediaGrid(list, key)
        ) : (
          <View style={styles.cardsColumn}>
            {list.map((item) => renderCardItem(item, key))}
          </View>
        )}
      </View>
    );
  };

  const viewerResolvedUrl = viewerItem ? resolveMediaUrl(viewerItem.media_url) : undefined;
  const viewerSenderName = viewerItem
    ? viewerItem.sender_id === currentUserId
      ? 'You'
      : partnerName
    : '';

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <SafeAreaView style={styles.overlay}>
        <View style={styles.sheet}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerTitleGroup}>
              <FontAwesome
                name={isPinnedMode ? 'thumb-tack' : 'bookmark'}
                size={17}
                color={COLORS.primary}
              />
              <Text style={styles.headerTitle}>{titleText}</Text>
              <View style={styles.totalBadge}>
                <Text style={styles.totalBadgeText}>{items.length}</Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <FontAwesome name="times" size={18} color="#fff" />
            </TouchableOpacity>
          </View>

          {/* Search Bar */}
          {items.length > 0 && (
            <View style={styles.searchBox}>
              <FontAwesome name="search" size={13} color="#777" />
              <TextInput
                style={styles.searchInput}
                placeholder={`Search ${isPinnedMode ? 'pinned' : 'saved'} photos, links, messages...`}
                placeholderTextColor="#777"
                value={searchText}
                onChangeText={setSearchText}
              />
              {searchText.length > 0 && (
                <TouchableOpacity onPress={() => setSearchText('')}>
                  <FontAwesome name="times-circle" size={14} color="#777" />
                </TouchableOpacity>
              )}
            </View>
          )}

          {/* Category Filter Pills */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tabsRow}
            style={styles.tabsScroll}
          >
            <TouchableOpacity
              style={[styles.tabPill, activeTab === 'all' && styles.tabPillActive]}
              onPress={() => setActiveTab('all')}
            >
              <Text style={[styles.tabText, activeTab === 'all' && styles.tabTextActive]}>
                All ({totalCount})
              </Text>
            </TouchableOpacity>

            {CATEGORY_META.map((cat) => {
              const count = grouped[cat.key].length;
              const isActive = activeTab === cat.key;
              return (
                <TouchableOpacity
                  key={cat.key}
                  style={[styles.tabPill, isActive && styles.tabPillActive]}
                  onPress={() => setActiveTab(cat.key)}
                >
                  <FontAwesome
                    name={cat.icon}
                    size={11}
                    color={isActive ? '#fff' : '#aaa'}
                  />
                  <Text style={[styles.tabText, isActive && styles.tabTextActive]}>
                    {cat.label} ({count})
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Body Content */}
          <ScrollView
            style={styles.bodyScroll}
            contentContainerStyle={styles.bodyContent}
            showsVerticalScrollIndicator={false}
          >
            {totalCount === 0 ? (
              <View style={styles.emptyState}>
                <FontAwesome
                  name={isPinnedMode ? 'thumb-tack' : 'bookmark-o'}
                  size={40}
                  color="#444"
                />
                <Text style={styles.emptyTitle}>
                  {searchText.trim() ? 'No matching items' : emptyLabel}
                </Text>
                <Text style={styles.emptySub}>
                  Long-press any photo, video, link, voice note, or message in chat to{' '}
                  {isPinnedMode ? 'pin' : 'save'} it here.
                </Text>
              </View>
            ) : activeTab === 'all' ? (
              CATEGORY_META.map((cat) =>
                renderSection(cat.key, cat.label, cat.icon, grouped[cat.key], true),
              )
            ) : (
              (() => {
                const cat = CATEGORY_META.find((c) => c.key === activeTab)!;
                const list = grouped[cat.key];
                if (list.length === 0) {
                  return (
                    <View style={styles.emptyState}>
                      <FontAwesome name={cat.icon} size={34} color="#444" />
                      <Text style={styles.emptyTitle}>
                        No {cat.label.toLowerCase()} {isPinnedMode ? 'pinned' : 'saved'} yet
                      </Text>
                    </View>
                  );
                }
                return renderSection(cat.key, cat.label, cat.icon, list, false);
              })()
            )}
          </ScrollView>
        </View>
      </SafeAreaView>

      {viewerItem && viewerResolvedUrl && (
        <MediaViewerModal
          visible={Boolean(viewerItem)}
          onClose={() => setViewerItem(null)}
          mediaUrl={viewerResolvedUrl}
          mediaType={viewerItem.media_type === 'video' ? 'video' : 'photo'}
          senderName={viewerSenderName}
          timestamp={formatDateTime(viewerItem.created_at)}
          caption={viewerItem.message}
          reaction={viewerItem.reaction}
          isViewOnce={Boolean(viewerItem.is_view_once) && !viewerItem.saved_in_chat}
          savedInChat={Boolean(viewerItem.saved_in_chat)}
          onReply={
            onReplyMessage
              ? () => {
                  const target = viewerItem;
                  setViewerItem(null);
                  onClose();
                  onReplyMessage(target);
                }
              : undefined
          }
        />
      )}
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.78)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#0E0E14',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    height: '86%',
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  headerTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
  totalBadge: {
    backgroundColor: 'rgba(255, 45, 85, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255, 45, 85, 0.5)',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  totalBadgeText: {
    color: '#FF7296',
    fontSize: 11,
    fontWeight: '700',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#171721',
    borderRadius: 14,
    marginHorizontal: 16,
    marginTop: 12,
    paddingHorizontal: 12,
    height: 40,
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  searchInput: {
    flex: 1,
    color: '#fff',
    fontSize: 13,
    paddingVertical: 4,
  },
  tabsScroll: {
    maxHeight: 50,
    marginTop: 10,
  },
  tabsRow: {
    paddingHorizontal: 16,
    gap: 8,
    alignItems: 'center',
    paddingVertical: 4,
  },
  tabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#171721',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 18,
  },
  tabPillActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  tabText: {
    color: '#bbb',
    fontSize: 12,
    fontWeight: '600',
  },
  tabTextActive: {
    color: '#fff',
    fontWeight: '700',
  },
  bodyScroll: {
    flex: 1,
  },
  bodyContent: {
    padding: 16,
    paddingBottom: 32,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 64,
    paddingHorizontal: 24,
    gap: 10,
  },
  emptyTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptySub: {
    color: '#888',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  sectionBlock: {
    marginBottom: 22,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  sectionTitle: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  seeAllText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: '600',
  },
  mediaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  gridCard: {
    width: '31.5%',
    backgroundColor: '#16161F',
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  gridMediaTouch: {
    width: '100%',
    height: 104,
    backgroundColor: '#0B0B10',
  },
  gridImage: {
    width: '100%',
    height: '100%',
  },
  gridVideoBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  gridVideoShade: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.32)',
  },
  gridPlayCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(0,0,0,0.65)',
    borderWidth: 1.2,
    borderColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  gridVideoTag: {
    position: 'absolute',
    top: 5,
    left: 5,
    backgroundColor: 'rgba(0,0,0,0.68)',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 5,
  },
  gridVideoTagText: {
    color: '#fff',
    fontSize: 8,
    fontWeight: '700',
  },
  gridLockedBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
  },
  gridLockedText: {
    color: '#888',
    fontSize: 10,
  },
  gridFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 5,
    gap: 4,
  },
  gridMiniBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.08)',
    paddingVertical: 5,
    borderRadius: 7,
  },
  gridRemoveBtn: {
    flex: 0,
    width: 26,
    backgroundColor: 'rgba(255, 68, 98, 0.14)',
  },
  gridMiniBtnText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
  },
  cardsColumn: {
    gap: 10,
  },
  itemCard: {
    backgroundColor: '#16161F',
    borderRadius: 14,
    padding: 13,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    gap: 10,
  },
  itemHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  itemSenderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  categoryBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 45, 85, 0.16)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  itemSender: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  itemTime: {
    color: '#777',
    fontSize: 11,
  },
  messageText: {
    color: '#fff',
    fontSize: 14,
    lineHeight: 20,
  },
  linkPreviewBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#1E1E2B',
    borderRadius: 11,
    padding: 10,
    borderWidth: 1,
    borderColor: 'rgba(96, 165, 250, 0.25)',
  },
  linkIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(59, 130, 246, 0.16)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  linkDomain: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  linkUrlText: {
    color: '#60A5FA',
    fontSize: 11,
    marginTop: 1,
  },
  linkMsgSnippet: {
    color: '#bbb',
    fontSize: 12,
    marginTop: 4,
  },
  audioBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#1E1E2B',
    borderRadius: 12,
    padding: 10,
  },
  audioPlayBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  audioTitle: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
  audioSub: {
    color: '#999',
    fontSize: 11,
    marginTop: 2,
  },
  docBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#1E1E2B',
    borderRadius: 11,
    padding: 10,
  },
  docName: {
    flex: 1,
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
  itemActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
  },
  removeActionBtn: {
    backgroundColor: 'rgba(255, 68, 98, 0.14)',
    marginLeft: 'auto',
  },
  actionBtnText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '600',
  },
});
