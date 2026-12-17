import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  Image,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { FontAwesome } from '@expo/vector-icons';
import Toast from 'react-native-toast-message';
import { COLORS } from '../theme/colors';

export interface AddMemorySavePayload {
  uri: string;
  mediaType: 'photo' | 'video';
  title?: string;
  caption?: string;
  memoryDate?: string;
  fileName?: string | null;
  mimeType?: string | null;
}

interface AddMemoryModalProps {
  visible: boolean;
  onClose: () => void;
  onSave: (payload: AddMemorySavePayload) => Promise<void>;
  isUploading?: boolean;
  initialDate?: string;
  partnerName?: string;
}

const formatLocalDateKey = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const getTodayKey = () => formatLocalDateKey(new Date());

const getYesterdayKey = () => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return formatLocalDateKey(d);
};

export const AddMemoryModal: React.FC<AddMemoryModalProps> = ({
  visible,
  onClose,
  onSave,
  isUploading = false,
  initialDate,
  partnerName,
}) => {
  const [selectedUri, setSelectedUri] = useState<string | null>(null);
  const [mediaType, setMediaType] = useState<'photo' | 'video'>('photo');
  const [fileName, setFileName] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [memoryDate, setMemoryDate] = useState(initialDate || getTodayKey());

  useEffect(() => {
    if (visible) {
      setMemoryDate(initialDate || getTodayKey());
    }
  }, [visible, initialDate]);

  const resetAndClose = () => {
    if (isUploading) return;
    setSelectedUri(null);
    setMediaType('photo');
    setFileName(null);
    setMimeType(null);
    setTitle('');
    setCaption('');
    setMemoryDate(getTodayKey());
    onClose();
  };

  const handlePickFromStorage = async () => {
    if (isUploading) return;
    try {
      if (Platform.OS !== 'web') {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          Toast.show({
            type: 'error',
            text1: 'Permission Required',
            text2: 'Allow access to local storage to add a memory.',
          });
          return;
        }
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images', 'videos'],
        allowsEditing: false,
        quality: 0.85,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        const resolvedType: 'photo' | 'video' =
          asset.type === 'video' || asset.mimeType?.startsWith('video/') ? 'video' : 'photo';
        setSelectedUri(asset.uri);
        setMediaType(resolvedType);
        setFileName(asset.fileName || null);
        setMimeType(asset.mimeType || null);
      }
    } catch (error) {
      console.error('Failed to pick media from local storage:', error);
      Toast.show({
        type: 'error',
        text1: 'Unable to open storage picker',
      });
    }
  };

  const handleSave = async () => {
    if (!selectedUri || isUploading) return;

    const cleanDate = memoryDate.trim();
    if (cleanDate && !/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
      Toast.show({
        type: 'error',
        text1: 'Invalid Date Format',
        text2: 'Use YYYY-MM-DD format (e.g. 2026-12-17)',
      });
      return;
    }

    const resolvedDate =
      !cleanDate || cleanDate === todayKey ? new Date().toISOString() : cleanDate;

    try {
      await onSave({
        uri: selectedUri,
        mediaType,
        title: title.trim() || undefined,
        caption: caption.trim() || undefined,
        memoryDate: resolvedDate,
        fileName,
        mimeType,
      });
      setSelectedUri(null);
      setMediaType('photo');
      setFileName(null);
      setMimeType(null);
      setTitle('');
      setCaption('');
      setMemoryDate(getTodayKey());
    } catch (error) {
      console.error('Error saving memory:', error);
    }
  };

  const todayKey = getTodayKey();
  const yesterdayKey = getYesterdayKey();

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={resetAndClose}>
      <View style={styles.overlay}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.keyboardView}
        >
          <View style={styles.container}>
            <View style={styles.header}>
              <View>
                <Text style={styles.headerTitle}>Plant a Memory 🌱</Text>
                {partnerName ? (
                  <Text style={styles.headerSubtitle}>With {partnerName}</Text>
                ) : null}
              </View>
              <TouchableOpacity
                onPress={resetAndClose}
                style={styles.closeBtn}
                disabled={isUploading}
              >
                <FontAwesome name="close" size={20} color="#94A3B8" />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {/* Local Storage Media Picker */}
              <TouchableOpacity
                testID="pick-memory-media-btn"
                style={[styles.mediaPicker, selectedUri ? styles.mediaPickerSelected : null]}
                onPress={handlePickFromStorage}
                disabled={isUploading}
                activeOpacity={0.85}
              >
                {selectedUri ? (
                  <View style={styles.previewWrapper}>
                    {Platform.OS === 'web' ? (
                      mediaType === 'video' ? (
                        React.createElement('video', {
                          src: selectedUri,
                          controls: true,
                          style: {
                            width: '100%',
                            height: '100%',
                            objectFit: 'cover',
                            display: 'block',
                          },
                        })
                      ) : (
                        React.createElement('img', {
                          src: selectedUri,
                          alt: 'Memory preview',
                          style: {
                            width: '100%',
                            height: '100%',
                            objectFit: 'cover',
                            display: 'block',
                          },
                        })
                      )
                    ) : mediaType === 'video' ? (
                      <View style={styles.nativeVideoPlaceholder}>
                        <FontAwesome name="play-circle" size={44} color={COLORS.primary} />
                        <Text style={styles.videoSelectedText}>Video selected</Text>
                      </View>
                    ) : (
                      <Image
                        source={{ uri: selectedUri }}
                        style={styles.previewImage}
                        resizeMode="cover"
                      />
                    )}
                    <View style={styles.changeBadge}>
                      <FontAwesome name="refresh" size={12} color="#FFF" />
                      <Text style={styles.changeText}>Change Media</Text>
                    </View>
                  </View>
                ) : (
                  <View style={styles.placeholder}>
                    <View style={styles.iconCircle}>
                      <FontAwesome name="folder-open" size={26} color={COLORS.primary} />
                    </View>
                    <Text style={styles.placeholderTitle}>
                      Add Media from Local Storage
                    </Text>
                    <Text style={styles.placeholderSub}>
                      Tap to choose a photo or video from device storage
                    </Text>
                  </View>
                )}
              </TouchableOpacity>

              {/* Optional Title */}
              <Text style={styles.inputLabel}>Title (Optional)</Text>
              <TextInput
                testID="memory-title-input"
                style={styles.titleInput}
                placeholder="Give this memory a title (optional)..."
                placeholderTextColor="#64748B"
                value={title}
                onChangeText={setTitle}
                maxLength={80}
                editable={!isUploading}
              />

              {/* Date Selection */}
              <Text style={styles.inputLabel}>Memory Date</Text>
              <View style={styles.dateRow}>
                <TouchableOpacity
                  style={[
                    styles.dateChip,
                    memoryDate === todayKey && styles.dateChipActive,
                  ]}
                  onPress={() => setMemoryDate(todayKey)}
                  disabled={isUploading}
                >
                  <Text
                    style={[
                      styles.dateChipText,
                      memoryDate === todayKey && styles.dateChipTextActive,
                    ]}
                  >
                    Today
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.dateChip,
                    memoryDate === yesterdayKey && styles.dateChipActive,
                  ]}
                  onPress={() => setMemoryDate(yesterdayKey)}
                  disabled={isUploading}
                >
                  <Text
                    style={[
                      styles.dateChipText,
                      memoryDate === yesterdayKey && styles.dateChipTextActive,
                    ]}
                  >
                    Yesterday
                  </Text>
                </TouchableOpacity>
                <TextInput
                  testID="memory-date-input"
                  style={styles.dateInput}
                  value={memoryDate}
                  onChangeText={setMemoryDate}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor="#64748B"
                  maxLength={10}
                  editable={!isUploading}
                />
              </View>

              {/* Optional Note */}
              <Text style={styles.inputLabel}>Note / Story (Optional)</Text>
              <TextInput
                testID="memory-caption-input"
                style={styles.noteInput}
                placeholder="Write a note about this moment (optional)..."
                placeholderTextColor="#64748B"
                value={caption}
                onChangeText={setCaption}
                multiline
                maxLength={300}
                editable={!isUploading}
              />
            </ScrollView>

            {/* Save Button */}
            <TouchableOpacity
              testID="save-memory-btn"
              style={[
                styles.saveBtn,
                (!selectedUri || isUploading) && styles.saveBtnDisabled,
              ]}
              onPress={handleSave}
              disabled={!selectedUri || isUploading}
            >
              {isUploading ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <>
                  <FontAwesome name="tree" size={16} color="#FFF" style={{ marginRight: 8 }} />
                  <Text style={styles.saveBtnText}>Add to Memories Tree</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.78)',
    justifyContent: 'flex-end',
  },
  keyboardView: {
    width: '100%',
    maxHeight: '92%',
  },
  container: {
    backgroundColor: '#11141B',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: Platform.OS === 'ios' ? 36 : 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  headerSubtitle: {
    fontSize: 12,
    color: COLORS.primary,
    marginTop: 2,
    fontWeight: '600',
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mediaPicker: {
    height: 195,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.04)',
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 79, 139, 0.35)',
    borderStyle: 'dashed',
  },
  mediaPickerSelected: {
    borderStyle: 'solid',
    borderColor: 'rgba(255, 79, 139, 0.6)',
  },
  placeholder: {
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  iconCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: 'rgba(255, 79, 139, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  placeholderTitle: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  placeholderSub: {
    color: '#94A3B8',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 4,
  },
  previewWrapper: {
    width: '100%',
    height: '100%',
    position: 'relative',
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  nativeVideoPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0A0D12',
  },
  videoSelectedText: {
    color: '#E2E8F0',
    marginTop: 8,
    fontSize: 13,
    fontWeight: '600',
  },
  changeBadge: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.72)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
  },
  changeText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 6,
  },
  inputLabel: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
  },
  titleInput: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    color: '#F8FAFC',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    marginBottom: 14,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
    gap: 8,
  },
  dateChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  dateChipActive: {
    backgroundColor: 'rgba(255, 79, 139, 0.2)',
    borderColor: COLORS.primary,
  },
  dateChipText: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '600',
  },
  dateChipTextActive: {
    color: COLORS.primary,
  },
  dateInput: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    color: '#F8FAFC',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  noteInput: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: '#F8FAFC',
    minHeight: 68,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    marginBottom: 18,
  },
  saveBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 24,
    height: 50,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 6,
  },
  saveBtnDisabled: {
    backgroundColor: 'rgba(255, 79, 139, 0.35)',
  },
  saveBtnText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
