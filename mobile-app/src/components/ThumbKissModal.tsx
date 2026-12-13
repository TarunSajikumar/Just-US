import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  SafeAreaView,
  Vibration,
} from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  ZoomIn,
  FadeOut,
} from 'react-native-reanimated';
import { socketService } from '../services/socket';
import { api } from '../services/api';

interface ThumbKissModalProps {
  visible: boolean;
  onClose: () => void;
  partnerName: string;
  partnerId?: string;
  onSendChatMessage?: (msg: string) => void;
}

export const ThumbKissModal: React.FC<ThumbKissModalProps> = ({
  visible,
  onClose,
  partnerName,
  partnerId,
  onSendChatMessage,
}) => {
  const [isMyThumbTouching, setIsMyThumbTouching] = useState(false);
  const [isPartnerThumbTouching, setIsPartnerThumbTouching] = useState(false);
  const [isKissSealed, setIsKissSealed] = useState(false);

  // Pulse animation for fingerprint targets
  const pulseAnim = useSharedValue(1);

  useEffect(() => {
    pulseAnim.value = withRepeat(
      withSequence(
        withTiming(1.15, { duration: 1000 }),
        withTiming(1, { duration: 1000 })
      ),
      -1,
      true
    );
  }, []);

  const animatedPulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseAnim.value }],
  }));

  // Socket listeners for live partner touch
  useEffect(() => {
    if (!visible) return;

    const handlePartnerTouch = () => {
      setIsPartnerThumbTouching(true);
    };

    const handlePartnerRelease = () => {
      setIsPartnerThumbTouching(false);
    };

    socketService.onThumbKissTouch(handlePartnerTouch);
    socketService.onThumbKissRelease(handlePartnerRelease);

    return () => {
      socketService.off('thumb_kiss_partner_touch');
      socketService.off('thumb_kiss_partner_release');
    };
  }, [visible]);

  // Check if both thumbs are touching -> SEAL THE KISS!
  useEffect(() => {
    if (isMyThumbTouching && isPartnerThumbTouching && !isKissSealed) {
      setIsKissSealed(true);
      Vibration.vibrate([0, 100, 50, 200]);

      // Record streak completion in backend
      api.post('/couple/streak/complete').catch(() => {});

      // Send love note to chat
      onSendChatMessage?.(`💋 Sealed a Thumb Kiss with ${partnerName}! ❤️`);
    }
  }, [isMyThumbTouching, isPartnerThumbTouching, isKissSealed, partnerName]);

  const handleMyTouchStart = () => {
    setIsMyThumbTouching(true);
    Vibration.vibrate(40);
    if (partnerId) {
      socketService.sendThumbKissTouch(partnerId);
    }
  };

  const handleMyTouchEnd = () => {
    setIsMyThumbTouching(false);
    if (partnerId) {
      socketService.sendThumbKissRelease(partnerId);
    }
  };

  const handleReset = () => {
    setIsKissSealed(false);
    setIsMyThumbTouching(false);
    setIsPartnerThumbTouching(false);
  };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={false}
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        <SafeAreaView style={styles.safeArea}>
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <FontAwesome name="chevron-left" size={20} color="#ffffff" />
            </TouchableOpacity>

            <Text style={styles.headerTitle}>thumb kiss</Text>

            <View style={{ width: 30 }} />
          </View>

          {/* Subtitle instructions */}
          <View style={styles.infoBox}>
            <Text style={styles.subtitle}>
              bring your thumbs together to seal the kiss.
            </Text>
          </View>

          {/* Fingerprint Targets Stage */}
          <View style={styles.stage}>
            {/* Left Fingerprint (Me) */}
            <View style={styles.targetContainer}>
              <Animated.View
                style={[
                  styles.targetGlow,
                  animatedPulseStyle,
                  isMyThumbTouching && styles.targetGlowActive,
                ]}
              />
              <TouchableOpacity
                activeOpacity={0.9}
                onPressIn={handleMyTouchStart}
                onPressOut={handleMyTouchEnd}
                style={[
                  styles.fingerprintBtn,
                  isMyThumbTouching && styles.fingerprintBtnActive,
                ]}
              >
                <FontAwesome
                  name="hand-pointer-o"
                  size={42}
                  color={isMyThumbTouching ? '#FF2D55' : '#aaaaaa'}
                />
              </TouchableOpacity>
              <Text style={styles.targetLabel}>You</Text>
            </View>

            {/* Right Fingerprint (Partner) */}
            <View style={styles.targetContainer}>
              <Animated.View
                style={[
                  styles.targetGlow,
                  animatedPulseStyle,
                  isPartnerThumbTouching && styles.targetGlowActivePartner,
                ]}
              />
              <TouchableOpacity
                activeOpacity={0.9}
                onPressIn={() => setIsPartnerThumbTouching(true)}
                onPressOut={() => setIsPartnerThumbTouching(false)}
                style={[
                  styles.fingerprintBtn,
                  isPartnerThumbTouching && styles.fingerprintBtnActivePartner,
                ]}
              >
                <FontAwesome
                  name="hand-pointer-o"
                  size={42}
                  color={isPartnerThumbTouching ? '#FF9500' : '#aaaaaa'}
                />
              </TouchableOpacity>
              <Text style={styles.targetLabel}>{partnerName}</Text>
            </View>
          </View>

          {/* Kiss Sealed Celebration Popup */}
          {isKissSealed && (
            <Animated.View entering={ZoomIn.duration(400)} exiting={FadeOut} style={styles.sealedOverlay}>
              <View style={styles.sealedCard}>
                <FontAwesome name="heart" size={70} color="#FF2D55" />
                <Text style={styles.sealedTitle}>Kiss Sealed! 💋</Text>
                <Text style={styles.sealedText}>
                  You and {partnerName} sealed a kiss together! Streak updated 🔥
                </Text>
                <TouchableOpacity style={styles.sealedBtn} onPress={handleReset}>
                  <Text style={styles.sealedBtnText}>Kiss Again ❤️</Text>
                </TouchableOpacity>
              </View>
            </Animated.View>
          )}

          {/* Action Footer */}
          <View style={styles.footer}>
            <TouchableOpacity style={styles.playBtn} onPress={handleReset}>
              <Text style={styles.playBtnText}>reset kiss</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050B14',
  },
  safeArea: {
    flex: 1,
    justifyContent: 'space-between',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  closeBtn: {
    padding: 6,
  },
  headerTitle: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  infoBox: {
    alignItems: 'center',
    paddingHorizontal: 30,
    marginTop: 10,
  },
  subtitle: {
    color: '#8899A6',
    fontSize: 16,
    textAlign: 'center',
  },
  stage: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    flex: 1,
    paddingHorizontal: 20,
  },
  targetContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  targetGlow: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  targetGlowActive: {
    backgroundColor: 'rgba(255, 45, 85, 0.3)',
  },
  targetGlowActivePartner: {
    backgroundColor: 'rgba(255, 149, 0, 0.3)',
  },
  fingerprintBtn: {
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: '#0E1726',
    borderWidth: 2,
    borderColor: '#1E2D42',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 10,
  },
  fingerprintBtnActive: {
    borderColor: '#FF2D55',
    backgroundColor: '#200A12',
  },
  fingerprintBtnActivePartner: {
    borderColor: '#FF9500',
    backgroundColor: '#261605',
  },
  targetLabel: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '600',
    marginTop: 16,
  },
  sealedOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 99,
  },
  sealedCard: {
    backgroundColor: '#121E30',
    borderRadius: 24,
    padding: 30,
    alignItems: 'center',
    width: '85%',
    borderWidth: 1,
    borderColor: '#233754',
  },
  sealedTitle: {
    color: '#ffffff',
    fontSize: 24,
    fontWeight: '700',
    marginTop: 16,
  },
  sealedText: {
    color: '#8899A6',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 24,
  },
  sealedBtn: {
    backgroundColor: '#FF2D55',
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 25,
  },
  sealedBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  footer: {
    alignItems: 'center',
    paddingBottom: 24,
  },
  playBtn: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 36,
    paddingVertical: 12,
    borderRadius: 24,
  },
  playBtnText: {
    color: '#000000',
    fontSize: 15,
    fontWeight: '700',
  },
});
