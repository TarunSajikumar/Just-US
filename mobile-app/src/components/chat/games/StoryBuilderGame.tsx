import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
} from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import { COLORS } from '../../../theme/colors';
import {
  ChatGameData,
  STORY_GENRES,
  STORY_STARTERS,
  StoryBuilderSession,
  StoryGenre,
  StorySentence,
  createGameId,
} from './gameTypes';

interface StoryBuilderGameProps {
  partnerName: string;
  partnerId: string;
  currentUserId: string;
  currentUserName: string;
  session: StoryBuilderSession | null;
  onUpdateSession: (session: StoryBuilderSession | null) => void;
  onSendGameMessage: (msg: string, gameData?: ChatGameData) => void;
  onSocketGameMove: (gameType: string, gameState: any) => void;
  onRecordStreak: () => void;
}

const LENGTH_OPTIONS: { label: string; value: number | null }[] = [
  { label: '6 Turns', value: 6 },
  { label: '10 Turns', value: 10 },
  { label: 'Endless ∞', value: null },
];

const cleanSingleSentence = (raw: string) => raw.replace(/[\r\n]+/g, ' ');

const looksLikeMultipleSentences = (text: string): boolean => {
  const trimmed = text.trim();
  if (!trimmed) return false;
  // Detect clear end punctuation followed by whitespace and a new capitalized word/quote
  return /[^.][.!?]["']?\s+[A-Z"']/.test(trimmed);
};

export const StoryBuilderGame: React.FC<StoryBuilderGameProps> = ({
  partnerName,
  partnerId,
  currentUserId,
  currentUserName,
  session,
  onUpdateSession,
  onSendGameMessage,
  onSocketGameMove,
  onRecordStreak,
}) => {
  const [selectedGenre, setSelectedGenre] = useState<StoryGenre>('Comedy');
  const [targetTurns, setTargetTurns] = useState<number | null>(8);
  const [draftSentence, setDraftSentence] = useState('');
  const [showParagraphView, setShowParagraphView] = useState(false);

  const isMyTurn = useMemo(() => {
    if (!session || session.status !== 'playing') return false;
    return String(session.turnUserId) === String(currentUserId);
  }, [session, currentUserId]);

  const multiSentenceHint = looksLikeMultipleSentences(draftSentence);

  const handleUseStarter = () => {
    const starters = STORY_STARTERS[selectedGenre] || STORY_STARTERS.Freestyle;
    const candidates = starters.filter((s) => s !== draftSentence.trim());
    const chosen = (candidates.length > 0 ? candidates : starters)[
      Math.floor(Math.random() * (candidates.length > 0 ? candidates.length : starters.length))
    ];
    setDraftSentence(chosen);
  };

  const handleStartStory = () => {
    const text = draftSentence.trim();
    if (!text) return;

    const firstSentence: StorySentence = {
      id: createGameId('sent'),
      authorId: currentUserId,
      authorName: currentUserName,
      text,
      createdAt: new Date().toISOString(),
    };

    const nextSession: StoryBuilderSession = {
      storyId: createGameId('story'),
      genre: selectedGenre,
      sentences: [firstSentence],
      turnUserId: partnerId,
      startedBy: currentUserId,
      targetSentences: targetTurns,
      status: 'playing',
      updatedAt: new Date().toISOString(),
    };

    onUpdateSession(nextSession);
    onSocketGameMove('story_builder_turn', { session: nextSession });
    onSendGameMessage(
      `📖 Story Builder (${selectedGenre}) — Sentence #1 by ${currentUserName}: "${text}"`,
      {
        game: 'story_builder',
        phase: 'started',
        storyId: nextSession.storyId,
        genre: selectedGenre,
        latestSentence: text,
        sentenceNumber: 1,
        sentences: nextSession.sentences,
        turnUserId: partnerId,
        targetSentences: targetTurns,
        authorName: currentUserName,
      }
    );
    setDraftSentence('');
  };

  const handleAddSentence = () => {
    if (!session || session.status !== 'playing' || !isMyTurn) return;
    const text = draftSentence.trim();
    if (!text) return;

    const newSentence: StorySentence = {
      id: createGameId('sent'),
      authorId: currentUserId,
      authorName: currentUserName,
      text,
      createdAt: new Date().toISOString(),
    };

    const nextSentences = [...session.sentences, newSentence];
    const reachedLimit =
      typeof session.targetSentences === 'number' &&
      nextSentences.length >= session.targetSentences;

    const nextSession: StoryBuilderSession = {
      ...session,
      sentences: nextSentences,
      turnUserId: reachedLimit ? '' : partnerId,
      status: reachedLimit ? 'finished' : 'playing',
      updatedAt: new Date().toISOString(),
    };

    onUpdateSession(nextSession);

    if (reachedLimit) {
      const compiledStory = nextSentences.map((s) => s.text).join(' ');
      onSocketGameMove('story_builder_finish', { session: nextSession });
      onSendGameMessage(
        `📖✨ Story Complete (${session.genre} • ${nextSentences.length} sentences)!\n\n"${compiledStory}"`,
        {
          game: 'story_builder',
          phase: 'finished',
          storyId: nextSession.storyId,
          genre: session.genre,
          latestSentence: text,
          sentenceNumber: nextSentences.length,
          sentences: nextSentences,
          turnUserId: '',
          targetSentences: session.targetSentences,
          authorName: currentUserName,
        }
      );
      onRecordStreak();
    } else {
      onSocketGameMove('story_builder_turn', { session: nextSession });
      onSendGameMessage(
        `📖 Story Builder — Sentence #${nextSentences.length} by ${currentUserName}: "${text}"`,
        {
          game: 'story_builder',
          phase: 'turn',
          storyId: nextSession.storyId,
          genre: session.genre,
          latestSentence: text,
          sentenceNumber: nextSentences.length,
          sentences: nextSentences,
          turnUserId: partnerId,
          targetSentences: session.targetSentences,
          authorName: currentUserName,
        }
      );
      if (nextSentences.length >= 2) {
        onRecordStreak();
      }
    }

    setDraftSentence('');
  };

  const handleFinishEarly = () => {
    if (!session || session.sentences.length < 2) return;
    const finished: StoryBuilderSession = {
      ...session,
      turnUserId: '',
      status: 'finished',
      updatedAt: new Date().toISOString(),
    };
    const compiledStory = finished.sentences.map((s) => s.text).join(' ');

    onUpdateSession(finished);
    onSocketGameMove('story_builder_finish', { session: finished });
    onSendGameMessage(
      `📖✨ Story Complete (${session.genre} • ${finished.sentences.length} sentences)!\n\n"${compiledStory}"`,
      {
        game: 'story_builder',
        phase: 'finished',
        storyId: finished.storyId,
        genre: session.genre,
        latestSentence: finished.sentences[finished.sentences.length - 1]?.text || '',
        sentenceNumber: finished.sentences.length,
        sentences: finished.sentences,
        turnUserId: '',
        targetSentences: finished.targetSentences,
        authorName: currentUserName,
      }
    );
    onRecordStreak();
  };

  const handleReset = () => {
    setDraftSentence('');
    onUpdateSession(null);
  };

  // ─── Setup / Start New Story ───────────────────────────────────────────────
  if (!session) {
    return (
      <View style={styles.container}>
        <View style={styles.infoBanner}>
          <Text style={styles.infoBannerTitle}>📖 One Sentence at a Time</Text>
          <Text style={styles.infoBannerSub}>
            Start the story with 1 sentence. {partnerName} adds the next, taking turns!
          </Text>
        </View>

        <Text style={styles.label}>Pick a Genre:</Text>
        <View style={styles.chipsWrap}>
          {STORY_GENRES.map((g) => {
            const active = selectedGenre === g.id;
            return (
              <TouchableOpacity
                key={g.id}
                onPress={() => setSelectedGenre(g.id)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {g.emoji} {g.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={styles.label}>Story Length:</Text>
        <View style={styles.chipsWrap}>
          {LENGTH_OPTIONS.map((opt) => {
            const active = targetTurns === opt.value;
            return (
              <TouchableOpacity
                key={opt.label}
                onPress={() => setTargetTurns(opt.value)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.composerCard}>
          <View style={styles.composerHeader}>
            <Text style={styles.composerLabel}>Opening Sentence (#1)</Text>
            <TouchableOpacity onPress={handleUseStarter} style={styles.inspireBtn}>
              <FontAwesome name="lightbulb-o" size={13} color="#FDE047" />
              <Text style={styles.inspireText}>Inspire Me</Text>
            </TouchableOpacity>
          </View>

          <TextInput
            style={styles.sentenceInput}
            placeholder="Write the first sentence of your story..."
            placeholderTextColor="#777"
            value={draftSentence}
            onChangeText={(val) => setDraftSentence(cleanSingleSentence(val))}
            multiline
            maxLength={220}
          />

          <View style={styles.counterRow}>
            <Text style={styles.hintText}>
              {multiSentenceHint
                ? '💡 Tip: Keep it to 1 sentence so your partner can jump in!'
                : 'One sentence per turn'}
            </Text>
            <Text style={styles.counterText}>{draftSentence.length}/220</Text>
          </View>

          <TouchableOpacity
            style={[styles.primaryBtn, !draftSentence.trim() && styles.btnDisabled]}
            onPress={handleStartStory}
            disabled={!draftSentence.trim()}
          >
            <FontAwesome name="book" size={14} color="#fff" />
            <Text style={styles.primaryBtnText}>Start Story & Send Turn</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // ─── Active or Finished Story ──────────────────────────────────────────────
  const isFinished = session.status === 'finished';
  const progressText = session.targetSentences
    ? `${session.sentences.length} / ${session.targetSentences} sentences`
    : `${session.sentences.length} sentence${session.sentences.length === 1 ? '' : 's'}`;

  return (
    <View style={styles.container}>
      {/* Status Pill */}
      <View
        style={[
          styles.turnPill,
          isFinished
            ? styles.turnPillDone
            : isMyTurn
              ? styles.turnPillActive
              : styles.turnPillWaiting,
        ]}
      >
        <Text style={styles.turnPillText}>
          {isFinished
            ? `✨ Story Complete! (${session.genre} • ${session.sentences.length} sentences)`
            : isMyTurn
              ? `✍️ Your Turn! Write sentence #${session.sentences.length + 1}`
              : `⏳ Waiting for ${partnerName} to write sentence #${session.sentences.length + 1}...`}
        </Text>
      </View>

      {/* Story Meta & View Toggle */}
      <View style={styles.storyToolbar}>
        <Text style={styles.storyMeta}>
          {session.genre} • {progressText}
        </Text>
        <TouchableOpacity
          onPress={() => setShowParagraphView((p) => !p)}
          style={styles.viewToggleBtn}
        >
          <FontAwesome
            name={showParagraphView ? 'list' : 'align-left'}
            size={11}
            color="#ddd"
          />
          <Text style={styles.viewToggleText}>
            {showParagraphView ? 'Turn Cards' : 'Read Together'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Story Content */}
      {showParagraphView || isFinished ? (
        <View style={styles.storybookCard}>
          <Text style={styles.storybookHeading}>📖 Our {session.genre} Story</Text>
          <Text style={styles.storybookProse}>
            {session.sentences.map((s) => s.text).join(' ')}
          </Text>
          {isFinished && <Text style={styles.theEndText}>— The End ✨ —</Text>}
        </View>
      ) : null}

      {(!showParagraphView || isFinished) && (
        <View style={styles.sentencesList}>
          {session.sentences.map((sent, idx) => {
            const isMine = String(sent.authorId) === String(currentUserId);
            return (
              <View
                key={sent.id}
                style={[
                  styles.sentenceRow,
                  isMine ? styles.mySentenceRow : styles.partnerSentenceRow,
                ]}
              >
                <View style={styles.sentenceHeader}>
                  <Text
                    style={[
                      styles.sentenceAuthor,
                      { color: isMine ? '#FF7296' : '#7DD3FC' },
                    ]}
                  >
                    #{idx + 1} • {isMine ? 'You' : sent.authorName || partnerName}
                  </Text>
                </View>
                <Text style={styles.sentenceBody}>{sent.text}</Text>
              </View>
            );
          })}
        </View>
      )}

      {/* Turn Composer */}
      {!isFinished && isMyTurn && (
        <View style={styles.composerCard}>
          <Text style={styles.composerLabel}>
            Continue the story (Sentence #{session.sentences.length + 1}):
          </Text>
          <TextInput
            style={styles.sentenceInput}
            placeholder="Add one sentence to keep the story going..."
            placeholderTextColor="#777"
            value={draftSentence}
            onChangeText={(val) => setDraftSentence(cleanSingleSentence(val))}
            multiline
            maxLength={220}
          />
          <View style={styles.counterRow}>
            <Text style={styles.hintText}>
              {multiSentenceHint
                ? '💡 Try keeping it to just 1 sentence!'
                : 'Your turn • 1 sentence'}
            </Text>
            <Text style={styles.counterText}>{draftSentence.length}/220</Text>
          </View>

          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={[styles.primaryBtn, { flex: 1 }, !draftSentence.trim() && styles.btnDisabled]}
              onPress={handleAddSentence}
              disabled={!draftSentence.trim()}
            >
              <FontAwesome name="paper-plane" size={13} color="#fff" />
              <Text style={styles.primaryBtnText}>Send Sentence</Text>
            </TouchableOpacity>

            {session.sentences.length >= 2 && (
              <TouchableOpacity style={styles.finishBtn} onPress={handleFinishEarly}>
                <Text style={styles.finishBtnText}>End Story ✨</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

      {/* Waiting Controls */}
      {!isFinished && !isMyTurn && (
        <View style={styles.waitingActionsRow}>
          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() =>
              onSendGameMessage(
                `📖 Hey ${partnerName}, it's your turn in Story Builder (#${session.sentences.length + 1})! ✍️`
              )
            }
          >
            <FontAwesome name="bell" size={12} color="#fff" />
            <Text style={styles.secondaryBtnText}>Nudge {partnerName}</Text>
          </TouchableOpacity>

          {session.sentences.length >= 2 && (
            <TouchableOpacity style={styles.finishBtn} onPress={handleFinishEarly}>
              <Text style={styles.finishBtnText}>Finish Story ✨</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* New Story Button */}
      <TouchableOpacity style={styles.newStoryBtn} onPress={handleReset}>
        <FontAwesome name="refresh" size={13} color="#ccc" />
        <Text style={styles.newStoryBtnText}>
          {isFinished ? 'Start a New Story ✨' : 'Reset / Start Fresh'}
        </Text>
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
    backgroundColor: 'rgba(139, 92, 246, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.4)',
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
    color: '#d4d4e0',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 3,
  },
  label: {
    color: '#ccc',
    fontSize: 12,
    fontWeight: '700',
    alignSelf: 'flex-start',
  },
  chipsWrap: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    backgroundColor: '#191924',
    borderWidth: 1,
    borderColor: '#2E2E3E',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  chipActive: {
    backgroundColor: 'rgba(255, 79, 139, 0.22)',
    borderColor: COLORS.primary,
  },
  chipText: {
    color: '#aaa',
    fontSize: 12,
    fontWeight: '600',
  },
  chipTextActive: {
    color: '#fff',
  },
  composerCard: {
    width: '100%',
    backgroundColor: '#191924',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#2E2E3E',
    gap: 8,
  },
  composerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  composerLabel: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  inspireBtn: {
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
  inspireText: {
    color: '#FDE047',
    fontSize: 11,
    fontWeight: '700',
  },
  sentenceInput: {
    width: '100%',
    backgroundColor: '#111118',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#303040',
    color: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    minHeight: 70,
    textAlignVertical: 'top',
  },
  counterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  hintText: {
    color: '#999',
    fontSize: 11,
    flex: 1,
  },
  counterText: {
    color: '#888',
    fontSize: 11,
    fontWeight: '600',
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 22,
    marginTop: 4,
  },
  primaryBtnText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  btnDisabled: {
    opacity: 0.45,
  },
  turnPill: {
    width: '100%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
  },
  turnPillActive: {
    backgroundColor: 'rgba(255, 45, 85, 0.22)',
    borderWidth: 1,
    borderColor: '#FF2D55',
  },
  turnPillWaiting: {
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  turnPillDone: {
    backgroundColor: 'rgba(34, 197, 94, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.45)',
  },
  turnPillText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  storyToolbar: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  storyMeta: {
    color: '#aaa',
    fontSize: 12,
    fontWeight: '600',
  },
  viewToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#1E1E2A',
    borderWidth: 1,
    borderColor: '#333344',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  viewToggleText: {
    color: '#ddd',
    fontSize: 11,
    fontWeight: '600',
  },
  storybookCard: {
    width: '100%',
    backgroundColor: '#171722',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 79, 139, 0.3)',
    gap: 8,
  },
  storybookHeading: {
    color: '#FF7296',
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  storybookProse: {
    color: '#F8FAFC',
    fontSize: 15,
    lineHeight: 23,
  },
  theEndText: {
    color: '#FDE047',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 4,
  },
  sentencesList: {
    width: '100%',
    gap: 8,
  },
  sentenceRow: {
    borderRadius: 14,
    padding: 12,
    borderLeftWidth: 3,
    backgroundColor: '#161620',
  },
  mySentenceRow: {
    borderLeftColor: '#FF2D55',
  },
  partnerSentenceRow: {
    borderLeftColor: '#38BDF8',
  },
  sentenceHeader: {
    marginBottom: 4,
  },
  sentenceAuthor: {
    fontSize: 11,
    fontWeight: '700',
  },
  sentenceBody: {
    color: '#fff',
    fontSize: 14,
    lineHeight: 20,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  waitingActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 45, 85, 0.22)',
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
  finishBtn: {
    backgroundColor: 'rgba(34, 197, 94, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.5)',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
  },
  finishBtnText: {
    color: '#4ADE80',
    fontSize: 12,
    fontWeight: '700',
  },
  newStoryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#1C1C28',
    borderWidth: 1,
    borderColor: '#323244',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 18,
    marginTop: 4,
  },
  newStoryBtnText: {
    color: '#ddd',
    fontSize: 12,
    fontWeight: '600',
  },
});
