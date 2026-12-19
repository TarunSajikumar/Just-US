import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import { DrawingPreview } from './DrawingCanvas';
import { ChatGameData } from './gameTypes';

interface InChatGameCardProps {
  gameData: ChatGameData;
  isMe: boolean;
  partnerName?: string;
  onPress?: () => void;
  onLongPress?: () => void;
}

export const InChatGameCard: React.FC<InChatGameCardProps> = ({
  gameData,
  isMe,
  partnerName = 'Partner',
  onPress,
  onLongPress,
}) => {
  const renderTruthOrDare = (data: Extract<ChatGameData, { game: 'truth_dare' }>) => {
    const icon = data.mode === 'Truth' ? '✨' : data.mode === 'Dare' ? '🎯' : '🎲';
    const ctaText =
      data.phase === 'choice'
        ? isMe
          ? 'Waiting for pick'
          : 'Pick Truth or Dare'
        : data.phase === 'ask'
          ? isMe
            ? 'Open Game'
            : 'Reply Now'
          : 'Play Again';

    return (
      <>
        <View style={styles.badgeRow}>
          <Text style={[styles.badgeText, isMe && styles.badgeTextMe]}>
            {icon} {data.mode === 'Spin' ? 'TRUTH OR DARE' : data.mode.toUpperCase()} • LIGHT & FUN
          </Text>
        </View>

        {data.phase === 'choice' ? (
          <Text style={[styles.mainText, isMe && styles.mainTextMe]}>
            {isMe
              ? `Asked ${partnerName}: Truth or Dare?`
              : `${data.actorName} challenges you: Truth or Dare?`}
          </Text>
        ) : data.phase === 'ask' ? (
          <Text style={[styles.mainText, isMe && styles.mainTextMe]}>
            &quot;{data.prompt}&quot;
          </Text>
        ) : (
          <View style={styles.replyBlock}>
            {data.prompt ? (
              <Text style={[styles.subQuote, isMe && styles.subQuoteMe]} numberOfLines={2}>
                &quot;{data.prompt}&quot;
              </Text>
            ) : null}
            <Text style={[styles.mainText, isMe && styles.mainTextMe]}>
              💬 {data.reply}
            </Text>
          </View>
        )}

        <View style={[styles.ctaPill, isMe && styles.ctaPillMe]}>
          <Text style={[styles.ctaText, isMe && styles.ctaTextMe]}>{ctaText}</Text>
          <FontAwesome
            name="chevron-right"
            size={10}
            color={isMe ? '#fff' : '#FF7296'}
          />
        </View>
      </>
    );
  };

  const renderStoryBuilder = (data: Extract<ChatGameData, { game: 'story_builder' }>) => {
    const isFinished = data.phase === 'finished';
    const compiled = data.sentences?.map((s) => s.text).join(' ') || data.latestSentence;

    return (
      <>
        <View style={styles.badgeRow}>
          <Text style={[styles.badgeText, isMe && styles.badgeTextMe]}>
            📖 STORY BUILDER • {data.genre.toUpperCase()}
          </Text>
          <Text style={[styles.metaChip, isMe && styles.metaChipMe]}>
            {isFinished ? '✨ Complete' : `#${data.sentenceNumber}`}
          </Text>
        </View>

        {isFinished ? (
          <View style={styles.replyBlock}>
            <Text style={[styles.mainText, isMe && styles.mainTextMe]}>
              {compiled}
            </Text>
            <Text style={[styles.subNote, isMe && styles.subNoteMe]}>
              — The End ✨ ({data.sentences?.length || data.sentenceNumber} sentences)
            </Text>
          </View>
        ) : (
          <View style={styles.replyBlock}>
            <Text style={[styles.mainText, isMe && styles.mainTextMe]}>
              &quot;{data.latestSentence}&quot;
            </Text>
            <Text style={[styles.subNote, isMe && styles.subNoteMe]}>
              {isMe
                ? `Added by You • Waiting for ${partnerName}`
                : `Your turn! Add sentence #${data.sentenceNumber + 1}`}
            </Text>
          </View>
        )}

        <View style={[styles.ctaPill, isMe && styles.ctaPillMe]}>
          <Text style={[styles.ctaText, isMe && styles.ctaTextMe]}>
            {isFinished ? 'View Story' : isMe ? 'Open Story' : 'Continue Story'}
          </Text>
          <FontAwesome
            name="chevron-right"
            size={10}
            color={isMe ? '#fff' : '#FF7296'}
          />
        </View>
      </>
    );
  };

  const renderGuessDrawing = (data: Extract<ChatGameData, { game: 'guess_drawing' }>) => {
    const isRevealed = data.phase === 'revealed';

    return (
      <>
        <View style={styles.badgeRow}>
          <Text style={[styles.badgeText, isMe && styles.badgeTextMe]}>
            🎨 GUESS MY DRAWING
          </Text>
          <Text style={[styles.metaChip, isMe && styles.metaChipMe]}>
            {isRevealed ? '🎉 Revealed' : '🖌️ Challenge'}
          </Text>
        </View>

        <Text style={[styles.mainText, isMe && styles.mainTextMe]}>
          &quot;{data.description}&quot;
        </Text>

        {isRevealed ? (
          <View style={styles.revealGrid}>
            {data.secretTitle ? (
              <Text style={[styles.secretTitleText, isMe && styles.subNoteMe]}>
                Title: {data.secretTitle}
              </Text>
            ) : null}
            <View style={styles.miniCompareRow}>
              <View style={styles.miniCompareCol}>
                <DrawingPreview strokes={data.originalStrokes} size={102} />
                <Text style={[styles.miniCompareLabel, isMe && styles.subNoteMe]}>
                  Original
                </Text>
              </View>
              <View style={styles.miniCompareCol}>
                <DrawingPreview strokes={data.recreatedStrokes || []} size={102} />
                <Text style={[styles.miniCompareLabel, isMe && styles.subNoteMe]}>
                  Recreated
                </Text>
              </View>
            </View>
          </View>
        ) : (
          <View style={[styles.lockedBox, isMe && styles.lockedBoxMe]}>
            <FontAwesome
              name={isMe ? 'paint-brush' : 'lock'}
              size={13}
              color={isMe ? '#ffe4ec' : '#FDE047'}
            />
            <Text style={[styles.lockedText, isMe && styles.subNoteMe]}>
              {isMe
                ? `Your drawing is hidden while ${partnerName} recreates it`
                : 'Original drawing hidden until you recreate it!'}
            </Text>
          </View>
        )}

        <View style={[styles.ctaPill, isMe && styles.ctaPillMe]}>
          <Text style={[styles.ctaText, isMe && styles.ctaTextMe]}>
            {isRevealed
              ? 'Open Reveal & Play Again'
              : isMe
                ? 'View Status'
                : 'Recreate Drawing'}
          </Text>
          <FontAwesome
            name="chevron-right"
            size={10}
            color={isMe ? '#fff' : '#FF7296'}
          />
        </View>
      </>
    );
  };

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      onLongPress={onLongPress}
      activeOpacity={0.85}
    >
      {gameData.game === 'truth_dare' && renderTruthOrDare(gameData)}
      {gameData.game === 'story_builder' && renderStoryBuilder(gameData)}
      {gameData.game === 'guess_drawing' && renderGuessDrawing(gameData)}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    minWidth: 210,
    maxWidth: 250,
    gap: 8,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  badgeText: {
    color: '#FF7296',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
    flexShrink: 1,
  },
  badgeTextMe: {
    color: '#FFE4EC',
  },
  metaChip: {
    color: '#A78BFA',
    fontSize: 10,
    fontWeight: '700',
  },
  metaChipMe: {
    color: '#FFE4EC',
  },
  mainText: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
  },
  mainTextMe: {
    color: '#FFFFFF',
  },
  replyBlock: {
    gap: 4,
  },
  subQuote: {
    color: '#94A3B8',
    fontSize: 11,
    fontStyle: 'italic',
  },
  subQuoteMe: {
    color: 'rgba(255,255,255,0.8)',
  },
  subNote: {
    color: '#94A3B8',
    fontSize: 11,
  },
  subNoteMe: {
    color: 'rgba(255,255,255,0.88)',
  },
  revealGrid: {
    gap: 6,
    marginTop: 2,
  },
  secretTitleText: {
    color: '#FDE047',
    fontSize: 11,
    fontWeight: '700',
  },
  miniCompareRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  miniCompareCol: {
    alignItems: 'center',
    gap: 3,
  },
  miniCompareLabel: {
    color: '#CBD5E1',
    fontSize: 10,
    fontWeight: '600',
  },
  lockedBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  lockedBoxMe: {
    backgroundColor: 'rgba(0,0,0,0.18)',
    borderColor: 'rgba(255,255,255,0.22)',
  },
  lockedText: {
    color: '#CBD5E1',
    fontSize: 11,
    flex: 1,
    lineHeight: 15,
  },
  ctaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 45, 85, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255, 79, 139, 0.45)',
    borderRadius: 12,
    paddingVertical: 7,
    paddingHorizontal: 10,
    marginTop: 2,
  },
  ctaPillMe: {
    backgroundColor: 'rgba(0,0,0,0.22)',
    borderColor: 'rgba(255,255,255,0.3)',
  },
  ctaText: {
    color: '#FF7296',
    fontSize: 11,
    fontWeight: '700',
  },
  ctaTextMe: {
    color: '#FFFFFF',
  },
});
