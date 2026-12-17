import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Modal,
  Image,
  Platform,
  StatusBar,
} from 'react-native';
import Svg, { Path, Circle, Ellipse, Defs, LinearGradient, Stop } from 'react-native-svg';
import { FontAwesome } from '@expo/vector-icons';
import Toast from 'react-native-toast-message';
import { COLORS } from '../../theme/colors';
import { useAuthStore } from '../../store/authStore';
import { Memory, memoryService } from '../../services/memoryService';
import { AddMemoryModal, AddMemorySavePayload } from '../../components/AddMemoryModal';
import { MediaViewerModal } from '../../components/chat/MediaViewerModal';

interface MemoryDateGroup {
  dateKey: string;
  label: string;
  subLabel: string;
  items: Memory[];
}

const formatLocalDateKey = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const formatDateGroupLabels = (dateKey: string) => {
  const today = new Date();
  const todayKey = formatLocalDateKey(today);
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  const yesterdayKey = formatLocalDateKey(yesterday);

  const [y, m, d] = dateKey.split('-').map(Number);
  const parsed = new Date(y, (m || 1) - 1, d || 1);
  const fullFormatted = parsed.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const weekday = parsed.toLocaleDateString(undefined, { weekday: 'short' });

  if (dateKey === todayKey) {
    return { label: 'Today', subLabel: fullFormatted };
  }
  if (dateKey === yesterdayKey) {
    return { label: 'Yesterday', subLabel: fullFormatted };
  }
  return { label: fullFormatted, subLabel: weekday };
};

const formatTimeOnly = (iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

const MemoriesTreeArtwork: React.FC<{ onPressAdd: () => void; memoryCount: number }> = ({
  onPressAdd,
  memoryCount,
}) => (
  <View style={styles.treeHeroContainer}>
    {/* Tree Canopy with Add Media from Local Storage at the top */}
    <View style={styles.canopyCard}>
      <View style={styles.canopySvgWrap}>
        <Svg width="100%" height={190} viewBox="0 0 320 190">
          <Defs>
            <LinearGradient id="canopyGlow" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#1F6F54" stopOpacity="0.95" />
              <Stop offset="100%" stopColor="#0E3327" stopOpacity="0.98" />
            </LinearGradient>
            <LinearGradient id="trunkGrad" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#7C5238" stopOpacity="1" />
              <Stop offset="100%" stopColor="#4F3222" stopOpacity="1" />
            </LinearGradient>
          </Defs>

          {/* Outer lush foliage */}
          <Ellipse cx="160" cy="64" rx="112" ry="52" fill="#0D2B22" opacity={0.9} />
          <Circle cx="95" cy="70" r="44" fill="#133D30" />
          <Circle cx="225" cy="70" r="44" fill="#133D30" />
          <Circle cx="160" cy="48" r="54" fill="url(#canopyGlow)" />
          <Circle cx="122" cy="58" r="34" fill="#1E664E" opacity={0.75} />
          <Circle cx="198" cy="58" r="34" fill="#1E664E" opacity={0.75} />

          {/* Branches reaching into crown */}
          <Path
            d="M160 155 Q158 112 118 78 M160 155 Q162 112 202 78 M160 148 L160 72"
            stroke="url(#trunkGrad)"
            strokeWidth="8"
            strokeLinecap="round"
            fill="none"
          />

          {/* Main Trunk & Spreading Tree Roots */}
          <Path
            d="M148 118 Q151 155 130 176 Q116 184 82 186 L122 186 Q146 182 160 176 Q174 182 198 186 L238 186 Q204 184 190 176 Q169 155 172 118 Z"
            fill="url(#trunkGrad)"
          />

          {/* Ground / Soil Glow Arc */}
          <Path
            d="M40 186 Q160 174 280 186"
            stroke="#FF4F8B"
            strokeOpacity="0.45"
            strokeWidth="2.5"
            fill="none"
          />

          {/* Memory Blossoms on Tree Crown */}
          <Circle cx="105" cy="46" r="5" fill="#FF4F8B" />
          <Circle cx="215" cy="48" r="5" fill="#FF7EB3" />
          <Circle cx="136" cy="24" r="4" fill="#FFD166" />
          <Circle cx="186" cy="24" r="4" fill="#FF4F8B" />
          <Circle cx="82" cy="72" r="3.5" fill="#FF9EBB" />
          <Circle cx="238" cy="72" r="3.5" fill="#FFD166" />
        </Svg>
      </View>

      {/* Interactive Add Media from Local Storage at Top of the Trees */}
      <TouchableOpacity
        testID="add-memory-top-btn"
        style={styles.topAddMemoryBtn}
        onPress={onPressAdd}
        activeOpacity={0.86}
      >
        <View style={styles.topAddIconBadge}>
          <FontAwesome name="plus" size={14} color="#FFF" />
        </View>
        <View style={styles.topAddTextGroup}>
          <Text style={styles.topAddTitle}>Add Media from Local Storage</Text>
          <Text style={styles.topAddSub}>
            Photo or video • Optional title • {memoryCount}{' '}
            {memoryCount === 1 ? 'memory' : 'memories'}
          </Text>
        </View>
        <FontAwesome name="folder-open" size={16} color={COLORS.primary} />
      </TouchableOpacity>
    </View>
  </View>
);

export default function TimelineScreen() {
  const { user, partner, partnerNickname, relationshipStartDate, refreshUser } = useAuthStore();
  const coupleId: string | undefined = user?.couple_id ? String(user.couple_id) : undefined;

  const [memories, setMemories] = useState<Memory[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [addModalVisible, setAddModalVisible] = useState(false);
  const [addInitialDate, setAddInitialDate] = useState<string | undefined>(undefined);
  const [isUploading, setIsUploading] = useState(false);

  const [viewerMemory, setViewerMemory] = useState<Memory | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Memory | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const partnerDisplayName = useMemo(() => {
    const nick = partnerNickname?.trim();
    if (nick) return nick;
    if (partner?.name?.trim()) return partner.name.trim();
    if (partner?.username?.trim()) return partner.username.trim();
    return 'Your Partner';
  }, [partnerNickname, partner]);

  const daysTogether = useMemo(() => {
    if (!relationshipStartDate) return null;
    const start = new Date(relationshipStartDate);
    if (Number.isNaN(start.getTime())) return null;
    const diff = Math.floor((Date.now() - start.getTime()) / (1000 * 60 * 60 * 24));
    return diff >= 0 ? diff : null;
  }, [relationshipStartDate]);

  const fetchMemories = useCallback(
    async (silent = false) => {
      if (!coupleId) {
        setLoading(false);
        setRefreshing(false);
        return;
      }
      if (!silent) setLoading(true);
      try {
        const list = await memoryService.getMemories(coupleId);
        setMemories(list);
      } catch (err) {
        console.error('Failed to fetch memories:', err);
        Toast.show({ type: 'error', text1: 'Failed to load Memories Tree' });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [coupleId]
  );

  useEffect(() => {
    fetchMemories();
    if (!partner && user?.couple_id) {
      refreshUser().catch(() => {});
    }
  }, [fetchMemories, partner, user?.couple_id, refreshUser]);

  const dateGroups = useMemo<MemoryDateGroup[]>(() => {
    const map = new Map<string, Memory[]>();
    const sorted = [...memories].sort((a, b) => {
      const da = new Date(a.memory_date || a.created_at).getTime();
      const db = new Date(b.memory_date || b.created_at).getTime();
      if (db !== da) return db - da;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

    for (const mem of sorted) {
      const rawDate = new Date(mem.memory_date || mem.created_at);
      const key = Number.isNaN(rawDate.getTime())
        ? formatLocalDateKey(new Date())
        : formatLocalDateKey(rawDate);
      const existing = map.get(key) || [];
      existing.push(mem);
      map.set(key, existing);
    }

    return Array.from(map.entries()).map(([dateKey, items]) => {
      const { label, subLabel } = formatDateGroupLabels(dateKey);
      return { dateKey, label, subLabel, items };
    });
  }, [memories]);

  const openAddModal = (dateKey?: string) => {
    setAddInitialDate(dateKey);
    setAddModalVisible(true);
  };

  const handleSaveMemory = async (payload: AddMemorySavePayload) => {
    if (!coupleId) {
      Toast.show({ type: 'error', text1: 'Link with your partner first' });
      return;
    }

    setIsUploading(true);
    try {
      const created = await memoryService.uploadMemoryMedia(
        coupleId,
        payload.uri,
        payload.mediaType,
        {
          title: payload.title,
          caption: payload.caption,
          memoryDate: payload.memoryDate,
          filename: payload.fileName,
          mimeType: payload.mimeType,
        }
      );
      setMemories((prev) => [created, ...prev]);
      setAddModalVisible(false);
      Toast.show({
        type: 'success',
        text1: 'Memory planted on your tree 🌱',
      });
    } catch (err: any) {
      console.error('Upload memory failed:', err);
      Toast.show({
        type: 'error',
        text1: err?.response?.data?.message || 'Failed to upload memory',
      });
      throw err;
    } finally {
      setIsUploading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    try {
      await memoryService.deleteMemory(deleteTarget.id);
      setMemories((prev) => prev.filter((m) => m.id !== deleteTarget.id));
      setDeleteTarget(null);
      Toast.show({ type: 'success', text1: 'Memory removed from tree' });
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text1: err?.response?.data?.message || 'Could not delete memory',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const resolveAuthorName = (createdBy?: string | null) => {
    if (!createdBy) return partnerDisplayName;
    if (user?._id && String(createdBy) === String(user._id)) return 'You';
    if (user?.id && String(createdBy) === String(user.id)) return 'You';
    return partnerDisplayName;
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor="#000000" />

      {/* Header */}
      <View style={styles.topHeader}>
        <View>
          <Text style={styles.screenTitle}>Memories Tree</Text>
          <Text style={styles.screenSubtitle}>Our shared roots & moments</Text>
        </View>
        <TouchableOpacity
          testID="refresh-tree-btn"
          style={styles.headerActionBtn}
          onPress={() => fetchMemories(false)}
          accessibilityLabel="Refresh Memories Tree"
        >
          <FontAwesome name="refresh" size={16} color="#E2E8F0" />
        </TouchableOpacity>
      </View>

      <ScrollView
        testID="memories-tree-scroll"
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchMemories(true);
            }}
            tintColor={COLORS.primary}
          />
        }
      >
        {/* Top of the Tree + Local Storage Media Upload */}
        <MemoriesTreeArtwork
          onPressAdd={() => openAddModal()}
          memoryCount={memories.length}
        />

        {/* Partner Name Directly Below the Tree Root */}
        <View testID="tree-root-partner" style={styles.rootPartnerCard}>
          <Text style={styles.rootLabel}>ROOTED WITH</Text>
          <View style={styles.rootPartnerRow}>
            <FontAwesome name="heart" size={16} color={COLORS.primary} />
            <Text style={styles.rootPartnerName}>{partnerDisplayName}</Text>
            <FontAwesome name="heart" size={16} color={COLORS.primary} />
          </View>
          <Text style={styles.rootMetaText}>
            {daysTogether !== null ? `${daysTogether} days together • ` : ''}
            Scroll down to explore memories by date
          </Text>
        </View>

        {/* Tree Trunk Continuing Down Into Date Branches */}
        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.loadingText}>Growing your Memories Tree...</Text>
          </View>
        ) : dateGroups.length === 0 ? (
          <View style={styles.emptyBranchWrap}>
            <View style={styles.trunkSegmentShort} />
            <View style={styles.emptyCard}>
              <FontAwesome name="leaf" size={28} color="#34D399" />
              <Text style={styles.emptyTitle}>No memories on the tree yet</Text>
              <Text style={styles.emptySub}>
                Add a photo or video from local storage at the top of the tree to sprout your
                first branch.
              </Text>
              <TouchableOpacity
                style={styles.emptyCta}
                onPress={() => openAddModal()}
              >
                <FontAwesome name="plus" size={13} color="#FFF" style={{ marginRight: 6 }} />
                <Text style={styles.emptyCtaText}>Plant First Memory</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={styles.treeTrunkTimeline}>
            {/* Continuous vertical trunk line behind date nodes */}
            <View style={styles.verticalTrunkLine} />

            {dateGroups.map((group) => (
              <View
                key={group.dateKey}
                testID={`date-branch-${group.dateKey}`}
                style={styles.dateGroupSection}
              >
                {/* Date Node on Tree Trunk */}
                <View style={styles.dateBranchHeader}>
                  <View style={styles.branchNodeOuter}>
                    <View style={styles.branchNodeInner} />
                  </View>
                  <View style={styles.branchHorizontalArm} />
                  <View style={styles.datePill}>
                    <View>
                      <Text style={styles.dateLabel}>{group.label}</Text>
                      <Text style={styles.dateSubLabel}>{group.subLabel}</Text>
                    </View>
                    <View style={styles.dateRightRow}>
                      <View style={styles.dateCountBadge}>
                        <Text style={styles.dateCountText}>{group.items.length}</Text>
                      </View>
                      <TouchableOpacity
                        style={styles.dateQuickAddBtn}
                        onPress={() => openAddModal(group.dateKey)}
                        accessibilityLabel={`Add memory for ${group.label}`}
                      >
                        <FontAwesome name="plus" size={11} color={COLORS.primary} />
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>

                {/* Memories belonging to this date */}
                <View style={styles.branchMemoriesList}>
                  {group.items.map((memory) => {
                    const isVideo = memory.media_type === 'video';
                    const displayTitle = memory.title?.trim();
                    const displayCaption = memory.caption?.trim();
                    const showSeparateCaption =
                      Boolean(displayCaption) && displayCaption !== displayTitle;

                    return (
                      <TouchableOpacity
                        key={memory.id}
                        testID={`memory-card-${memory.id}`}
                        style={styles.memoryCard}
                        activeOpacity={0.9}
                        onPress={() => setViewerMemory(memory)}
                      >
                        <View style={styles.mediaBox}>
                          {Platform.OS === 'web' ? (
                            isVideo ? (
                              React.createElement('video', {
                                src: memory.image_url,
                                muted: true,
                                playsInline: true,
                                preload: 'metadata',
                                style: {
                                  width: '100%',
                                  height: '100%',
                                  objectFit: 'cover',
                                  display: 'block',
                                },
                              })
                            ) : (
                              React.createElement('img', {
                                src: memory.image_url,
                                alt: displayTitle || 'Memory',
                                style: {
                                  width: '100%',
                                  height: '100%',
                                  objectFit: 'cover',
                                  display: 'block',
                                },
                              })
                            )
                          ) : isVideo ? (
                            <View style={styles.nativeVideoThumb}>
                              <FontAwesome name="film" size={34} color="#94A3B8" />
                            </View>
                          ) : (
                            <Image
                              source={{ uri: memory.image_url }}
                              style={styles.cardImage}
                              resizeMode="cover"
                            />
                          )}

                          {isVideo && (
                            <View style={styles.videoPlayOverlay}>
                              <View style={styles.videoPlayCircle}>
                                <FontAwesome name="play" size={18} color="#FFF" />
                              </View>
                            </View>
                          )}
                        </View>

                        <View style={styles.cardBody}>
                          {displayTitle ? (
                            <Text style={styles.memoryTitle} numberOfLines={2}>
                              {displayTitle}
                            </Text>
                          ) : null}

                          {showSeparateCaption ? (
                            <Text style={styles.memoryCaption} numberOfLines={3}>
                              {displayCaption}
                            </Text>
                          ) : null}

                          <View style={styles.cardFooterRow}>
                            <View style={styles.metaLeft}>
                              <FontAwesome
                                name={isVideo ? 'video-camera' : 'camera'}
                                size={11}
                                color={COLORS.primary}
                              />
                              <Text style={styles.metaText}>
                                {resolveAuthorName(memory.created_by)} •{' '}
                                {formatTimeOnly(memory.memory_date || memory.created_at)}
                              </Text>
                            </View>
                            <TouchableOpacity
                              testID={`delete-memory-${memory.id}`}
                              style={styles.deleteIconBtn}
                              onPress={() => setDeleteTarget(memory)}
                              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            >
                              <FontAwesome name="trash-o" size={15} color="#94A3B8" />
                            </TouchableOpacity>
                          </View>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ))}

            <View style={styles.treeFooterNote}>
              <View style={styles.rootTipDot} />
              <Text style={styles.treeFooterText}>Every day adds a new leaf 🌿</Text>
            </View>
          </View>
        )}

        <View style={{ height: 120 }} />
      </ScrollView>

      {/* Add Memory Modal */}
      <AddMemoryModal
        visible={addModalVisible}
        onClose={() => setAddModalVisible(false)}
        onSave={handleSaveMemory}
        isUploading={isUploading}
        initialDate={addInitialDate}
        partnerName={partnerDisplayName}
      />

      {/* Fullscreen Media Viewer */}
      <MediaViewerModal
        visible={Boolean(viewerMemory)}
        onClose={() => setViewerMemory(null)}
        mediaUrl={viewerMemory?.image_url}
        mediaType={viewerMemory?.media_type === 'video' ? 'video' : 'photo'}
        senderName={
          viewerMemory ? resolveAuthorName(viewerMemory.created_by) : partnerDisplayName
        }
        timestamp={
          viewerMemory
            ? formatTimeOnly(viewerMemory.memory_date || viewerMemory.created_at)
            : undefined
        }
        caption={viewerMemory?.title || viewerMemory?.caption || undefined}
      />

      {/* Cross-platform Delete Confirmation Modal */}
      <Modal
        visible={Boolean(deleteTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => !isDeleting && setDeleteTarget(null)}
      >
        <View style={styles.confirmOverlay}>
          <View style={styles.confirmCard}>
            <Text style={styles.confirmTitle}>Remove Memory?</Text>
            <Text style={styles.confirmDesc}>
              {deleteTarget?.title
                ? `"${deleteTarget.title}" will be permanently removed from your Memories Tree.`
                : 'This memory will be permanently removed from your Memories Tree.'}
            </Text>
            <View style={styles.confirmActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setDeleteTarget(null)}
                disabled={isDeleting}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                testID="confirm-delete-memory-btn"
                style={styles.confirmDeleteBtn}
                onPress={handleConfirmDelete}
                disabled={isDeleting}
              >
                {isDeleting ? (
                  <ActivityIndicator size="small" color="#FFF" />
                ) : (
                  <Text style={styles.confirmDeleteText}>Remove</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000000',
  },
  topHeader: {
    paddingTop: Platform.OS === 'ios' ? 54 : 18,
    paddingHorizontal: 20,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
    backgroundColor: '#05070B',
  },
  screenTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#F8FAFC',
    letterSpacing: 0.3,
  },
  screenSubtitle: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
  },
  headerActionBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  treeHeroContainer: {
    alignItems: 'center',
    width: '100%',
  },
  canopyCard: {
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 24,
    paddingTop: 8,
    paddingBottom: 14,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: 'rgba(52, 211, 153, 0.2)',
    alignItems: 'center',
  },
  canopySvgWrap: {
    width: '100%',
    maxWidth: 340,
    height: 190,
  },
  topAddMemoryBtn: {
    marginTop: 4,
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 79, 139, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 79, 139, 0.45)',
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  topAddIconBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  topAddTextGroup: {
    flex: 1,
  },
  topAddTitle: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '700',
  },
  topAddSub: {
    color: '#CBD5E1',
    fontSize: 11,
    marginTop: 2,
  },
  rootPartnerCard: {
    marginTop: 10,
    alignSelf: 'center',
    width: '100%',
    backgroundColor: 'rgba(255, 79, 139, 0.08)',
    borderRadius: 20,
    paddingVertical: 14,
    paddingHorizontal: 18,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 79, 139, 0.28)',
  },
  rootLabel: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  rootPartnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rootPartnerName: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  rootMetaText: {
    color: '#CBD5E1',
    fontSize: 12,
    marginTop: 4,
    textAlign: 'center',
  },
  loadingWrap: {
    paddingVertical: 48,
    alignItems: 'center',
  },
  loadingText: {
    color: '#94A3B8',
    marginTop: 12,
    fontSize: 13,
  },
  emptyBranchWrap: {
    alignItems: 'center',
  },
  trunkSegmentShort: {
    width: 4,
    height: 28,
    backgroundColor: '#6D4731',
    borderRadius: 2,
  },
  emptyCard: {
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  emptyTitle: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '700',
    marginTop: 12,
  },
  emptySub: {
    color: '#94A3B8',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
  emptyCta: {
    marginTop: 16,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
  },
  emptyCtaText: {
    color: '#FFF',
    fontWeight: '700',
    fontSize: 13,
  },
  treeTrunkTimeline: {
    position: 'relative',
    marginTop: 14,
    paddingLeft: 8,
  },
  verticalTrunkLine: {
    position: 'absolute',
    left: 17,
    top: 0,
    bottom: 24,
    width: 4,
    borderRadius: 2,
    backgroundColor: '#6D4731',
  },
  dateGroupSection: {
    marginBottom: 22,
  },
  dateBranchHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  branchNodeOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(255, 79, 139, 0.25)',
    borderWidth: 2,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  branchNodeInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#34D399',
  },
  branchHorizontalArm: {
    width: 14,
    height: 3,
    backgroundColor: '#6D4731',
  },
  datePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  dateLabel: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '700',
  },
  dateSubLabel: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 1,
  },
  dateRightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dateCountBadge: {
    backgroundColor: 'rgba(52, 211, 153, 0.16)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  dateCountText: {
    color: '#34D399',
    fontSize: 11,
    fontWeight: '700',
  },
  dateQuickAddBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(255, 79, 139, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  branchMemoriesList: {
    paddingLeft: 36,
    gap: 14,
  },
  memoryCard: {
    backgroundColor: '#0F131A',
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  mediaBox: {
    width: '100%',
    height: 210,
    backgroundColor: '#07090D',
    position: 'relative',
  },
  cardImage: {
    width: '100%',
    height: '100%',
  },
  nativeVideoThumb: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0A0E16',
  },
  videoPlayOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  videoPlayCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 79, 139, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 3,
  },
  cardBody: {
    padding: 13,
  },
  memoryTitle: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 4,
  },
  memoryCaption: {
    color: '#CBD5E1',
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 8,
  },
  cardFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  metaLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '500',
  },
  deleteIconBtn: {
    padding: 4,
  },
  treeFooterNote: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 4,
    marginTop: 4,
    gap: 12,
  },
  rootTipDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#34D399',
    borderWidth: 2,
    borderColor: '#064E3B',
  },
  treeFooterText: {
    color: '#64748B',
    fontSize: 12,
    fontStyle: 'italic',
  },
  confirmOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  confirmCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#11141B',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  confirmTitle: {
    color: '#F8FAFC',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
  },
  confirmDesc: {
    color: '#94A3B8',
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 18,
  },
  confirmActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  cancelBtnText: {
    color: '#E2E8F0',
    fontWeight: '600',
    fontSize: 13,
  },
  confirmDeleteBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#EF4444',
    minWidth: 84,
    alignItems: 'center',
  },
  confirmDeleteText: {
    color: '#FFF',
    fontWeight: '700',
    fontSize: 13,
  },
});
