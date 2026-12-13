import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  FlatList,
  Image,
  SafeAreaView,
} from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';

export interface AvatarOption {
  id: string;
  name: string;
  uri: string;
}

export const PRESET_AVATARS: AvatarOption[] = [
  { id: 'boy_headphones', name: 'Cool Boy', uri: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=300&q=80' },
  { id: 'boy_blue', name: 'Blue Hoodie', uri: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?auto=format&fit=crop&w=300&q=80' },
  { id: 'boy_gray', name: 'Charming Boy', uri: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=300&q=80' },
  { id: 'girl_peace', name: 'Cute Girl', uri: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=300&q=80' },
  { id: 'girl_black', name: 'Wink Girl', uri: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&w=300&q=80' },
  { id: 'girl_pink', name: 'Pink Highlights', uri: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80' },
];

interface AvatarPickerModalProps {
  visible: boolean;
  onClose: () => void;
  selectedAvatarId?: string;
  onSelectAvatar: (avatar: AvatarOption | { id: 'custom'; uri: string }) => void;
}

export const AvatarPickerModal: React.FC<AvatarPickerModalProps> = ({
  visible,
  onClose,
  selectedAvatarId,
  onSelectAvatar,
}) => {
  const handlePickCustomImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled && result.assets && result.assets[0]) {
      onSelectAvatar({ id: 'custom', uri: result.assets[0].uri });
      onClose();
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.modalContent}>
          <View style={styles.header}>
            <Text style={styles.title}>Select Your Avatar</Text>
            <TouchableOpacity onPress={onClose}>
              <FontAwesome name="times" size={20} color="#ffffff" />
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={styles.uploadBox} onPress={handlePickCustomImage}>
            <FontAwesome name="camera" size={20} color="#FF2D55" style={{ marginRight: 10 }} />
            <Text style={styles.uploadText}>Upload custom photo from gallery</Text>
          </TouchableOpacity>

          <Text style={styles.sectionLabel}>Preset 3D Avatars</Text>

          <FlatList
            data={PRESET_AVATARS}
            numColumns={3}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.grid}
            renderItem={({ item }) => {
              const isSelected = selectedAvatarId === item.id;
              return (
                <TouchableOpacity
                  style={[styles.avatarCard, isSelected && styles.avatarCardSelected]}
                  onPress={() => {
                    onSelectAvatar(item);
                    onClose();
                  }}
                >
                  <Image source={{ uri: item.uri }} style={styles.avatarImg} />
                  <Text style={styles.avatarName}>{item.name}</Text>
                </TouchableOpacity>
              );
            }}
          />
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#0D1524',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '80%',
    borderWidth: 1,
    borderColor: '#1C2C45',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '700',
  },
  uploadBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 45, 85, 0.1)',
    borderRadius: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: '#FF2D55',
    marginBottom: 20,
  },
  uploadText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  sectionLabel: {
    color: '#8899A6',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 12,
  },
  grid: {
    gap: 12,
    alignItems: 'center',
  },
  avatarCard: {
    width: 95,
    backgroundColor: '#142238',
    borderRadius: 16,
    padding: 8,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
    margin: 4,
  },
  avatarCardSelected: {
    borderColor: '#FF2D55',
    backgroundColor: '#200A12',
  },
  avatarImg: {
    width: 70,
    height: 70,
    borderRadius: 35,
    marginBottom: 6,
  },
  avatarName: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
});
