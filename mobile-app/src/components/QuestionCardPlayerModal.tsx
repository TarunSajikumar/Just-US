import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  SafeAreaView,
  Dimensions,
  Share,
} from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import Animated, { SlideInRight, SlideOutLeft } from 'react-native-reanimated';
import { QuestionPack } from '../constants/questionPacksData';

const { width } = Dimensions.get('window');

interface QuestionCardPlayerModalProps {
  visible: boolean;
  pack: QuestionPack | null;
  onClose: () => void;
  onSendToChat?: (questionText: string) => void;
}

export const QuestionCardPlayerModal: React.FC<QuestionCardPlayerModalProps> = ({
  visible,
  pack,
  onClose,
  onSendToChat,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);

  if (!pack || !pack.questions || pack.questions.length === 0) return null;

  const totalCards = pack.questions.length;
  const currentQuestion = pack.questions[currentIndex];

  const handleNext = () => {
    if (currentIndex < totalCards - 1) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      setCurrentIndex(0); // loop back to beginning
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
    } else {
      setCurrentIndex(totalCards - 1);
    }
  };

  const handleShareCard = async () => {
    try {
      await Share.share({
        message: `"${currentQuestion}" — Question from ${pack.title} on Just-Us 💕`,
        title: pack.title,
      });
    } catch (err) {
      console.error('Share failed:', err);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}
    >
      <View style={[styles.container, { backgroundColor: pack.bgGradient[1] || '#0A0A0A' }]}>
        <SafeAreaView style={styles.safeArea}>
          {/* Top Header */}
          <View style={styles.header}>
            <TouchableOpacity onPress={onClose} style={styles.headerBtn}>
              <FontAwesome name="chevron-left" size={20} color="#ffffff" />
            </TouchableOpacity>

            <Text style={styles.headerTitle} numberOfLines={1}>
              {pack.title}
            </Text>

            <TouchableOpacity onPress={handleShareCard} style={styles.headerBtn}>
              <FontAwesome name="share" size={18} color="#ffffff" />
            </TouchableOpacity>
          </View>

          {/* Card Counter Badge */}
          <View style={styles.counterRow}>
            <View style={styles.counterBadge}>
              <Text style={styles.counterText}>
                {currentIndex + 1} / {totalCards}
              </Text>
            </View>
          </View>

          {/* Main Question Card Container */}
          <View style={styles.cardWrapper}>
            <Animated.View
              key={currentIndex}
              entering={SlideInRight.duration(250)}
              exiting={SlideOutLeft.duration(250)}
              style={styles.card}
            >
              <View style={styles.cardHeaderDecoration}>
                <FontAwesome name={pack.icon as any || 'heart'} size={24} color={pack.themeColor} />
              </View>

              <View style={styles.cardBody}>
                <Text style={styles.questionText}>{currentQuestion}</Text>
              </View>

              <View style={styles.cardFooter}>
                <Text style={styles.watermarkText}>
                  just<Text style={{ color: '#FF2D55', fontWeight: 'bold' }}>us</Text>
                </Text>
              </View>
            </Animated.View>
          </View>

          {/* Send to Chat Quick Action */}
          {onSendToChat && (
            <TouchableOpacity
              style={[styles.sendChatBtn, { borderColor: pack.themeColor }]}
              onPress={() => {
                onSendToChat(`[${pack.title}] ${currentQuestion}`);
                onClose();
              }}
            >
              <FontAwesome name="paper-plane" size={14} color="#FF2D55" style={{ marginRight: 8 }} />
              <Text style={styles.sendChatBtnText}>Send to Partner in Chat</Text>
            </TouchableOpacity>
          )}

          {/* Pagination Dots */}
          <View style={styles.dotsRow}>
            {Array.from({ length: Math.min(totalCards, 8) }).map((_, idx) => {
              const isActive = Math.floor((currentIndex / totalCards) * 8) === idx;
              return (
                <View
                  key={idx}
                  style={[styles.dot, isActive && [styles.activeDot, { backgroundColor: pack.themeColor }]]}
                />
              );
            })}
          </View>

          {/* Bottom Controls */}
          <View style={styles.bottomControls}>
            <TouchableOpacity style={styles.prevBtn} onPress={handlePrev}>
              <Text style={styles.prevBtnText}>Back</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.nextBtn, { backgroundColor: pack.themeColor }]}
              onPress={handleNext}
            >
              <Text style={styles.nextBtnText}>Next</Text>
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
    paddingVertical: 12,
  },
  headerBtn: {
    padding: 8,
  },
  headerTitle: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '700',
  },
  counterRow: {
    alignItems: 'flex-end',
    paddingHorizontal: 24,
    marginTop: 4,
  },
  counterBadge: {
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
  },
  counterText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
  cardWrapper: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginVertical: 10,
  },
  card: {
    width: width - 44,
    height: '85%',
    backgroundColor: '#FAF5F0',
    borderRadius: 24,
    padding: 24,
    justifyContent: 'space-between',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  cardHeaderDecoration: {
    alignItems: 'flex-start',
  },
  cardBody: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  questionText: {
    color: '#111111',
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 32,
  },
  cardFooter: {
    alignItems: 'center',
    paddingTop: 10,
  },
  watermarkText: {
    color: '#333333',
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: 1,
  },
  sendChatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 20,
    paddingVertical: 10,
    marginHorizontal: 30,
    marginBottom: 10,
    borderWidth: 1,
  },
  sendChatBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginBottom: 15,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  activeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  bottomControls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingBottom: 20,
    gap: 16,
  },
  prevBtn: {
    flex: 1,
    backgroundColor: '#333333',
    paddingVertical: 16,
    borderRadius: 30,
    alignItems: 'center',
  },
  prevBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  nextBtn: {
    flex: 1,
    backgroundColor: '#FF2D55',
    paddingVertical: 16,
    borderRadius: 30,
    alignItems: 'center',
  },
  nextBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
});
