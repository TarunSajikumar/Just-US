import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Modal,
  TextInput,
  ScrollView,
  Platform,
  SafeAreaView,
  KeyboardAvoidingView,
  ActivityIndicator,
} from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import { VideoView, useVideoPlayer } from 'expo-video';
import { COLORS } from '../../theme/colors';
import { PhotoEditorModal } from './PhotoEditorModal';

const NativeVideoPreview: React.FC<{ uri: string; style: any }> = ({ uri, style }) => {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
  });

  return (
    <VideoView
      player={player}
      style={style}
      contentFit="contain"
      nativeControls
    />
  );
};

export interface ComposerMediaAsset {
  id: string;
  uri: string;
  mediaType: 'photo' | 'video';
  mimeType?: string | null;
  fileName?: string | null;
  fromCamera?: boolean;
}

interface MediaComposerModalProps {
  visible: boolean;
  assets: ComposerMediaAsset[];
  initialViewOnce?: boolean;
  isSending?: boolean;
  onCancel: () => void;
  onRemoveAsset: (id: string) => void;
  onUpdateAsset?: (id: string, updated: Partial<ComposerMediaAsset>) => void;
  onSend: (caption: string, isViewOnce: boolean) => void;
}

export const MediaComposerModal: React.FC<MediaComposerModalProps> = ({
  visible,
  assets,
  initialViewOnce = false,
  isSending = false,
  onCancel,
  onRemoveAsset,
  onUpdateAsset,
  onSend,
}) => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [caption, setCaption] = useState('');
  const [isViewOnce, setIsViewOnce] = useState(initialViewOnce);
  const [isEditingPhoto, setIsEditingPhoto] = useState(false);
  const [showEditPrompt, setShowEditPrompt] = useState(false);

  useEffect(() => {
    if (visible) {
      setSelectedIndex(0);
      setCaption('');
      setIsViewOnce(initialViewOnce);
      setIsEditingPhoto(false);
      const first = assets[0];
      setShowEditPrompt(Boolean(first?.fromCamera && first?.mediaType === 'photo'));
    }
  }, [visible, initialViewOnce]);

  useEffect(() => {
    if (selectedIndex >= assets.length && assets.length > 0) {
      setSelectedIndex(assets.length - 1);
    }
  }, [assets.length, selectedIndex]);

  if (!visible || assets.length === 0) return null;

  const activeAsset = assets[selectedIndex] || assets[0];
  const canEditActive = activeAsset.mediaType === 'photo' && !isSending;

  return (
    <>
      <Modal
        visible={visible && !isEditingPhoto}
        transparent
        animationType="slide"
        onRequestClose={onCancel}
        statusBarTranslucent
      >
        <SafeAreaView style={styles.container}>
          {/* Top Bar */}
          <View style={styles.topBar}>
            <TouchableOpacity onPress={onCancel} style={styles.iconBtn} disabled={isSending}>
              <FontAwesome name="times" size={20} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>
              {assets.length > 1
                ? `Preview (${selectedIndex + 1}/${assets.length})`
                : activeAsset.mediaType === 'video'
                  ? 'Send Video'
                  : 'Send Photo'}
            </Text>
            {canEditActive ? (
              <TouchableOpacity
                onPress={() => {
                  setShowEditPrompt(false);
                  setIsEditingPhoto(true);
                }}
                style={styles.editHeaderBtn}
                activeOpacity={0.75}
              >
                <FontAwesome name="magic" size={14} color="#fff" />
                <Text style={styles.editHeaderText}>Edit</Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.iconBtnSpacer} />
            )}
          </View>

          {/* Centered Preview Stage */}
          <View style={styles.previewStage}>
            {activeAsset.mediaType === 'photo' ? (
              Platform.OS === 'web' ? (
                React.createElement('img', {
                  key: activeAsset.uri,
                  src: activeAsset.uri,
                  alt: 'Photo preview',
                  draggable: false,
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
                  source={{ uri: activeAsset.uri }}
                  style={styles.previewMedia}
                  resizeMode="contain"
                />
              )
            ) : Platform.OS === 'web' ? (
              React.createElement('video', {
                key: activeAsset.id,
                src: activeAsset.uri,
                controls: true,
                playsInline: true,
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
            ) : (
              <NativeVideoPreview
                key={activeAsset.id}
                uri={activeAsset.uri}
                style={styles.previewMedia}
              />
            )}

            {/* Post-capture "Ask for editing" prompt (WhatsApp / Snapchat / Instagram style) */}
            {showEditPrompt && canEditActive && (
              <View style={styles.editPromptBanner}>
                <View style={styles.editPromptInfo}>
                  <FontAwesome name="magic" size={15} color={COLORS.primary} />
                  <Text style={styles.editPromptText}>
                    Edit photo before sending? (Crop, Filters, Draw, Text, Stickers)
                  </Text>
                </View>
                <View style={styles.editPromptActions}>
                  <TouchableOpacity
                    style={styles.editPromptPrimaryBtn}
                    onPress={() => {
                      setShowEditPrompt(false);
                      setIsEditingPhoto(true);
                    }}
                    activeOpacity={0.8}
                  >
                    <FontAwesome name="pencil" size={12} color="#fff" />
                    <Text style={styles.editPromptPrimaryText}>Edit Photo</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.editPromptSkipBtn}
                    onPress={() => setShowEditPrompt(false)}
                    activeOpacity={0.75}
                  >
                    <Text style={styles.editPromptSkipText}>Send As Is</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>

        {/* Bottom Thumbnails + Caption + Send Bar */}
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.bottomPanel}>
            {assets.length > 1 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.thumbRow}
              >
                {assets.map((item, idx) => {
                  const isActive = idx === selectedIndex;
                  return (
                    <View key={item.id} style={styles.thumbWrap}>
                      <TouchableOpacity
                        style={[styles.thumbBox, isActive && styles.thumbBoxActive]}
                        onPress={() => setSelectedIndex(idx)}
                      >
                        {item.mediaType === 'photo' ? (
                          <Image source={{ uri: item.uri }} style={styles.thumbImg} />
                        ) : (
                          <View style={styles.videoThumbPlaceholder}>
                            <FontAwesome name="play-circle" size={20} color="#fff" />
                          </View>
                        )}
                      </TouchableOpacity>
                      {assets.length > 1 && !isSending && (
                        <TouchableOpacity
                          style={styles.removeThumbBtn}
                          onPress={() => onRemoveAsset(item.id)}
                        >
                          <FontAwesome name="times" size={10} color="#fff" />
                        </TouchableOpacity>
                      )}
                    </View>
                  );
                })}
              </ScrollView>
            )}

            <View style={styles.composerRow}>
              <View style={styles.captionCapsule}>
                <TextInput
                  style={styles.captionInput}
                  placeholder="Add a caption..."
                  placeholderTextColor="#888"
                  value={caption}
                  onChangeText={setCaption}
                  maxLength={500}
                  editable={!isSending}
                />
                <TouchableOpacity
                  style={[styles.viewOnceToggle, isViewOnce && styles.viewOnceToggleActive]}
                  onPress={() => setIsViewOnce((v) => !v)}
                  disabled={isSending}
                  activeOpacity={0.75}
                >
                  <Text
                    style={[
                      styles.viewOnceText,
                      isViewOnce && styles.viewOnceTextActive,
                    ]}
                  >
                    1x
                  </Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={[styles.sendBtn, isSending && styles.sendBtnDisabled]}
                onPress={() => onSend(caption, isViewOnce)}
                disabled={isSending}
                activeOpacity={0.8}
              >
                {isSending ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <View style={styles.sendContent}>
                    <FontAwesome name="paper-plane" size={16} color="#fff" />
                    {assets.length > 1 && (
                      <Text style={styles.sendCount}>{assets.length}</Text>
                    )}
                  </View>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>

    <PhotoEditorModal
      visible={visible && isEditingPhoto && activeAsset.mediaType === 'photo'}
      uri={activeAsset.uri}
      mimeType={activeAsset.mimeType}
      fileName={activeAsset.fileName}
      onCancel={() => setIsEditingPhoto(false)}
      onSave={(edited) => {
        onUpdateAsset?.(activeAsset.id, {
          uri: edited.uri,
          mimeType: edited.mimeType,
          fileName: edited.fileName,
        });
        setIsEditingPhoto(false);
        setShowEditPrompt(false);
      }}
    />
  </>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    paddingTop: Platform.OS === 'android' ? 34 : 12,
    backgroundColor: 'rgba(12, 12, 16, 0.9)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconBtnSpacer: {
    width: 38,
  },
  editHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 79, 139, 0.24)',
    borderWidth: 1,
    borderColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 18,
  },
  editHeaderText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  headerTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  previewStage: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#050507',
    overflow: 'hidden',
    position: 'relative',
  },
  previewMedia: {
    width: '100%',
    height: '100%',
  },
  editPromptBanner: {
    position: 'absolute',
    bottom: 14,
    left: 14,
    right: 14,
    backgroundColor: 'rgba(18, 18, 26, 0.92)',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 79, 139, 0.35)',
    gap: 10,
  },
  editPromptInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  editPromptText: {
    flex: 1,
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
  editPromptActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  editPromptPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
  },
  editPromptPrimaryText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  editPromptSkipBtn: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
  },
  editPromptSkipText: {
    color: '#ddd',
    fontSize: 12,
    fontWeight: '600',
  },
  bottomPanel: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 20 : 14,
    backgroundColor: 'rgba(14, 14, 20, 0.96)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
    gap: 10,
  },
  thumbRow: {
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 2,
  },
  thumbWrap: {
    position: 'relative',
  },
  thumbBox: {
    width: 54,
    height: 54,
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.16)',
    backgroundColor: '#14141C',
  },
  thumbBoxActive: {
    borderColor: COLORS.primary,
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  videoThumbPlaceholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#181822',
  },
  removeThumbBtn: {
    position: 'absolute',
    top: -5,
    right: -5,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#FF2D55',
    justifyContent: 'center',
    alignItems: 'center',
  },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  captionCapsule: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#14141C',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 14,
    minHeight: 46,
  },
  captionInput: {
    flex: 1,
    color: '#fff',
    fontSize: 15,
    paddingVertical: 8,
  },
  viewOnceToggle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.4,
    borderColor: '#777',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  viewOnceToggleActive: {
    backgroundColor: '#FF2D55',
    borderColor: '#FF2D55',
  },
  viewOnceText: {
    color: '#aaa',
    fontSize: 11,
    fontWeight: '800',
  },
  viewOnceTextActive: {
    color: '#fff',
  },
  sendBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FF2D55',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendBtnDisabled: {
    backgroundColor: '#444',
  },
  sendContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  sendCount: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '800',
  },
});
