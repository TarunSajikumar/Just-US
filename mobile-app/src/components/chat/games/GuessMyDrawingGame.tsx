import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  useWindowDimensions,
} from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import { COLORS } from '../../../theme/colors';
import { DrawingCanvas, DrawingPreview } from './DrawingCanvas';
import {
  ChatGameData,
  DRAWING_IDEAS,
  DRAWING_REACTION_TAGS,
  DrawingStroke,
  GuessDrawingRound,
  compactDrawingStrokes,
  createGameId,
} from './gameTypes';

interface GuessMyDrawingGameProps {
  partnerName: string;
  partnerId: string;
  currentUserId: string;
  currentUserName: string;
  activeRound: GuessDrawingRound | null;
  onUpdateRound: (round: GuessDrawingRound | null) => void;
  onSendGameMessage: (msg: string, gameData?: ChatGameData) => void;
  onSocketGameMove: (gameType: string, gameState: any) => void;
  onRecordStreak: () => void;
  onDrawingActiveChange?: (active: boolean) => void;
}

export const GuessMyDrawingGame: React.FC<GuessMyDrawingGameProps> = ({
  partnerName,
  partnerId,
  currentUserId,
  currentUserName,
  activeRound,
  onUpdateRound,
  onSendGameMessage,
  onSocketGameMove,
  onRecordStreak,
  onDrawingActiveChange,
}) => {
  const { width: screenWidth } = useWindowDimensions();
  const canvasSize = Math.min(300, Math.max(230, screenWidth - 84));
  const compareSize = Math.min(144, Math.max(114, Math.floor((screenWidth - 96) / 2)));

  const [creatorStrokes, setCreatorStrokes] = useState<DrawingStroke[]>([]);
  const [description, setDescription] = useState('');
  const [secretTitle, setSecretTitle] = useState('');

  const [recreationStrokes, setRecreationStrokes] = useState<DrawingStroke[]>([]);

  const handleRandomIdea = () => {
    const candidates = DRAWING_IDEAS.filter((idea) => idea !== secretTitle.trim());
    const pool = candidates.length > 0 ? candidates : DRAWING_IDEAS;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    setSecretTitle(chosen);
  };

  const handleSendDrawingChallenge = () => {
    const cleanDesc = description.trim();
    if (creatorStrokes.length === 0 || !cleanDesc) return;

    const compactOriginal = compactDrawingStrokes(creatorStrokes);
    const cleanTitle = secretTitle.trim() || undefined;

    const round: GuessDrawingRound = {
      roundId: createGameId('draw'),
      creatorId: currentUserId,
      creatorName: currentUserName,
      recreatorId: partnerId,
      description: cleanDesc,
      secretTitle: cleanTitle,
      originalStrokes: compactOriginal,
      status: 'waiting_recreation',
      updatedAt: new Date().toISOString(),
    };

    onUpdateRound(round);
    onSocketGameMove('guess_drawing_challenge', { round });
    onSendGameMessage(
      `🎨 Guess My Drawing from ${currentUserName}: "${cleanDesc}" — Recreate it in Games!`,
      {
        game: 'guess_drawing',
        phase: 'challenge',
        roundId: round.roundId,
        creatorId: round.creatorId,
        creatorName: round.creatorName,
        recreatorId: round.recreatorId,
        description: round.description,
        secretTitle: round.secretTitle,
        originalStrokes: round.originalStrokes,
      }
    );

    setCreatorStrokes([]);
    setDescription('');
    setSecretTitle('');
  };

  const handleSubmitRecreation = () => {
    if (!activeRound || activeRound.status !== 'waiting_recreation') return;
    if (recreationStrokes.length === 0) return;

    const compactRecreated = compactDrawingStrokes(recreationStrokes);
    const revealed: GuessDrawingRound = {
      ...activeRound,
      recreatedStrokes: compactRecreated,
      recreatorName: currentUserName,
      status: 'revealed',
      updatedAt: new Date().toISOString(),
    };

    onUpdateRound(revealed);
    onSocketGameMove('guess_drawing_reveal', { round: revealed });
    onSendGameMessage(
      `🎨✨ Guess My Drawing Reveal! ${currentUserName} recreated ${activeRound.creatorName}'s drawing ("${activeRound.description}")!`,
      {
        game: 'guess_drawing',
        phase: 'revealed',
        roundId: revealed.roundId,
        creatorId: revealed.creatorId,
        creatorName: revealed.creatorName,
        recreatorId: revealed.recreatorId,
        recreatorName: currentUserName,
        description: revealed.description,
        secretTitle: revealed.secretTitle,
        originalStrokes: revealed.originalStrokes,
        recreatedStrokes: revealed.recreatedStrokes,
      }
    );
    onRecordStreak();
    setRecreationStrokes([]);
  };

  const handleReactReveal = (tag: string) => {
    if (!activeRound || activeRound.status !== 'revealed') return;
    const updated: GuessDrawingRound = {
      ...activeRound,
      reactionTag: tag,
      updatedAt: new Date().toISOString(),
    };
    onUpdateRound(updated);
    onSocketGameMove('guess_drawing_react', {
      roundId: updated.roundId,
      reactionTag: tag,
      byName: currentUserName,
    });
    onSendGameMessage(`🎨 ${currentUserName} rated the Guess My Drawing reveal: ${tag}`);
  };

  const handleStartNextRound = () => {
    setCreatorStrokes([]);
    setRecreationStrokes([]);
    setDescription('');
    setSecretTitle('');
    onUpdateRound(null);
  };

  // ─── Phase 1: Create Drawing & Describe It ──────────────────────────────────
  if (!activeRound) {
    const canSend = creatorStrokes.length > 0 && description.trim().length > 0;

    return (
      <View style={styles.container}>
        <View style={styles.infoBanner}>
          <Text style={styles.infoBannerTitle}>🎨 Draw It, Then Describe It!</Text>
          <Text style={styles.infoBannerSub}>
            Draw below and describe it in words. Your drawing stays hidden until{' '}
            {partnerName} tries to recreate it!
          </Text>
        </View>

        <View style={styles.ideaRow}>
          <Text style={styles.stepLabel}>1. Make your drawing</Text>
          <TouchableOpacity onPress={handleRandomIdea} style={styles.ideaBtn}>
            <FontAwesome name="lightbulb-o" size={13} color="#FDE047" />
            <Text style={styles.ideaBtnText}>Need an Idea?</Text>
          </TouchableOpacity>
        </View>

        <DrawingCanvas
          strokes={creatorStrokes}
          onChangeStrokes={setCreatorStrokes}
          onDrawingActiveChange={onDrawingActiveChange}
          canvasSize={canvasSize}
          placeholderHint="Sketch anything! Your partner won't see this yet"
        />

        <View style={styles.formSection}>
          <Text style={styles.stepLabel}>2. Describe your drawing for {partnerName}</Text>
          <TextInput
            style={styles.descInput}
            placeholder={`Describe shapes, positions, colors... (e.g. "A happy yellow sun in the top right above a red-roofed house")`}
            placeholderTextColor="#777"
            value={description}
            onChangeText={setDescription}
            multiline
            maxLength={320}
          />

          <TextInput
            style={styles.titleInput}
            placeholder="Optional secret title (revealed after partner draws)..."
            placeholderTextColor="#666"
            value={secretTitle}
            onChangeText={setSecretTitle}
            maxLength={80}
          />

          <TouchableOpacity
            style={[styles.primaryBtn, !canSend && styles.btnDisabled]}
            onPress={handleSendDrawingChallenge}
            disabled={!canSend}
          >
            <FontAwesome name="paper-plane" size={14} color="#fff" />
            <Text style={styles.primaryBtnText}>
              {creatorStrokes.length === 0
                ? 'Draw Something First'
                : !description.trim()
                  ? 'Write a Description First'
                  : `Send Description to ${partnerName}`}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // ─── Phase 2A: Creator Waiting for Partner's Recreation ─────────────────────
  if (
    activeRound.status === 'waiting_recreation' &&
    String(activeRound.creatorId) === String(currentUserId)
  ) {
    return (
      <View style={styles.container}>
        <View style={styles.waitPill}>
          <FontAwesome name="hourglass-half" size={14} color="#FDE047" />
          <Text style={styles.waitPillText}>
            Waiting for {partnerName} to recreate your drawing...
          </Text>
        </View>

        <View style={styles.cardBox}>
          <Text style={styles.cardSubLabel}>Your Secret Original Drawing</Text>
          <DrawingPreview strokes={activeRound.originalStrokes} size={Math.min(220, canvasSize)} />
          <Text style={styles.descriptionQuote}>
            &quot;{activeRound.description}&quot;
          </Text>
          {activeRound.secretTitle ? (
            <Text style={styles.secretTitleTag}>
              Secret Title: {activeRound.secretTitle}
            </Text>
          ) : null}
        </View>

        <View style={styles.rowActions}>
          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() =>
              onSendGameMessage(
                `🎨 Reminder for ${partnerName}: Try recreating my drawing from: "${activeRound.description}"`
              )
            }
          >
            <FontAwesome name="bell" size={12} color="#fff" />
            <Text style={styles.secondaryBtnText}>Ping {partnerName}</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.resetBtn} onPress={handleStartNextRound}>
            <Text style={styles.resetBtnText}>Cancel / Redraw</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // ─── Phase 2B: Partner Recreates from Description ───────────────────────────
  if (activeRound.status === 'waiting_recreation') {
    const canSubmit = recreationStrokes.length > 0;

    return (
      <View style={styles.container}>
        <View style={styles.clueCard}>
          <View style={styles.clueHeader}>
            <Text style={styles.clueBadge}>
              🎨 {activeRound.creatorName}&apos;s Description
            </Text>
            <Text style={styles.lockedTag}>🔒 Original Hidden</Text>
          </View>
          <Text style={styles.clueText}>&quot;{activeRound.description}&quot;</Text>
          <Text style={styles.clueSub}>
            Try to recreate what {activeRound.creatorName} drew! Both drawings reveal side-by-side when you submit.
          </Text>
        </View>

        <DrawingCanvas
          strokes={recreationStrokes}
          onChangeStrokes={setRecreationStrokes}
          onDrawingActiveChange={onDrawingActiveChange}
          canvasSize={canvasSize}
          placeholderHint={`Recreate ${activeRound.creatorName}'s drawing here!`}
        />

        <TouchableOpacity
          style={[styles.primaryBtn, !canSubmit && styles.btnDisabled]}
          onPress={handleSubmitRecreation}
          disabled={!canSubmit}
        >
          <FontAwesome name="magic" size={14} color="#fff" />
          <Text style={styles.primaryBtnText}>
            {canSubmit ? 'Submit Recreation & Reveal!' : 'Draw Your Recreation First'}
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ─── Phase 3: Side-by-Side Reveal! ──────────────────────────────────────────
  return (
    <View style={styles.container}>
      <View style={styles.revealBanner}>
        <Text style={styles.revealTitle}>🎉 Side-by-Side Reveal!</Text>
        {activeRound.secretTitle ? (
          <Text style={styles.revealSecret}>
            Secret Title: &quot;{activeRound.secretTitle}&quot;
          </Text>
        ) : null}
        <Text style={styles.revealDesc}>
          Description: &quot;{activeRound.description}&quot;
        </Text>
      </View>

      <View style={styles.compareRow}>
        <View style={styles.compareCol}>
          <Text style={styles.compareLabel}>
            {String(activeRound.creatorId) === String(currentUserId)
              ? 'Your Original'
              : `${activeRound.creatorName}'s Original`}
          </Text>
          <DrawingPreview
            strokes={activeRound.originalStrokes}
            size={compareSize}
            borderColor="rgba(255, 79, 139, 0.55)"
          />
        </View>

        <View style={styles.compareCol}>
          <Text style={styles.compareLabel}>
            {String(activeRound.recreatorId) === String(currentUserId)
              ? 'Your Recreation'
              : `${activeRound.recreatorName || partnerName}'s Recreation`}
          </Text>
          <DrawingPreview
            strokes={activeRound.recreatedStrokes || []}
            size={compareSize}
            borderColor="rgba(56, 189, 248, 0.55)"
          />
        </View>
      </View>

      {activeRound.reactionTag ? (
        <View style={styles.ratedBadge}>
          <Text style={styles.ratedBadgeText}>Rated: {activeRound.reactionTag}</Text>
        </View>
      ) : null}

      <Text style={styles.reactLabel}>How close was it? Tap to react:</Text>
      <View style={styles.reactionsRow}>
        {DRAWING_REACTION_TAGS.map((tag) => {
          const active = activeRound.reactionTag === tag;
          return (
            <TouchableOpacity
              key={tag}
              style={[styles.reactionChip, active && styles.reactionChipActive]}
              onPress={() => handleReactReveal(tag)}
            >
              <Text style={styles.reactionChipText}>{tag}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <TouchableOpacity style={styles.primaryBtn} onPress={handleStartNextRound}>
        <FontAwesome name="exchange" size={14} color="#fff" />
        <Text style={styles.primaryBtnText}>Swap Roles & Play Again</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignItems: 'center',
    gap: 12,
  },
  infoBanner: {
    width: '100%',
    backgroundColor: 'rgba(56, 189, 248, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.4)',
    borderRadius: 14,
    padding: 12,
    alignItems: 'center',
  },
  infoBannerTitle: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  infoBannerSub: {
    color: '#d4e6f5',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 3,
    lineHeight: 16,
  },
  ideaRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepLabel: {
    color: '#eee',
    fontSize: 13,
    fontWeight: '700',
  },
  ideaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(250, 204, 21, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(250, 204, 21, 0.35)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  ideaBtnText: {
    color: '#FDE047',
    fontSize: 11,
    fontWeight: '700',
  },
  formSection: {
    width: '100%',
    gap: 8,
    marginTop: 4,
  },
  descInput: {
    width: '100%',
    backgroundColor: '#181822',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#303042',
    color: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    minHeight: 70,
    textAlignVertical: 'top',
  },
  titleInput: {
    width: '100%',
    backgroundColor: '#15151E',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#282838',
    color: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 12,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 24,
    marginTop: 2,
    width: '100%',
  },
  primaryBtnText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  btnDisabled: {
    opacity: 0.45,
  },
  waitPill: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(250, 204, 21, 0.13)',
    borderWidth: 1,
    borderColor: 'rgba(250, 204, 21, 0.4)',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
  },
  waitPillText: {
    color: '#FEF08A',
    fontSize: 13,
    fontWeight: '700',
  },
  cardBox: {
    width: '100%',
    backgroundColor: '#181822',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#2E2E3E',
    alignItems: 'center',
    gap: 10,
  },
  cardSubLabel: {
    color: '#aaa',
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  descriptionQuote: {
    color: '#fff',
    fontSize: 14,
    fontStyle: 'italic',
    textAlign: 'center',
    lineHeight: 20,
  },
  secretTitleTag: {
    color: '#FF7296',
    fontSize: 12,
    fontWeight: '700',
  },
  rowActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 45, 85, 0.2)',
    borderWidth: 1,
    borderColor: '#FF2D55',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
  },
  secondaryBtnText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  resetBtn: {
    backgroundColor: '#1C1C28',
    borderWidth: 1,
    borderColor: '#343446',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
  },
  resetBtnText: {
    color: '#ccc',
    fontSize: 12,
    fontWeight: '600',
  },
  clueCard: {
    width: '100%',
    backgroundColor: 'rgba(255, 45, 85, 0.12)',
    borderWidth: 1.2,
    borderColor: '#FF2D55',
    borderRadius: 16,
    padding: 14,
    gap: 6,
  },
  clueHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  clueBadge: {
    color: '#FF7296',
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  lockedTag: {
    color: '#FDE047',
    fontSize: 11,
    fontWeight: '700',
  },
  clueText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 22,
  },
  clueSub: {
    color: '#d4d4df',
    fontSize: 11,
  },
  revealBanner: {
    width: '100%',
    backgroundColor: 'rgba(34, 197, 94, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.45)',
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
    gap: 4,
  },
  revealTitle: {
    color: '#4ADE80',
    fontSize: 15,
    fontWeight: '800',
  },
  revealSecret: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  revealDesc: {
    color: '#d4d4df',
    fontSize: 12,
    fontStyle: 'italic',
    textAlign: 'center',
  },
  compareRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'flex-start',
    gap: 10,
  },
  compareCol: {
    alignItems: 'center',
    gap: 6,
  },
  compareLabel: {
    color: '#ddd',
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
  ratedBadge: {
    backgroundColor: 'rgba(255, 79, 139, 0.2)',
    borderWidth: 1,
    borderColor: COLORS.primary,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  ratedBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  reactLabel: {
    color: '#aaa',
    fontSize: 12,
    fontWeight: '600',
  },
  reactionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  reactionChip: {
    backgroundColor: '#1B1B26',
    borderWidth: 1,
    borderColor: '#323244',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  reactionChipActive: {
    backgroundColor: 'rgba(255, 45, 85, 0.25)',
    borderColor: '#FF2D55',
  },
  reactionChipText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
});
