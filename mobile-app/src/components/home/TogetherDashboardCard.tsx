import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Share,
  Image,
} from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import { getDetailedTogetherBreakdown } from '../../utils/relationshipUtils';

interface TogetherDashboardCardProps {
  userName?: string;
  partnerName?: string;
  relationshipStartDate?: string | Date | null;
  userAvatar?: string;
  partnerAvatar?: string;
  onUploadPhotoPress?: () => void;
}

export const TogetherDashboardCard: React.FC<TogetherDashboardCardProps> = ({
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
    <View style={styles.container}>
      {/* Top Banner Card */}
      <View style={styles.togetherCard}>
        {/* Card Header */}
        <View style={styles.cardHeader}>
          <View style={styles.avatarPair}>
            <View style={styles.avatarCircle}>
              {userAvatar ? (
                <Image source={{ uri: userAvatar }} style={styles.avatarImg} />
              ) : (
                <Text style={styles.avatarText}>{userName.charAt(0)}</Text>
              )}
            </View>
            <View style={[styles.avatarCircle, { marginLeft: -10 }]}>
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
            <FontAwesome name="share-alt" size={16} color="#ffffff" />
          </TouchableOpacity>
        </View>

        <View style={styles.divider} />

        <Text style={styles.togetherLabel}>together for</Text>

        {/* 3 Box Metrics */}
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

        {/* Sub metrics */}
        <View style={styles.subMetricsRow}>
          <View style={styles.subMetric}>
            <Text style={styles.subMetricText}>📅 {breakdown.totalDays} days</Text>
          </View>
          <View style={styles.subMetric}>
            <Text style={styles.subMetricText}>⏰ {breakdown.totalHours} hours</Text>
          </View>
        </View>
      </View>

      {/* Complete Your Profile Section */}
      <View style={styles.profileTrackerCard}>
        <Text style={styles.trackerTitle}>complete your profile</Text>
        <Text style={styles.trackerSubtitle}>just a few details to personalize Just-Us for you!</Text>

        {/* Progress Bar */}
        <View style={styles.progressBarBg}>
          <View style={[styles.progressBarFill, { width: '75%' }]} />
          <Text style={styles.progressPercentText}>75%</Text>
        </View>

        {/* Checklist */}
        <View style={styles.checklist}>
          <View style={styles.checkItem}>
            <View style={[styles.checkCircle, styles.checkCircleActive]}>
              <FontAwesome name="check" size={10} color="#ffffff" />
            </View>
            <Text style={[styles.checkText, styles.checkTextActive]}>complete personal details</Text>
          </View>

          <View style={styles.checkItem}>
            <View style={[styles.checkCircle, styles.checkCircleActive]}>
              <FontAwesome name="check" size={10} color="#ffffff" />
            </View>
            <Text style={[styles.checkText, styles.checkTextActive]}>complete relationship details</Text>
          </View>

          <View style={styles.checkItem}>
            <View style={[styles.checkCircle, styles.checkCircleActive]}>
              <FontAwesome name="check" size={10} color="#ffffff" />
            </View>
            <Text style={[styles.checkText, styles.checkTextActive]}>pair with {partnerName}</Text>
          </View>

          <View style={styles.checkItem}>
            <View style={styles.checkCircle}>
              <FontAwesome name="circle-o" size={10} color="#666" />
            </View>
            <Text style={styles.checkText}>upload profile photo</Text>
            <TouchableOpacity style={styles.addBtn} onPress={onUploadPhotoPress}>
              <Text style={styles.addBtnText}>add</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 10,
    gap: 16,
  },
  togetherCard: {
    backgroundColor: '#091220',
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: '#172740',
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
    borderColor: '#091220',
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
    marginVertical: 16,
  },
  togetherLabel: {
    color: '#7C8BA1',
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 14,
  },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  metricBox: {
    flex: 1,
    backgroundColor: '#101D33',
    borderRadius: 16,
    paddingVertical: 18,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1B2E4D',
  },
  metricNumber: {
    color: '#ffffff',
    fontSize: 28,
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
    marginTop: 16,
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
    backgroundColor: '#091220',
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: '#172740',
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
    height: 20,
    backgroundColor: '#16243A',
    borderRadius: 10,
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: 16,
    position: 'relative',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#FF2D55',
    borderRadius: 10,
  },
  progressPercentText: {
    position: 'absolute',
    left: 12,
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  checklist: {
    gap: 14,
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
    fontSize: 14,
    flex: 1,
  },
  checkTextActive: {
    color: '#ffffff',
    textDecorationLine: 'line-through',
    opacity: 0.7,
  },
  addBtn: {
    backgroundColor: '#192842',
    paddingHorizontal: 14,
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
