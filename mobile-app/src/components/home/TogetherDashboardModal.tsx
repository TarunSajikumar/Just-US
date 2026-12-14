import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
  Share,
  SafeAreaView,
  Image,
} from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import Animated, { ZoomIn, FadeOut } from 'react-native-reanimated';
import { getDetailedTogetherBreakdown } from '../../utils/relationshipUtils';

interface TogetherDashboardModalProps {
  visible: boolean;
  onClose: () => void;
  userName?: string;
  partnerName?: string;
  relationshipStartDate?: string | Date | null;
  userAvatar?: string;
  partnerAvatar?: string;
  onUploadPhotoPress?: () => void;
}

export const TogetherDashboardModal: React.FC<TogetherDashboardModalProps> = ({
  visible,
  onClose,
  userName = 'You',
  partnerName = 'Partner',
  relationshipStartDate,
  userAvatar,
  partnerAvatar,
  onUploadPhotoPress,
}) => {
  const breakdown = getDetailedTogetherBreakdown(relationshipStartDate) || {
    years: 0,
    months: 0,
    days: 0,
    totalDays: 0,
    totalHours: 0,
    daysUntilAnniversary: 0,
    nextAnniversaryNumber: 1,
  };

  const getOrdinal = (n: number) => {
    const s = ['th', 'st', 'nd', 'rd'];
    const v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `${userName} & ${partnerName} have been together for ${breakdown.totalDays} days (${breakdown.years} years, ${breakdown.months} months, ${breakdown.days} days)! 💕`,
        title: `${userName} & ${partnerName}`,
      });
    } catch (err) {
      console.error('Share failed:', err);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <SafeAreaView style={styles.safeArea}>
          <Animated.View entering={ZoomIn.duration(300)} exiting={FadeOut.duration(200)} style={styles.modalContent}>
            {/* Modal Navigation Header */}
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalHeaderTitle}>Love Stats & Details 💕</Text>
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <FontAwesome name="times" size={18} color="#ffffff" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
              {/* Together Banner Card matching 2nd image */}
              <View style={styles.togetherCard}>
                {/* Header Row */}
                <View style={styles.cardHeader}>
                  <View style={styles.avatarPair}>
                    <View style={styles.avatarCircle}>
                      {userAvatar ? (
                        <Image source={{ uri: userAvatar }} style={styles.avatarImg} />
                      ) : (
                        <Text style={styles.avatarText}>{userName.charAt(0)}</Text>
                      )}
                    </View>
                    <View style={[styles.avatarCircle, { marginLeft: -10, backgroundColor: '#FF3B70' }]}>
                      {partnerAvatar ? (
                        <Image source={{ uri: partnerAvatar }} style={styles.avatarImg} />
                      ) : (
                        <Text style={styles.avatarText}>{partnerName.charAt(0)}</Text>
                      )}
                    </View>
                  </View>

                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={styles.coupleNames}>{userName} & {partnerName}</Text>
                    <Text style={styles.anniversarySubtitle}>
                      {breakdown.daysUntilAnniversary} days until your {getOrdinal(breakdown.nextAnniversaryNumber)} anniversary 💐
                    </Text>
                  </View>

                  <TouchableOpacity onPress={handleShare} style={styles.shareBtn}>
                    <FontAwesome name="share-alt" size={18} color="#ffffff" />
                  </TouchableOpacity>
                </View>

                <View style={styles.divider} />

                <Text style={styles.togetherLabel}>together for</Text>

                {/* 3 Large Stat Boxes */}
                <View style={styles.metricsRow}>
                  <View style={styles.metricBox}>
                    <Text style={styles.metricNumber}>{breakdown.years}</Text>
                    <Text style={styles.metricLabel}>years</Text>
                  </View>
                  <View style={styles.metricBox}>
                    <Text style={styles.metricNumber}>{breakdown.months}</Text>
                    <Text style={styles.metricLabel}>months</Text>
                  </View>
                  <View style={styles.metricBox}>
                    <Text style={styles.metricNumber}>{breakdown.days}</Text>
                    <Text style={styles.metricLabel}>days</Text>
                  </View>
                </View>

                {/* Sub-pills */}
                <View style={styles.subMetricsRow}>
                  <View style={styles.subMetric}>
                    <Text style={styles.subMetricText}>📅 {breakdown.totalDays} days</Text>
                  </View>
                  <View style={styles.subMetric}>
                    <Text style={styles.subMetricText}>⏰ {breakdown.totalHours} hours</Text>
                  </View>
                </View>
              </View>
            </ScrollView>
          </Animated.View>
        </SafeAreaView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.88)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  safeArea: {
    width: '100%',
    maxHeight: '90%',
  },
  modalContent: {
    backgroundColor: '#091220',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: '#192A46',
    elevation: 10,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#15243B',
  },
  modalHeaderTitle: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '700',
  },
  closeBtn: {
    padding: 6,
  },
  scrollBody: {
    gap: 16,
    paddingBottom: 10,
  },
  togetherCard: {
    backgroundColor: '#070E1A',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#15243B',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarPair: {
    flexDirection: 'row',
  },
  avatarCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FF2A55',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#070E1A',
    overflow: 'hidden',
  },
  avatarImg: {
    width: 34,
    height: 34,
    borderRadius: 17,
  },
  avatarText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  coupleNames: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '700',
  },
  anniversarySubtitle: {
    color: '#8E9BAE',
    fontSize: 12,
    marginTop: 2,
  },
  shareBtn: {
    padding: 6,
  },
  divider: {
    height: 1,
    backgroundColor: '#15243B',
    marginVertical: 14,
  },
  togetherLabel: {
    color: '#7C8BA1',
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 12,
  },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  metricBox: {
    flex: 1,
    backgroundColor: '#0F1B30',
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1C3152',
  },
  metricNumber: {
    color: '#ffffff',
    fontSize: 26,
    fontWeight: '800',
  },
  metricLabel: {
    color: '#8E9BAE',
    fontSize: 12,
    marginTop: 4,
  },
  subMetricsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
    marginTop: 14,
  },
  subMetric: {
    backgroundColor: '#12223B',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#1C3152',
  },
  subMetricText: {
    color: '#A0B0C6',
    fontSize: 12,
    fontWeight: '600',
  },
  profileTrackerCard: {
    backgroundColor: '#070E1A',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#15243B',
  },
  trackerTitle: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '700',
  },
  trackerSubtitle: {
    color: '#8E9BAE',
    fontSize: 13,
    marginTop: 4,
    marginBottom: 14,
  },
  progressBarBg: {
    height: 18,
    backgroundColor: '#16243A',
    borderRadius: 9,
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: 16,
    position: 'relative',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#FF2D55',
    borderRadius: 9,
  },
  progressPercentText: {
    position: 'absolute',
    left: 10,
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '700',
  },
  checklist: {
    gap: 12,
  },
  checkItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  checkCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#192842',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  checkCircleActive: {
    backgroundColor: '#4CAF50',
  },
  checkText: {
    color: '#666666',
    fontSize: 13,
    flex: 1,
  },
  checkTextActive: {
    color: '#ffffff',
    textDecorationLine: 'line-through',
    opacity: 0.7,
  },
  addBtn: {
    backgroundColor: '#192842',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#283E63',
  },
  addBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
});
