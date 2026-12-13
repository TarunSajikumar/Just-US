import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  SafeAreaView,
  Share,
  Alert,
} from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import { api } from '../services/api';

interface StreakModalProps {
  visible: boolean;
  onClose: () => void;
  onStartActivity?: () => void;
}

export const StreakModal: React.FC<StreakModalProps> = ({
  visible,
  onClose,
  onStartActivity,
}) => {
  const [streakCount, setStreakCount] = useState(0);
  const [isRulesModalVisible, setIsRulesModalVisible] = useState(false);
  const [isRecovering, setIsRecovering] = useState(false);

  useEffect(() => {
    if (visible) {
      loadStreak();
    }
  }, [visible]);

  const loadStreak = async () => {
    try {
      const res = await api.get('/couple/streak');
      setStreakCount(res.data.streak || 0);
    } catch (err) {
      console.error('Failed to load streak:', err);
    }
  };

  const handleRecoverStreak = async () => {
    setIsRecovering(true);
    try {
      const res = await api.post('/couple/streak/recover');
      setStreakCount(res.data.streak || 1);
      Alert.alert('Streak Recovered! 🔥', 'Your daily streak has been restored!');
      setIsRulesModalVisible(false);
    } catch (err) {
      Alert.alert('Error', 'Failed to recover streak');
    } finally {
      setIsRecovering(false);
    }
  };

  const handleShareStory = async () => {
    try {
      await Share.share({
        message: `We're on a ${streakCount} Day Streak on Just-Us! 🔥❤️`,
        title: 'Just-Us Daily Streak',
      });
    } catch (err) {
      console.error('Share failed:', err);
    }
  };

  const daysOfWeek = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const currentDayIdx = (new Date().getDay() + 6) % 7; // Monday = 0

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
            <TouchableOpacity onPress={onClose} style={styles.headerBtn}>
              <FontAwesome name="chevron-left" size={20} color="#ffffff" />
            </TouchableOpacity>

            <View style={styles.headerRight}>
              <TouchableOpacity
                onPress={() => setIsRulesModalVisible(true)}
                style={styles.headerBtn}
              >
                <FontAwesome name="info-circle" size={20} color="#ffffff" />
              </TouchableOpacity>
              <TouchableOpacity onPress={handleShareStory} style={styles.headerBtn}>
                <FontAwesome name="share" size={18} color="#ffffff" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Main Streak Graphic */}
          <View style={styles.content}>
            <View style={styles.flameContainer}>
              <FontAwesome name="fire" size={110} color="#FF5722" />
            </View>

            <Text style={styles.streakNumber}>{streakCount}</Text>
            <Text style={styles.streakLabel}>DAY STREAK</Text>

            {/* Weekly Days Bar */}
            <View style={styles.weekContainer}>
              <View style={styles.weekRow}>
                {daysOfWeek.map((day, idx) => {
                  const isCompletedDay = idx < currentDayIdx || (idx === currentDayIdx && streakCount > 0);
                  return (
                    <View key={idx} style={styles.dayCol}>
                      <Text style={styles.dayLetter}>{day}</Text>
                      <View
                        style={[
                          styles.dayCircle,
                          isCompletedDay && styles.dayCircleCompleted,
                          idx === currentDayIdx && styles.dayCircleToday,
                        ]}
                      >
                        <FontAwesome
                          name="fire"
                          size={14}
                          color={isCompletedDay ? '#FF5722' : '#555555'}
                        />
                      </View>
                    </View>
                  );
                })}
              </View>

              <Text style={styles.streakHint}>
                complete a game together each day to maintain your streak
              </Text>
            </View>
          </View>

          {/* Footer CTA */}
          <View style={styles.footer}>
            <TouchableOpacity
              style={styles.startBtn}
              onPress={() => {
                onClose();
                onStartActivity?.();
              }}
            >
              <Text style={styles.startBtnText}>start activity</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>

        {/* "How Streak Works" Rules Modal */}
        <Modal
          visible={isRulesModalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setIsRulesModalVisible(false)}
        >
          <View style={styles.rulesOverlay}>
            <View style={styles.rulesCard}>
              <View style={styles.rulesHeader}>
                <FontAwesome name="fire" size={48} color="#FF5722" />
                <Text style={styles.rulesTitle}>how streak works 🎮</Text>
              </View>

              <View style={styles.rulesList}>
                <View style={styles.ruleItem}>
                  <Text style={styles.ruleIcon}>🤝</Text>
                  <Text style={styles.ruleText}>both partners play a game</Text>
                </View>

                <View style={styles.ruleItem}>
                  <Text style={styles.ruleIcon}>💬</Text>
                  <Text style={styles.ruleText}>
                    both participate → streak{'\n'}one person only → no streak
                  </Text>
                </View>

                <View style={styles.ruleItem}>
                  <Text style={styles.ruleIcon}>⏰</Text>
                  <Text style={styles.ruleText}>finish before midnight</Text>
                </View>

                <View style={styles.ruleItem}>
                  <Text style={styles.ruleIcon}>💔</Text>
                  <TouchableOpacity onPress={handleRecoverStreak} disabled={isRecovering}>
                    <Text style={styles.ruleTextLink}>
                      lost your streak? tap <Text style={{ textDecorationLine: 'underline', color: '#FF5722' }}>recover streak</Text> to restore it.
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              <TouchableOpacity
                style={styles.rulesGotItBtn}
                onPress={() => setIsRulesModalVisible(false)}
              >
                <Text style={styles.rulesGotItBtnText}>got it</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#070C16',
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
  headerBtn: {
    padding: 8,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  content: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  flameContainer: {
    marginBottom: 10,
  },
  streakNumber: {
    color: '#ffffff',
    fontSize: 72,
    fontWeight: '800',
    lineHeight: 80,
  },
  streakLabel: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 2,
    marginBottom: 30,
  },
  weekContainer: {
    backgroundColor: '#0D1728',
    borderRadius: 20,
    padding: 20,
    width: '100%',
    borderWidth: 1,
    borderColor: '#192842',
    alignItems: 'center',
  },
  weekRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 16,
  },
  dayCol: {
    alignItems: 'center',
    gap: 8,
  },
  dayLetter: {
    color: '#8899A6',
    fontSize: 12,
    fontWeight: '600',
  },
  dayCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#162238',
    justifyContent: 'center',
    alignItems: 'center',
  },
  dayCircleCompleted: {
    backgroundColor: 'rgba(255, 87, 34, 0.2)',
    borderWidth: 1,
    borderColor: '#FF5722',
  },
  dayCircleToday: {
    borderWidth: 1,
    borderColor: '#FF5722',
    borderStyle: 'dashed',
  },
  streakHint: {
    color: '#8899A6',
    fontSize: 12,
    textAlign: 'center',
  },
  footer: {
    alignItems: 'center',
    paddingBottom: 24,
    paddingHorizontal: 20,
  },
  startBtn: {
    backgroundColor: '#ffffff',
    width: '100%',
    paddingVertical: 16,
    borderRadius: 30,
    alignItems: 'center',
  },
  startBtnText: {
    color: '#000000',
    fontSize: 16,
    fontWeight: '700',
  },
  rulesOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  rulesCard: {
    backgroundColor: '#0E1A2E',
    borderRadius: 24,
    padding: 24,
    width: '100%',
    borderWidth: 1,
    borderColor: '#1E3252',
  },
  rulesHeader: {
    alignItems: 'center',
    marginBottom: 20,
  },
  rulesTitle: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: '700',
    marginTop: 10,
  },
  rulesList: {
    gap: 16,
    marginBottom: 24,
  },
  ruleItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
  },
  ruleIcon: {
    fontSize: 20,
  },
  ruleText: {
    color: '#CBD5E1',
    fontSize: 14,
    lineHeight: 20,
  },
  ruleTextLink: {
    color: '#CBD5E1',
    fontSize: 14,
    lineHeight: 20,
  },
  rulesGotItBtn: {
    backgroundColor: '#ffffff',
    paddingVertical: 14,
    borderRadius: 24,
    alignItems: 'center',
  },
  rulesGotItBtnText: {
    color: '#000000',
    fontSize: 15,
    fontWeight: '700',
  },
});
