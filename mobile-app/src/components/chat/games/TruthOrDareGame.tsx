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
  LIGHT_DARE_PROMPTS,
  LIGHT_TRUTH_PROMPTS,
  TruthOrDareCategory,
  TruthOrDareRound,
  createGameId,
} from './gameTypes';

interface TruthOrDareGameProps {
  partnerName: string;
  partnerId: string;
  currentUserId: string;
  currentUserName: string;
  activeRound: TruthOrDareRound | null;
  stats: { truths: number; dares: number };
  onUpdateRound: (round: TruthOrDareRound | null, nextStats?: { truths: number; dares: number }) => void;
  onSendGameMessage: (msg: string, gameData?: ChatGameData) => void;
  onSocketGameMove: (gameType: string, gameState: any) => void;
  onRecordStreak: () => void;
}

const CATEGORIES: { id: TruthOrDareCategory; label: string }[] = [
  { id: 'mix', label: '🎲 Mix' },
  { id: 'silly', label: '😄 Silly' },
  { id: 'playful', label: '🎯 Playful' },
  { id: 'sweet', label: '💕 Sweet' },
];

const QUICK_REPLIES = ['Done! ✅', 'Check chat 👀', 'Haha no way 😂'];

export const TruthOrDareGame: React.FC<TruthOrDareGameProps> = ({
  partnerName,
  currentUserId,
  currentUserName,
  activeRound,
  stats,
  onUpdateRound,
  onSendGameMessage,
  onSocketGameMove,
  onRecordStreak,
}) => {
  const [category, setCategory] = useState<TruthOrDareCategory>('mix');
  const [draftMode, setDraftMode] = useState<'Truth' | 'Dare' | null>(null);
  const [draftPrompt, setDraftPrompt] = useState('');
  const [replyText, setReplyText] = useState('');

  const pickRandomPrompt = (mode: 'Truth' | 'Dare', cat: TruthOrDareCategory = category) => {
    const source = mode === 'Truth' ? LIGHT_TRUTH_PROMPTS : LIGHT_DARE_PROMPTS;
    const filtered = cat === 'mix' ? source : source.filter((item) => item.category === cat);
    const pool = filtered.length > 0 ? filtered : source;
    const candidates = pool.filter((item) => item.text !== draftPrompt);
    const chosen = (candidates.length > 0 ? candidates : pool)[
      Math.floor(Math.random() * (candidates.length > 0 ? candidates.length : pool.length))
    ];
    setDraftMode(mode);
    setDraftPrompt(chosen.text);
  };

  const incomingForMe = useMemo(() => {
    if (!activeRound) return null;
    if (activeRound.status === 'completed') return null;
    if (String(activeRound.askedBy) === String(currentUserId)) return null;
    return activeRound;
  }, [activeRound, currentUserId]);

  const waitingForPartner = useMemo(() => {
    if (!activeRound) return null;
    if (activeRound.status === 'completed') return null;
    if (String(activeRound.askedBy) !== String(currentUserId)) return null;
    return activeRound;
  }, [activeRound, currentUserId]);

  const handleSendChallenge = () => {
    const trimmed = draftPrompt.trim();
    if (!draftMode || !trimmed) return;

    const round: TruthOrDareRound = {
      roundId: createGameId('td'),
      mode: draftMode,
      category,
      prompt: trimmed,
      askedBy: currentUserId,
      askedByName: currentUserName,
      status: 'waiting_reply',
      updatedAt: new Date().toISOString(),
    };

    onUpdateRound(round);
    onSocketGameMove('truth_dare_ask', { round });
    onSendGameMessage(
      `${draftMode === 'Truth' ? '✨' : '🎯'} ${draftMode} (Light & Fun) for ${partnerName}: "${trimmed}"`,
      {
        game: 'truth_dare',
        phase: 'ask',
        roundId: round.roundId,
        mode: draftMode,
        category,
        prompt: trimmed,
        actorId: currentUserId,
        actorName: currentUserName,
      }
    );
    setDraftPrompt('');
    setDraftMode(null);
  };

  const handleSendSpinChallenge = () => {
    const round: TruthOrDareRound = {
      roundId: createGameId('td'),
      mode: 'Spin',
      category,
      prompt: '',
      askedBy: currentUserId,
      askedByName: currentUserName,
      status: 'waiting_choice',
      updatedAt: new Date().toISOString(),
    };

    onUpdateRound(round);
    onSocketGameMove('truth_dare_choice', { round });
    onSendGameMessage(
      `🎲 ${currentUserName} challenged ${partnerName}: Truth or Dare? Pick one!`,
      {
        game: 'truth_dare',
        phase: 'choice',
        roundId: round.roundId,
        mode: 'Spin',
        category,
        actorId: currentUserId,
        actorName: currentUserName,
      }
    );
  };

  const handlePartnerChooseSpin = (choice: 'Truth' | 'Dare') => {
    if (!incomingForMe) return;
    const source = choice === 'Truth' ? LIGHT_TRUTH_PROMPTS : LIGHT_DARE_PROMPTS;
    const cat = incomingForMe.category || 'mix';
    const filtered = cat === 'mix' ? source : source.filter((p) => p.category === cat);
    const pool = filtered.length > 0 ? filtered : source;
    const chosen = pool[Math.floor(Math.random() * pool.length)];

    const nextRound: TruthOrDareRound = {
      ...incomingForMe,
      mode: choice,
      prompt: chosen.text,
      status: 'waiting_reply',
      updatedAt: new Date().toISOString(),
    };

    onUpdateRound(nextRound);
    onSocketGameMove('truth_dare_ask', { round: nextRound });
  };

  const handleSendReply = (overrideText?: string) => {
    if (!incomingForMe || incomingForMe.status !== 'waiting_reply') return;
    const finalReply = (overrideText ?? replyText).trim();
    if (!finalReply) return;

    const nextStats = {
      truths: stats.truths + (incomingForMe.mode === 'Truth' ? 1 : 0),
      dares: stats.dares + (incomingForMe.mode === 'Dare' ? 1 : 0),
    };

    const completed: TruthOrDareRound = {
      ...incomingForMe,
      reply: finalReply,
      answeredBy: currentUserId,
      answeredByName: currentUserName,
      status: 'completed',
      updatedAt: new Date().toISOString(),
    };

    onUpdateRound(completed, nextStats);
    onSocketGameMove('truth_dare_answer', { round: completed, stats: nextStats });
    onSendGameMessage(
      `💬 ${currentUserName}'s ${incomingForMe.mode} Reply ("${incomingForMe.prompt}"): ${finalReply}`,
      {
        game: 'truth_dare',
        phase: 'answer',
        roundId: completed.roundId,
        mode: completed.mode,
        prompt: completed.prompt,
        reply: finalReply,
        actorId: currentUserId,
        actorName: currentUserName,
      }
    );
    onRecordStreak();
    setReplyText('');
  };

  return (
    <View style={styles.container}>
      {/* Light & Fun Header Pill */}
      <View style={styles.vibeBanner}>
        <Text style={styles.vibeTitle}>✨ Light & Fun Mode</Text>
        <Text style={styles.vibeSub}>
          Playful prompts, zero awkwardness • Truths: {stats.truths} • Dares: {stats.dares}
        </Text>
      </View>

      {/* Completed Round Banner */}
      {activeRound?.status === 'completed' && activeRound.reply && (
        <View style={styles.completedToast}>
          <Text style={styles.completedTitle}>
            🎉 {activeRound.answeredByName || partnerName} completed a {activeRound.mode}!
          </Text>
          <Text style={styles.completedPrompt} numberOfLines={2}>
            &quot;{activeRound.prompt}&quot;
          </Text>
          <Text style={styles.completedReply}>➔ {activeRound.reply}</Text>
        </View>
      )}

      {/* Incoming Spin Choice from Partner */}
      {incomingForMe && incomingForMe.status === 'waiting_choice' && (
        <View style={styles.incomingBox}>
          <Text style={styles.incomingBadge}>
            🎲 {incomingForMe.askedByName} asks: Truth or Dare?
          </Text>
          <Text style={styles.incomingHint}>
            Pick one to reveal your light & fun prompt!
          </Text>
          <View style={styles.choiceRow}>
            <TouchableOpacity
              style={[styles.choiceBtn, styles.truthBtn]}
              onPress={() => handlePartnerChooseSpin('Truth')}
            >
              <Text style={styles.choiceBtnText}>✨ Truth</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.choiceBtn, styles.dareBtn]}
              onPress={() => handlePartnerChooseSpin('Dare')}
            >
              <Text style={styles.choiceBtnText}>🎯 Dare</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Incoming Prompt to Answer */}
      {incomingForMe && incomingForMe.status === 'waiting_reply' && (
        <View style={styles.incomingBox}>
          <Text style={styles.incomingBadge}>
            {incomingForMe.mode === 'Truth' ? '✨' : '🎯'} {incomingForMe.askedByName} sent a{' '}
            {incomingForMe.mode}!
          </Text>
          <Text style={styles.incomingQuestion}>&quot;{incomingForMe.prompt}&quot;</Text>

          <View style={styles.quickReplyRow}>
            {QUICK_REPLIES.map((qr) => (
              <TouchableOpacity
                key={qr}
                style={styles.quickReplyChip}
                onPress={() => handleSendReply(qr)}
              >
                <Text style={styles.quickReplyText}>{qr}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <TextInput
            style={styles.input}
            placeholder="Write your fun reply..."
            placeholderTextColor="#777"
            value={replyText}
            onChangeText={setReplyText}
            maxLength={240}
          />
          <TouchableOpacity
            style={[styles.primaryBtn, !replyText.trim() && styles.btnDisabled]}
            onPress={() => handleSendReply()}
            disabled={!replyText.trim()}
          >
            <FontAwesome name="paper-plane" size={13} color="#fff" />
            <Text style={styles.primaryBtnText}>
              Send Reply to {incomingForMe.askedByName}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Waiting for Partner Notice */}
      {waitingForPartner && (
        <View style={styles.waitingBox}>
          <FontAwesome name="hourglass-half" size={18} color="#FF7296" />
          <View style={{ flex: 1 }}>
            <Text style={styles.waitingTitle}>
              Waiting for {partnerName}...
            </Text>
            <Text style={styles.waitingSub} numberOfLines={2}>
              {waitingForPartner.status === 'waiting_choice'
                ? 'Sent a Truth or Dare spin! Waiting for their pick.'
                : `${waitingForPartner.mode}: "${waitingForPartner.prompt}"`}
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => onUpdateRound(null)}
            style={styles.clearWaitBtn}
          >
            <Text style={styles.clearWaitText}>New</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Category Filter */}
      <Text style={styles.sectionLabel}>Pick a vibe for {partnerName}:</Text>
      <View style={styles.categoryRow}>
        {CATEGORIES.map((c) => {
          const active = category === c.id;
          return (
            <TouchableOpacity
              key={c.id}
              onPress={() => setCategory(c.id)}
              style={[styles.categoryChip, active && styles.categoryChipActive]}
            >
              <Text style={[styles.categoryText, active && styles.categoryTextActive]}>
                {c.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Truth / Dare Pickers */}
      <View style={styles.choiceRow}>
        <TouchableOpacity
          style={[
            styles.choiceBtn,
            styles.truthBtn,
            draftMode === 'Truth' && styles.choiceBtnSelected,
          ]}
          onPress={() => pickRandomPrompt('Truth')}
        >
          <Text style={styles.choiceBtnText}>✨ Truth</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.choiceBtn,
            styles.dareBtn,
            draftMode === 'Dare' && styles.choiceBtnSelected,
          ]}
          onPress={() => pickRandomPrompt('Dare')}
        >
          <Text style={styles.choiceBtnText}>🎯 Dare</Text>
        </TouchableOpacity>
      </View>

      {/* Let Partner Choose Spin Button */}
      <TouchableOpacity style={styles.spinBtn} onPress={handleSendSpinChallenge}>
        <FontAwesome name="random" size={14} color="#E9D5FF" />
        <Text style={styles.spinBtnText}>
          Let {partnerName} Pick: Truth or Dare?
        </Text>
      </TouchableOpacity>

      {/* Prompt Preview & Custom Editor */}
      {draftMode && (
        <View style={styles.promptCard}>
          <View style={styles.promptCardHeader}>
            <Text style={styles.promptBadge}>
              {draftMode === 'Truth' ? '✨ TRUTH' : '🎯 DARE'} FOR {partnerName.toUpperCase()}
            </Text>
            <TouchableOpacity
              onPress={() => pickRandomPrompt(draftMode)}
              style={styles.shuffleBtn}
            >
              <FontAwesome name="refresh" size={12} color="#fff" />
              <Text style={styles.shuffleBtnText}>Shuffle</Text>
            </TouchableOpacity>
          </View>

          <TextInput
            style={styles.promptEditor}
            value={draftPrompt}
            onChangeText={setDraftPrompt}
            multiline
            placeholder={`Write or edit a light ${draftMode.toLowerCase()}...`}
            placeholderTextColor="#777"
            maxLength={220}
          />

          <TouchableOpacity
            style={[styles.primaryBtn, !draftPrompt.trim() && styles.btnDisabled]}
            onPress={handleSendChallenge}
            disabled={!draftPrompt.trim()}
          >
            <FontAwesome name="paper-plane" size={13} color="#fff" />
            <Text style={styles.primaryBtnText}>Send {draftMode} in Chat</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignItems: 'center',
    gap: 12,
  },
  vibeBanner: {
    width: '100%',
    backgroundColor: 'rgba(255, 45, 85, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 45, 85, 0.35)',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: 'center',
  },
  vibeTitle: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  vibeSub: {
    color: '#ccc',
    fontSize: 11,
    marginTop: 2,
  },
  completedToast: {
    width: '100%',
    backgroundColor: 'rgba(34, 197, 94, 0.13)',
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.4)',
    borderRadius: 14,
    padding: 12,
    gap: 4,
  },
  completedTitle: {
    color: '#4ADE80',
    fontSize: 12,
    fontWeight: '700',
  },
  completedPrompt: {
    color: '#bbb',
    fontSize: 11,
    fontStyle: 'italic',
  },
  completedReply: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
  incomingBox: {
    width: '100%',
    backgroundColor: 'rgba(255, 45, 85, 0.14)',
    borderWidth: 1.2,
    borderColor: '#FF2D55',
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
    gap: 10,
  },
  incomingBadge: {
    color: '#FF7296',
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    textAlign: 'center',
  },
  incomingHint: {
    color: '#ddd',
    fontSize: 12,
    textAlign: 'center',
  },
  incomingQuestion: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 22,
  },
  quickReplyRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
  },
  quickReplyChip: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  quickReplyText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '600',
  },
  waitingBox: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#191924',
    borderWidth: 1,
    borderColor: '#2E2E3E',
    borderRadius: 14,
    padding: 12,
  },
  waitingTitle: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  waitingSub: {
    color: '#aaa',
    fontSize: 11,
    marginTop: 2,
  },
  clearWaitBtn: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  clearWaitText: {
    color: '#ddd',
    fontSize: 11,
    fontWeight: '600',
  },
  sectionLabel: {
    color: '#ddd',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 4,
  },
  categoryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  categoryChip: {
    backgroundColor: '#181822',
    borderWidth: 1,
    borderColor: '#2C2C3A',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  categoryChipActive: {
    backgroundColor: 'rgba(255, 79, 139, 0.22)',
    borderColor: COLORS.primary,
  },
  categoryText: {
    color: '#aaa',
    fontSize: 12,
    fontWeight: '600',
  },
  categoryTextActive: {
    color: '#fff',
  },
  choiceRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
    justifyContent: 'center',
  },
  choiceBtn: {
    flex: 1,
    maxWidth: 150,
    paddingVertical: 13,
    borderRadius: 24,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  truthBtn: {
    backgroundColor: '#FF2A55',
  },
  dareBtn: {
    backgroundColor: '#8B5CF6',
  },
  choiceBtnSelected: {
    borderColor: '#FFFFFF',
  },
  choiceBtnText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '800',
  },
  spinBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(139, 92, 246, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.5)',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  spinBtnText: {
    color: '#E9D5FF',
    fontSize: 12,
    fontWeight: '700',
  },
  promptCard: {
    width: '100%',
    backgroundColor: '#191924',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#303040',
    gap: 10,
    alignItems: 'center',
  },
  promptCardHeader: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  promptBadge: {
    color: COLORS.primary,
    fontSize: 11,
    fontWeight: '800',
  },
  shuffleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#252534',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  shuffleBtnText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '600',
  },
  promptEditor: {
    width: '100%',
    backgroundColor: '#12121A',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2D2D3D',
    color: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    minHeight: 68,
    textAlignVertical: 'top',
  },
  input: {
    width: '100%',
    backgroundColor: '#181822',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#333',
    color: '#fff',
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 22,
  },
  primaryBtnText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  btnDisabled: {
    opacity: 0.45,
  },
});
