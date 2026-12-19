import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
  SafeAreaView,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import { COLORS } from '../../theme/colors';
import { api } from '../../services/api';
import { ChatMessage } from '../../services/messageService';
import {
  ChatGameData,
  GameLaunchContext,
  GameTab,
  GuessDrawingRound,
  StoryBuilderSession,
  TruthOrDareRound,
  loadPersistedGamesState,
  savePersistedGamesState,
} from './games/gameTypes';
import { TruthOrDareGame } from './games/TruthOrDareGame';
import { StoryBuilderGame } from './games/StoryBuilderGame';
import { GuessMyDrawingGame } from './games/GuessMyDrawingGame';

interface CoupleMiniGamesModalProps {
  visible: boolean;
  onClose: () => void;
  partnerName: string;
  partnerId?: string;
  currentUserId?: string;
  currentUserName?: string;
  onSendGameMessage?: (msg: string, gameData?: ChatGameData) => void;
  socketGameMove?: (gameType: string, state: any) => void;
  incomingGameMove?: {
    senderId: string;
    gameType: string;
    gameState: any;
    _ts?: number;
  } | null;
  messages?: ChatMessage[];
  launchContext?: (GameLaunchContext & { nonce: number }) | null;
  onOpenQuestionPacks?: () => void;
  onOpenThumbKiss?: () => void;
  onOpenStreak?: () => void;
}

const QUIZ_QUESTIONS = [
  {
    q: 'Where should our dream vacation destination be?',
    options: ['Beach Resort 🏖️', 'Mountain Cabin 🏔️', 'Paris / Rome 🗼', 'Stargazing Trip ✨'],
  },
  {
    q: 'What is your ideal weekend date night with me?',
    options: ['Movie & Cuddles 🍿', 'Candlelight Dinner 🕯️', 'Late Night Drive 🚗', 'Cooking Together 🍳'],
  },
  {
    q: 'Which love language makes you feel most loved?',
    options: ['Words of Affirmation 💬', 'Quality Time ⏰', 'Physical Touch 💖', 'Receiving Gifts 🎁'],
  },
  {
    q: 'What should we do right now if we were together?',
    options: ['Long Hug 🤗', 'Go for Ice Cream 🍨', 'Watch a Movie 🎬', 'Midnight Walk 🌙'],
  },
  {
    q: 'Which nickname from me do you like the most?',
    options: ['Baby 💕', 'Cutie 😘', 'My Love ❤️', 'Your Special Name ✨'],
  },
  {
    q: 'Pick a surprise date for next weekend!',
    options: ['Coffee & Bookstore ☕', 'Sunset Picnic 🌅', 'Arcade & Street Food 🎮', 'Home Spa & Movie 🛁'],
  },
];

export const CoupleMiniGamesModal: React.FC<CoupleMiniGamesModalProps> = ({
  visible,
  onClose,
  partnerName,
  partnerId = 'partner',
  currentUserId = 'me',
  currentUserName = 'Me',
  onSendGameMessage,
  socketGameMove,
  incomingGameMove,
  messages = [],
  launchContext,
  onOpenQuestionPacks,
  onOpenThumbKiss,
  onOpenStreak,
}) => {
  const [activeTab, setActiveTab] = useState<GameTab>('menu');
  const [isCanvasDrawing, setIsCanvasDrawing] = useState(false);

  // Pending game invite from partner
  const [pendingInvite, setPendingInvite] = useState<{
    game: GameTab;
    fromName: string;
  } | null>(null);

  // ─── 1. Truth or Dare (Light & Fun) State ──────────────────────────────────
  const [truthDareRound, setTruthDareRound] = useState<TruthOrDareRound | null>(null);
  const [truthDareStats, setTruthDareStats] = useState<{ truths: number; dares: number }>({
    truths: 0,
    dares: 0,
  });

  // ─── 2. Story Builder State ────────────────────────────────────────────────
  const [storySession, setStorySession] = useState<StoryBuilderSession | null>(null);

  // ─── 3. Guess My Drawing State ─────────────────────────────────────────────
  const [guessDrawingRound, setGuessDrawingRound] = useState<GuessDrawingRound | null>(null);

  // ─── 4. Tic-Tac-Toe State ──────────────────────────────────────────────────
  const [board, setBoard] = useState<(string | null)[]>(Array(9).fill(null));
  const [symbolByUser, setSymbolByUser] = useState<Record<string, '❌' | '⭕'>>({});
  const [turnUserId, setTurnUserId] = useState<string | null>(null);
  const [winner, setWinner] = useState<string | null>(null);
  const [winnerUserId, setWinnerUserId] = useState<string | null>(null);

  // ─── 5. Quiz State ─────────────────────────────────────────────────────────
  const [quizIndex, setQuizIndex] = useState(0);
  const [customQuizQuestion, setCustomQuizQuestion] = useState('');
  const [quizPhase, setQuizPhase] = useState<'ask' | 'waiting' | 'answer'>('ask');
  const [incomingQuiz, setIncomingQuiz] = useState<{
    question: string;
    options: string[];
    askedByName: string;
  } | null>(null);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [customAnswerText, setCustomAnswerText] = useState('');
  const [lastQuizResult, setLastQuizResult] = useState<{
    question: string;
    answer: string;
    answeredByName: string;
  } | null>(null);

  const seenMessageIdsRef = useRef<Set<string>>(new Set());
  const storageLoadedRef = useRef<string>('');

  const recordStreak = useCallback(() => {
    api.post('/couple/streak/complete').catch(() => {});
  }, []);

  const persistTruthDare = useCallback(
    (round: TruthOrDareRound | null, nextStats?: { truths: number; dares: number }) => {
      setTruthDareRound(round);
      if (nextStats) setTruthDareStats(nextStats);
      savePersistedGamesState(currentUserId, partnerId, {
        truthOrDare: round,
        ...(nextStats ? { truthOrDareStats: nextStats } : {}),
      });
    },
    [currentUserId, partnerId]
  );

  const persistStorySession = useCallback(
    (session: StoryBuilderSession | null) => {
      setStorySession(session);
      savePersistedGamesState(currentUserId, partnerId, { storySession: session });
    },
    [currentUserId, partnerId]
  );

  const persistGuessDrawing = useCallback(
    (round: GuessDrawingRound | null) => {
      setGuessDrawingRound(round);
      savePersistedGamesState(currentUserId, partnerId, { guessDrawingRound: round });
    },
    [currentUserId, partnerId]
  );

  // Load persisted local state on mount / user switch
  useEffect(() => {
    const pairKey = `${currentUserId}_${partnerId}`;
    if (!currentUserId || !partnerId || storageLoadedRef.current === pairKey) return;
    storageLoadedRef.current = pairKey;

    loadPersistedGamesState(currentUserId, partnerId).then((saved) => {
      if (!saved) return;
      if (saved.truthOrDare !== undefined) setTruthDareRound(saved.truthOrDare ?? null);
      if (saved.truthOrDareStats) setTruthDareStats(saved.truthOrDareStats);
      if (saved.storySession !== undefined) setStorySession(saved.storySession ?? null);
      if (saved.guessDrawingRound !== undefined) {
        setGuessDrawingRound(saved.guessDrawingRound ?? null);
      }
    });
  }, [currentUserId, partnerId]);

  // Helper to resolve latest state for a given ChatGameData from loaded messages
  const resolveGameDataFromMessages = useCallback(
    (target: ChatGameData) => {
      if (target.game === 'truth_dare') {
        const answerMsg = [...messages]
          .reverse()
          .find(
            (m) =>
              m.game_data?.game === 'truth_dare' &&
              m.game_data.roundId === target.roundId &&
              m.game_data.phase === 'answer'
          );
        const latest = (answerMsg?.game_data as Extract<ChatGameData, { game: 'truth_dare' }>) || target;
        const round: TruthOrDareRound = {
          roundId: latest.roundId,
          mode: latest.mode,
          category: latest.category || 'mix',
          prompt: latest.prompt || '',
          askedBy:
            latest.phase === 'answer'
              ? String(latest.actorId) === String(currentUserId)
                ? partnerId
                : currentUserId
              : latest.actorId,
          askedByName:
            latest.phase === 'answer'
              ? String(latest.actorId) === String(currentUserId)
                ? partnerName
                : currentUserName
              : latest.actorName,
          reply: latest.reply,
          answeredBy: latest.phase === 'answer' ? latest.actorId : undefined,
          answeredByName: latest.phase === 'answer' ? latest.actorName : undefined,
          status:
            latest.phase === 'choice'
              ? 'waiting_choice'
              : latest.phase === 'ask'
                ? 'waiting_reply'
                : 'completed',
          updatedAt: new Date().toISOString(),
        };
        setTruthDareRound(round);
      } else if (target.game === 'story_builder') {
        const related = messages.filter(
          (m) =>
            m.game_data?.game === 'story_builder' &&
            m.game_data.storyId === target.storyId
        );
        let best = target;
        for (const m of related) {
          const gd = m.game_data as Extract<ChatGameData, { game: 'story_builder' }>;
          if (
            gd.phase === 'finished' ||
            (gd.sentences?.length || 0) >= (best.sentences?.length || 0)
          ) {
            best = gd;
          }
        }
        setStorySession({
          storyId: best.storyId,
          genre: best.genre,
          sentences: best.sentences || [],
          turnUserId: best.turnUserId,
          startedBy: best.sentences?.[0]?.authorId || currentUserId,
          targetSentences: best.targetSentences ?? null,
          status: best.phase === 'finished' ? 'finished' : 'playing',
          updatedAt: new Date().toISOString(),
        });
      } else if (target.game === 'guess_drawing') {
        const revealedMsg = [...messages]
          .reverse()
          .find(
            (m) =>
              m.game_data?.game === 'guess_drawing' &&
              m.game_data.roundId === target.roundId &&
              m.game_data.phase === 'revealed'
          );
        const latest =
          (revealedMsg?.game_data as Extract<ChatGameData, { game: 'guess_drawing' }>) ||
          target;
        setGuessDrawingRound({
          roundId: latest.roundId,
          creatorId: latest.creatorId,
          creatorName: latest.creatorName,
          recreatorId: latest.recreatorId,
          recreatorName: latest.recreatorName,
          description: latest.description,
          secretTitle: latest.secretTitle,
          originalStrokes: latest.originalStrokes || [],
          recreatedStrokes: latest.recreatedStrokes,
          status: latest.phase === 'revealed' ? 'revealed' : 'waiting_recreation',
          reactionTag: latest.reactionTag,
          updatedAt: new Date().toISOString(),
        });
      }
    },
    [messages, currentUserId, partnerId, currentUserName, partnerName]
  );

  // Hydrate newly received persisted chat game messages (covers offline/reopen!)
  useEffect(() => {
    if (!messages || messages.length === 0) return;
    let latestNewGameData: ChatGameData[] = [];
    for (const m of messages) {
      if (!m.id || seenMessageIdsRef.current.has(m.id)) continue;
      seenMessageIdsRef.current.add(m.id);
      if (m.game_data && !m.isTemp) {
        latestNewGameData.push(m.game_data);
      }
    }
    if (latestNewGameData.length === 0) return;

    // Apply only the newest message per game from newly seen messages
    const latestByGame = new Map<string, ChatGameData>();
    for (const gd of latestNewGameData) {
      latestByGame.set(gd.game, gd);
    }
    latestByGame.forEach((gd) => resolveGameDataFromMessages(gd));
  }, [messages, resolveGameDataFromMessages]);

  // Handle direct launch from ChatScreen (tapping a Game Card in chat or top banner)
  useEffect(() => {
    if (!launchContext) return;
    if (launchContext.tab) {
      setActiveTab(launchContext.tab);
    }
    if (launchContext.gameData) {
      resolveGameDataFromMessages(launchContext.gameData);
    }
  }, [launchContext, resolveGameDataFromMessages]);

  // Sync incoming live socket game events
  useEffect(() => {
    if (!incomingGameMove) return;
    const { gameType, gameState } = incomingGameMove;
    if (!gameState) return;

    if (gameType === 'game_invite') {
      setPendingInvite({
        game: gameState.game || 'truth_dare',
        fromName: gameState.invitedByName || partnerName,
      });
      return;
    }

    if (gameType === 'truth_dare_choice' || gameType === 'truth_dare_ask') {
      if (gameState.round) {
        persistTruthDare(gameState.round);
        if (visible && activeTab === 'menu') setActiveTab('truth_dare');
      } else if (gameState.prompt) {
        // Backward compatibility with legacy payload
        persistTruthDare({
          roundId: `legacy_${Date.now()}`,
          mode: gameState.promptType || 'Truth',
          category: 'mix',
          prompt: gameState.prompt,
          askedBy: gameState.askedBy || partnerId,
          askedByName: gameState.askedByName || partnerName,
          status: 'waiting_reply',
          updatedAt: new Date().toISOString(),
        });
      }
      return;
    }

    if (gameType === 'truth_dare_answer') {
      if (gameState.round) {
        persistTruthDare(gameState.round, gameState.stats);
      } else {
        persistTruthDare({
          roundId: `legacy_${Date.now()}`,
          mode: 'Truth',
          category: 'mix',
          prompt: gameState.prompt || '',
          askedBy: currentUserId,
          askedByName: currentUserName,
          reply: gameState.reply,
          answeredBy: gameState.answeredBy || partnerId,
          answeredByName: gameState.answeredByName || partnerName,
          status: 'completed',
          updatedAt: new Date().toISOString(),
        });
      }
      return;
    }

    if (gameType === 'story_builder_turn' || gameType === 'story_builder_finish') {
      if (gameState.session) {
        persistStorySession(gameState.session);
      }
      return;
    }

    if (gameType === 'guess_drawing_challenge' || gameType === 'guess_drawing_reveal') {
      if (gameState.round) {
        persistGuessDrawing(gameState.round);
      }
      return;
    }

    if (gameType === 'guess_drawing_react') {
      setGuessDrawingRound((prev) => {
        if (!prev || prev.roundId !== gameState.roundId) return prev;
        const next = { ...prev, reactionTag: gameState.reactionTag };
        savePersistedGamesState(currentUserId, partnerId, { guessDrawingRound: next });
        return next;
      });
      return;
    }

    if (gameType === 'tictactoe') {
      if (gameState.newBoard) setBoard(gameState.newBoard);
      if (gameState.symbolByUser) setSymbolByUser(gameState.symbolByUser);
      setTurnUserId(gameState.turnUserId ?? null);
      setWinner(gameState.newWinner ?? null);
      setWinnerUserId(gameState.winnerUserId ?? null);
      return;
    }

    if (gameType === 'quiz_ask') {
      setIncomingQuiz({
        question: gameState.question,
        options: Array.isArray(gameState.options) ? gameState.options : [],
        askedByName: gameState.askedByName || partnerName,
      });
      setSelectedAnswer(null);
      setCustomAnswerText('');
      setQuizPhase('answer');
      return;
    }

    if (gameType === 'quiz_answer') {
      setLastQuizResult({
        question: gameState.question,
        answer: gameState.answer,
        answeredByName: gameState.answeredByName || partnerName,
      });
      setQuizPhase('ask');
    }
  }, [
    incomingGameMove,
    partnerName,
    partnerId,
    currentUserId,
    currentUserName,
    visible,
    activeTab,
    persistTruthDare,
    persistStorySession,
    persistGuessDrawing,
  ]);

  const sendGameInvite = (game: GameTab, label: string) => {
    socketGameMove?.('game_invite', {
      game,
      invitedBy: currentUserId,
      invitedByName: currentUserName,
    });
    onSendGameMessage?.(
      `🎮 ${currentUserName} is asking: Want to play ${label} with me? Open 🎮 Games to join!`,
    );
  };

  // ─── Tic-Tac-Toe Helpers ────────────────────────────────────────────────────
  const checkWinner = (b: (string | null)[]) => {
    const lines = [
      [0, 1, 2], [3, 4, 5], [6, 7, 8],
      [0, 3, 6], [1, 4, 7], [2, 5, 8],
      [0, 4, 8], [2, 4, 6],
    ];
    for (let i = 0; i < lines.length; i++) {
      const [x, y, z] = lines[i];
      if (b[x] && b[x] === b[y] && b[x] === b[z]) return b[x];
    }
    if (b.every((cell) => cell !== null)) return 'Draw';
    return null;
  };

  const mySymbol: '❌' | '⭕' = symbolByUser[currentUserId] || '❌';
  const partnerSymbol: '❌' | '⭕' = mySymbol === '❌' ? '⭕' : '❌';
  const isMyTicTacTurn =
    !winner && (turnUserId === null || turnUserId === currentUserId);

  const handleCellPress = (index: number) => {
    if (board[index] || winner || !isMyTicTacTurn) return;

    const activeSymbols: Record<string, '❌' | '⭕'> =
      Object.keys(symbolByUser).length > 0
        ? symbolByUser
        : { [currentUserId]: '❌', [partnerId]: '⭕' };

    const activeMySymbol = activeSymbols[currentUserId] || '❌';
    const activePartnerSymbol = activeMySymbol === '❌' ? '⭕' : '❌';

    const newBoard = [...board];
    newBoard[index] = activeMySymbol;
    const newWinner = checkWinner(newBoard);
    const nextWinnerUserId =
      newWinner && newWinner !== 'Draw' ? currentUserId : null;
    const nextTurnUserId = newWinner ? null : partnerId;

    setBoard(newBoard);
    setSymbolByUser(activeSymbols);
    setTurnUserId(nextTurnUserId);
    setWinner(newWinner);
    setWinnerUserId(nextWinnerUserId);

    socketGameMove?.('tictactoe', {
      newBoard,
      turnUserId: nextTurnUserId,
      symbolByUser: activeSymbols,
      newWinner,
      winnerUserId: nextWinnerUserId,
      lastMoveBy: currentUserId,
      lastMoveByName: currentUserName,
    });

    if (newWinner === 'Draw') {
      onSendGameMessage?.(
        `🤝 Love Tic-Tac-Toe ended in a Draw! Tap 🎮 Games for a rematch.`,
      );
      recordStreak();
    } else if (newWinner) {
      onSendGameMessage?.(
        `🏆 Love Tic-Tac-Toe: ${currentUserName} (${activeMySymbol}) won! 🎉 Tap 🎮 Games to play again!`,
      );
      recordStreak();
    } else {
      onSendGameMessage?.(
        `🎮 Tic-Tac-Toe: I played ${activeMySymbol}! Now it's your turn ${partnerName}, play ${activePartnerSymbol}!`,
      );
    }
  };

  const resetTicTacToe = () => {
    const newBoard = Array(9).fill(null);
    setBoard(newBoard);
    setSymbolByUser({});
    setTurnUserId(null);
    setWinner(null);
    setWinnerUserId(null);
    socketGameMove?.('tictactoe', {
      newBoard,
      turnUserId: null,
      symbolByUser: {},
      newWinner: null,
      winnerUserId: null,
    });
  };

  // ─── Couple Quiz Helpers ───────────────────────────────────────────────────
  const activeQuizItem = QUIZ_QUESTIONS[quizIndex];
  const questionToAsk = customQuizQuestion.trim() || activeQuizItem.q;
  const optionsToAsk = customQuizQuestion.trim() ? [] : activeQuizItem.options;

  const handleAskPartnerQuiz = () => {
    if (!questionToAsk) return;
    socketGameMove?.('quiz_ask', {
      question: questionToAsk,
      options: optionsToAsk,
      askedBy: currentUserId,
      askedByName: currentUserName,
    });
    onSendGameMessage?.(
      `❓ Couple Quiz for ${partnerName}: "${questionToAsk}" — Answer it in 🎮 Games!`,
    );
    setQuizPhase('waiting');
    setCustomQuizQuestion('');
  };

  const handleSubmitPartnerQuizAnswer = () => {
    if (!incomingQuiz) return;
    const finalAnswer =
      incomingQuiz.options.length > 0 ? selectedAnswer : customAnswerText.trim();
    if (!finalAnswer) return;

    socketGameMove?.('quiz_answer', {
      question: incomingQuiz.question,
      answer: finalAnswer,
      answeredBy: currentUserId,
      answeredByName: currentUserName,
    });
    onSendGameMessage?.(
      `💡 ${currentUserName}'s Answer to "${incomingQuiz.question}": ${finalAnswer}`,
    );
    recordStreak();
    setIncomingQuiz(null);
    setSelectedAnswer(null);
    setCustomAnswerText('');
    setQuizPhase('ask');
    setQuizIndex((prev) => (prev + 1) % QUIZ_QUESTIONS.length);
  };

  const storyMyTurn =
    storySession?.status === 'playing' &&
    String(storySession.turnUserId) === String(currentUserId);
  const drawingMyTurn =
    guessDrawingRound?.status === 'waiting_recreation' &&
    String(guessDrawingRound.creatorId) !== String(currentUserId);
  const truthDareMyTurn =
    truthDareRound &&
    truthDareRound.status !== 'completed' &&
    String(truthDareRound.askedBy) !== String(currentUserId);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <SafeAreaView style={styles.modalOverlay}>
        <KeyboardAvoidingView
          style={styles.keyboardWrap}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
              <TouchableOpacity
                onPress={activeTab === 'menu' ? onClose : () => setActiveTab('menu')}
                style={styles.headerIconBtn}
              >
                <FontAwesome
                  name={activeTab === 'menu' ? 'times' : 'arrow-left'}
                  size={19}
                  color="#fff"
                />
              </TouchableOpacity>
              <Text style={styles.headerTitle}>
                {activeTab === 'menu' && '🎮 Chat Mini Games'}
                {activeTab === 'truth_dare' && '😄 Truth or Dare'}
                {activeTab === 'story_builder' && '📖 Story Builder'}
                {activeTab === 'guess_drawing' && '🎨 Guess My Drawing'}
                {activeTab === 'tictactoe' && '❌ Love Tic-Tac-Toe ⭕'}
                {activeTab === 'quiz' && '❓ Ask Couple Quiz'}
              </Text>
              <TouchableOpacity onPress={onClose} style={styles.headerIconBtn}>
                <FontAwesome name="times" size={18} color="#888" />
              </TouchableOpacity>
            </View>

            <ScrollView
              contentContainerStyle={styles.body}
              showsVerticalScrollIndicator={false}
              scrollEnabled={!isCanvasDrawing}
              keyboardShouldPersistTaps="handled"
            >
              {/* Incoming Game Invite Banner */}
              {pendingInvite && (
                <View style={styles.inviteBanner}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.inviteBannerTitle}>
                      🎮 {pendingInvite.fromName} wants to play!
                    </Text>
                    <Text style={styles.inviteBannerSub}>
                      Tap Accept to jump straight into the game.
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.acceptBtn}
                    onPress={() => {
                      setActiveTab(pendingInvite.game);
                      setPendingInvite(null);
                    }}
                  >
                    <Text style={styles.acceptBtnText}>Accept</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setPendingInvite(null)}
                    style={styles.dismissInviteBtn}
                  >
                    <FontAwesome name="times" size={14} color="#aaa" />
                  </TouchableOpacity>
                </View>
              )}

              {/* ─── Main Menu ─────────────────────────────────────────── */}
              {activeTab === 'menu' && (
                <View style={styles.menuContainer}>
                  <Text style={styles.subtitle}>
                    Play live in chat with {partnerName}! Every round posts right into your chat 💬
                  </Text>

                  <TouchableOpacity
                    style={styles.invitePartnerCard}
                    onPress={() => sendGameInvite('truth_dare', 'Chat Mini Games')}
                  >
                    <FontAwesome name="paper-plane" size={15} color="#fff" />
                    <Text style={styles.invitePartnerText}>
                      Invite {partnerName}: &quot;Let&apos;s play a game in chat!&quot;
                    </Text>
                  </TouchableOpacity>

                  {/* Featured Chat Games */}
                  <TouchableOpacity
                    style={[styles.gameCard, truthDareMyTurn && styles.gameCardHighlight]}
                    onPress={() => setActiveTab('truth_dare')}
                  >
                    <View style={[styles.gameIcon, { backgroundColor: '#FF2A55' }]}>
                      <FontAwesome name="smile-o" size={24} color="#fff" />
                    </View>
                    <View style={styles.gameInfo}>
                      <View style={styles.gameTitleRow}>
                        <Text style={styles.gameTitle}>Truth or Dare</Text>
                        {truthDareMyTurn && (
                          <View style={styles.turnBadge}>
                            <Text style={styles.turnBadgeText}>YOUR TURN</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.gameDesc}>
                        Keep it light and fun! Silly prompts, playful dares, or spin to pick.
                      </Text>
                    </View>
                    <FontAwesome name="chevron-right" size={14} color="#666" />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.gameCard, storyMyTurn && styles.gameCardHighlight]}
                    onPress={() => setActiveTab('story_builder')}
                  >
                    <View style={[styles.gameIcon, { backgroundColor: '#8B5CF6' }]}>
                      <FontAwesome name="book" size={22} color="#fff" />
                    </View>
                    <View style={styles.gameInfo}>
                      <View style={styles.gameTitleRow}>
                        <Text style={styles.gameTitle}>Story Builder</Text>
                        {storyMyTurn && (
                          <View style={styles.turnBadge}>
                            <Text style={styles.turnBadgeText}>YOUR TURN</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.gameDesc}>
                        Start a story with one sentence, then take turns continuing it!
                      </Text>
                    </View>
                    <FontAwesome name="chevron-right" size={14} color="#666" />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.gameCard, drawingMyTurn && styles.gameCardHighlight]}
                    onPress={() => setActiveTab('guess_drawing')}
                  >
                    <View style={[styles.gameIcon, { backgroundColor: '#0EA5E9' }]}>
                      <FontAwesome name="paint-brush" size={21} color="#fff" />
                    </View>
                    <View style={styles.gameInfo}>
                      <View style={styles.gameTitleRow}>
                        <Text style={styles.gameTitle}>Guess My Drawing</Text>
                        {drawingMyTurn && (
                          <View style={styles.turnBadge}>
                            <Text style={styles.turnBadgeText}>YOUR TURN</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.gameDesc}>
                        Describe a drawing you made — {partnerName} tries to recreate it!
                      </Text>
                    </View>
                    <FontAwesome name="chevron-right" size={14} color="#666" />
                  </TouchableOpacity>

                  {/* Classic Games */}
                  <TouchableOpacity
                    style={styles.gameCard}
                    onPress={() => setActiveTab('tictactoe')}
                  >
                    <View style={[styles.gameIcon, { backgroundColor: '#00A8FF' }]}>
                      <FontAwesome name="th" size={22} color="#fff" />
                    </View>
                    <View style={styles.gameInfo}>
                      <Text style={styles.gameTitle}>Love Tic-Tac-Toe</Text>
                      <Text style={styles.gameDesc}>
                        Strict turn-based ❌ vs ⭕ — notifies partner every move!
                      </Text>
                    </View>
                    <FontAwesome name="chevron-right" size={14} color="#666" />
                  </TouchableOpacity>

                  <TouchableOpacity style={styles.gameCard} onPress={() => setActiveTab('quiz')}>
                    <View style={[styles.gameIcon, { backgroundColor: '#A000FF' }]}>
                      <FontAwesome name="question-circle" size={24} color="#fff" />
                    </View>
                    <View style={styles.gameInfo}>
                      <Text style={styles.gameTitle}>Couple Quiz (Ask Partner)</Text>
                      <Text style={styles.gameDesc}>
                        Send a question for {partnerName} to answer — never answer your own!
                      </Text>
                    </View>
                    <FontAwesome name="chevron-right" size={14} color="#666" />
                  </TouchableOpacity>

                  {onOpenQuestionPacks && (
                    <TouchableOpacity
                      style={styles.gameCard}
                      onPress={() => {
                        onClose();
                        onOpenQuestionPacks();
                      }}
                    >
                      <View style={[styles.gameIcon, { backgroundColor: '#FF3B70' }]}>
                        <FontAwesome name="envelope-o" size={22} color="#fff" />
                      </View>
                      <View style={styles.gameInfo}>
                        <Text style={styles.gameTitle}>Question Card Decks 🎴</Text>
                        <Text style={styles.gameDesc}>
                          15+ themed packs: Soulmates, Therapy, Spicy & Gossip.
                        </Text>
                      </View>
                      <FontAwesome name="chevron-right" size={14} color="#666" />
                    </TouchableOpacity>
                  )}

                  {onOpenThumbKiss && (
                    <TouchableOpacity
                      style={styles.gameCard}
                      onPress={() => {
                        onClose();
                        onOpenThumbKiss();
                      }}
                    >
                      <View style={[styles.gameIcon, { backgroundColor: '#FF0055' }]}>
                        <FontAwesome name="hand-pointer-o" size={22} color="#fff" />
                      </View>
                      <View style={styles.gameInfo}>
                        <Text style={styles.gameTitle}>Thumb Kiss 🤝</Text>
                        <Text style={styles.gameDesc}>
                          Touch thumbs on screen together to seal a kiss.
                        </Text>
                      </View>
                      <FontAwesome name="chevron-right" size={14} color="#666" />
                    </TouchableOpacity>
                  )}

                  {onOpenStreak && (
                    <TouchableOpacity
                      style={styles.gameCard}
                      onPress={() => {
                        onClose();
                        onOpenStreak();
                      }}
                    >
                      <View style={[styles.gameIcon, { backgroundColor: '#FF5722' }]}>
                        <FontAwesome name="fire" size={24} color="#fff" />
                      </View>
                      <View style={styles.gameInfo}>
                        <Text style={styles.gameTitle}>Daily Game Streak 🔥</Text>
                        <Text style={styles.gameDesc}>
                          Play daily games together to maintain your streak.
                        </Text>
                      </View>
                      <FontAwesome name="chevron-right" size={14} color="#666" />
                    </TouchableOpacity>
                  )}
                </View>
              )}

              {/* ─── Truth or Dare (Light & Fun) ───────────────────────── */}
              {activeTab === 'truth_dare' && (
                <TruthOrDareGame
                  partnerName={partnerName}
                  partnerId={partnerId}
                  currentUserId={currentUserId}
                  currentUserName={currentUserName}
                  activeRound={truthDareRound}
                  stats={truthDareStats}
                  onUpdateRound={persistTruthDare}
                  onSendGameMessage={(msg, gameData) => onSendGameMessage?.(msg, gameData)}
                  onSocketGameMove={(gameType, gameState) => socketGameMove?.(gameType, gameState)}
                  onRecordStreak={recordStreak}
                />
              )}

              {/* ─── Story Builder ─────────────────────────────────────── */}
              {activeTab === 'story_builder' && (
                <StoryBuilderGame
                  partnerName={partnerName}
                  partnerId={partnerId}
                  currentUserId={currentUserId}
                  currentUserName={currentUserName}
                  session={storySession}
                  onUpdateSession={persistStorySession}
                  onSendGameMessage={(msg, gameData) => onSendGameMessage?.(msg, gameData)}
                  onSocketGameMove={(gameType, gameState) => socketGameMove?.(gameType, gameState)}
                  onRecordStreak={recordStreak}
                />
              )}

              {/* ─── Guess My Drawing ──────────────────────────────────── */}
              {activeTab === 'guess_drawing' && (
                <GuessMyDrawingGame
                  partnerName={partnerName}
                  partnerId={partnerId}
                  currentUserId={currentUserId}
                  currentUserName={currentUserName}
                  activeRound={guessDrawingRound}
                  onUpdateRound={persistGuessDrawing}
                  onSendGameMessage={(msg, gameData) => onSendGameMessage?.(msg, gameData)}
                  onSocketGameMove={(gameType, gameState) => socketGameMove?.(gameType, gameState)}
                  onRecordStreak={recordStreak}
                  onDrawingActiveChange={setIsCanvasDrawing}
                />
              )}

              {/* ─── Tic-Tac-Toe ───────────────────────────────────────── */}
              {activeTab === 'tictactoe' && (
                <View style={styles.gameBox}>
                  <View
                    style={[
                      styles.turnPill,
                      isMyTicTacTurn ? styles.turnPillActive : styles.turnPillWaiting,
                    ]}
                  >
                    <Text style={styles.turnPillText}>
                      {winner
                        ? winner === 'Draw'
                          ? "🤝 It's a Draw!"
                          : winnerUserId === currentUserId
                            ? `🎉 You Won (${winner})!`
                            : `🎉 ${partnerName} Won (${winner})!`
                        : turnUserId === null
                          ? `Your move first! Tap any square to place ❌`
                          : isMyTicTacTurn
                            ? `🔥 Your Turn! Play ${mySymbol}`
                            : `⏳ Waiting for ${partnerName}'s turn (${partnerSymbol})...`}
                    </Text>
                  </View>

                  <Text style={styles.symbolLegend}>
                    {turnUserId === null
                      ? `First move plays ❌, ${partnerName} plays ⭕`
                      : `You: ${mySymbol}   •   ${partnerName}: ${partnerSymbol}`}
                  </Text>

                  <View style={styles.grid}>
                    {board.map((cell, idx) => (
                      <TouchableOpacity
                        key={idx}
                        style={[
                          styles.gridCell,
                          !isMyTicTacTurn && !winner && styles.gridCellLocked,
                          cell === '❌' && styles.gridCellX,
                          cell === '⭕' && styles.gridCellO,
                        ]}
                        onPress={() => handleCellPress(idx)}
                        disabled={!isMyTicTacTurn || Boolean(cell)}
                        activeOpacity={0.75}
                      >
                        <Text style={styles.cellText}>{cell}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <View style={styles.ticTacFooterRow}>
                    <TouchableOpacity
                      style={styles.inviteMiniBtn}
                      onPress={() => sendGameInvite('tictactoe', 'Love Tic-Tac-Toe')}
                    >
                      <FontAwesome name="bell" size={13} color="#fff" />
                      <Text style={styles.inviteMiniBtnText}>Ping {partnerName}</Text>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.resetBtn} onPress={resetTicTacToe}>
                      <FontAwesome name="refresh" size={14} color="#fff" style={{ marginRight: 6 }} />
                      <Text style={styles.resetBtnText}>New Game</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              {/* ─── Couple Quiz ───────────────────────────────────────── */}
              {activeTab === 'quiz' && (
                <View style={styles.gameBox}>
                  {lastQuizResult && (
                    <View style={styles.statusToastBox}>
                      <Text style={styles.statusToastTitle}>
                        💖 {lastQuizResult.answeredByName} answered:
                      </Text>
                      <Text style={styles.statusToastSub}>
                        &quot;{lastQuizResult.question}&quot; → {lastQuizResult.answer}
                      </Text>
                    </View>
                  )}

                  {quizPhase === 'answer' && incomingQuiz ? (
                    <View style={{ width: '100%', alignItems: 'center' }}>
                      <View style={styles.askBanner}>
                        <Text style={styles.askBannerText}>
                          💬 {incomingQuiz.askedByName} is asking you:
                        </Text>
                      </View>
                      <Text style={styles.quizQuestion}>{incomingQuiz.question}</Text>

                      {incomingQuiz.options.length > 0 ? (
                        incomingQuiz.options.map((opt) => (
                          <TouchableOpacity
                            key={opt}
                            style={[styles.optBtn, selectedAnswer === opt && styles.optBtnSelected]}
                            onPress={() => setSelectedAnswer(opt)}
                          >
                            <Text style={styles.optText}>{opt}</Text>
                          </TouchableOpacity>
                        ))
                      ) : (
                        <TextInput
                          style={styles.replyInput}
                          placeholder="Type your answer..."
                          placeholderTextColor="#777"
                          value={customAnswerText}
                          onChangeText={setCustomAnswerText}
                        />
                      )}

                      <TouchableOpacity
                        style={[
                          styles.nextBtn,
                          !(incomingQuiz.options.length > 0
                            ? selectedAnswer
                            : customAnswerText.trim()) && styles.btnDisabled,
                        ]}
                        disabled={
                          !(incomingQuiz.options.length > 0
                            ? selectedAnswer
                            : customAnswerText.trim())
                        }
                        onPress={handleSubmitPartnerQuizAnswer}
                      >
                        <Text style={styles.nextBtnText}>
                          Send Answer to {incomingQuiz.askedByName} 💕
                        </Text>
                      </TouchableOpacity>
                    </View>
                  ) : quizPhase === 'waiting' ? (
                    <View style={styles.waitingCard}>
                      <FontAwesome name="hourglass-half" size={32} color={COLORS.primary} />
                      <Text style={styles.waitingTitle}>
                        Waiting for {partnerName} to answer...
                      </Text>
                      <Text style={styles.waitingSub}>
                        Only {partnerName} can answer the question you sent!
                      </Text>
                      <TouchableOpacity
                        style={styles.resetBtn}
                        onPress={() => {
                          setQuizIndex((prev) => (prev + 1) % QUIZ_QUESTIONS.length);
                          setQuizPhase('ask');
                        }}
                      >
                        <Text style={styles.resetBtnText}>Ask Another Question</Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <View style={{ width: '100%', alignItems: 'center' }}>
                      <Text style={styles.quizProgress}>
                        Ask {partnerName} • Question {quizIndex + 1} of {QUIZ_QUESTIONS.length}
                      </Text>
                      <Text style={styles.quizQuestion}>{activeQuizItem.q}</Text>

                      <Text style={styles.previewOptionsLabel}>
                        Options {partnerName} will choose from:
                      </Text>
                      <View style={styles.previewOptionsWrap}>
                        {activeQuizItem.options.map((opt) => (
                          <View key={opt} style={styles.previewOptionChip}>
                            <Text style={styles.previewOptionText}>{opt}</Text>
                          </View>
                        ))}
                      </View>

                      <TextInput
                        style={styles.replyInput}
                        placeholder={`Or write your own question for ${partnerName}...`}
                        placeholderTextColor="#777"
                        value={customQuizQuestion}
                        onChangeText={setCustomQuizQuestion}
                      />

                      <View style={styles.quizActionRow}>
                        <TouchableOpacity
                          style={styles.resetBtn}
                          onPress={() => {
                            setCustomQuizQuestion('');
                            setQuizIndex((prev) => (prev + 1) % QUIZ_QUESTIONS.length);
                          }}
                        >
                          <Text style={styles.resetBtnText}>Next ➔</Text>
                        </TouchableOpacity>

                        <TouchableOpacity style={styles.shareBtn} onPress={handleAskPartnerQuiz}>
                          <FontAwesome
                            name="paper-plane"
                            size={14}
                            color="#fff"
                            style={{ marginRight: 6 }}
                          />
                          <Text style={styles.shareBtnText}>Ask {partnerName}</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}
                </View>
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'flex-end',
  },
  keyboardWrap: {
    width: '100%',
    maxHeight: '94%',
  },
  container: {
    backgroundColor: '#111118',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    minHeight: '78%',
    maxHeight: '100%',
    paddingHorizontal: 20,
    paddingTop: 16,
    borderWidth: 1,
    borderColor: '#2A2A35',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#222',
  },
  headerIconBtn: {
    padding: 6,
  },
  headerTitle: {
    color: '#fff',
    fontSize: 17,
    fontWeight: 'bold',
  },
  body: {
    paddingVertical: 18,
    paddingBottom: 34,
  },
  subtitle: {
    color: COLORS.subtext,
    fontSize: 13,
    textAlign: 'center',
  },
  inviteBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 45, 85, 0.16)',
    borderWidth: 1,
    borderColor: '#FF2D55',
    borderRadius: 14,
    padding: 12,
    marginBottom: 16,
    gap: 10,
  },
  inviteBannerTitle: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  inviteBannerSub: {
    color: '#ddd',
    fontSize: 11,
    marginTop: 2,
  },
  acceptBtn: {
    backgroundColor: '#FF2D55',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 14,
  },
  acceptBtnText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  dismissInviteBtn: {
    padding: 4,
  },
  invitePartnerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(255, 45, 85, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255, 45, 85, 0.55)',
    borderRadius: 14,
    paddingVertical: 11,
    paddingHorizontal: 14,
  },
  invitePartnerText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  menuContainer: {
    gap: 12,
  },
  gameCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#191923',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#2C2C3A',
    gap: 14,
  },
  gameCardHighlight: {
    borderColor: '#FF2D55',
    backgroundColor: 'rgba(255, 45, 85, 0.08)',
  },
  gameIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gameInfo: {
    flex: 1,
  },
  gameTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  gameTitle: {
    color: '#fff',
    fontSize: 15,
    fontWeight: 'bold',
  },
  turnBadge: {
    backgroundColor: '#FF2D55',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  turnBadgeText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '800',
  },
  gameDesc: {
    color: COLORS.subtext,
    fontSize: 12,
    marginTop: 2,
  },
  gameBox: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  replyInput: {
    width: '100%',
    backgroundColor: '#181822',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#333',
    color: '#fff',
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    marginVertical: 8,
  },
  statusToastBox: {
    width: '100%',
    backgroundColor: 'rgba(34, 197, 94, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.4)',
    borderRadius: 12,
    padding: 10,
    marginBottom: 14,
  },
  statusToastTitle: {
    color: '#4ADE80',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 2,
  },
  statusToastSub: {
    color: '#eee',
    fontSize: 12,
  },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 22,
  },
  btnDisabled: {
    opacity: 0.45,
  },
  shareBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  turnPill: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    marginBottom: 8,
  },
  turnPillActive: {
    backgroundColor: 'rgba(255, 45, 85, 0.22)',
    borderWidth: 1,
    borderColor: '#FF2D55',
  },
  turnPillWaiting: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  turnPillText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },
  symbolLegend: {
    color: '#999',
    fontSize: 12,
    marginBottom: 6,
  },
  grid: {
    width: 270,
    height: 270,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginVertical: 14,
  },
  gridCell: {
    width: 80,
    height: 80,
    backgroundColor: '#191923',
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#333342',
  },
  gridCellLocked: {
    opacity: 0.65,
  },
  gridCellX: {
    borderColor: 'rgba(255, 45, 85, 0.6)',
    backgroundColor: 'rgba(255, 45, 85, 0.1)',
  },
  gridCellO: {
    borderColor: 'rgba(56, 189, 248, 0.6)',
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
  },
  cellText: {
    fontSize: 32,
  },
  ticTacFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 6,
  },
  inviteMiniBtn: {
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
  inviteMiniBtnText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1D1D28',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#3B3B4D',
  },
  resetBtnText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
  quizProgress: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  quizQuestion: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 14,
  },
  previewOptionsLabel: {
    color: '#888',
    fontSize: 11,
    marginBottom: 8,
  },
  previewOptionsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 12,
  },
  previewOptionChip: {
    backgroundColor: '#191923',
    borderWidth: 1,
    borderColor: '#2D2D3D',
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  previewOptionText: {
    color: '#ccc',
    fontSize: 12,
  },
  quizActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 8,
  },
  askBanner: {
    backgroundColor: 'rgba(160, 0, 255, 0.2)',
    borderWidth: 1,
    borderColor: '#A000FF',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 14,
    marginBottom: 10,
  },
  askBannerText: {
    color: '#E9D5FF',
    fontSize: 12,
    fontWeight: '700',
  },
  optBtn: {
    width: '100%',
    backgroundColor: '#191923',
    padding: 13,
    borderRadius: 12,
    marginBottom: 9,
    borderWidth: 1,
    borderColor: '#333',
  },
  optBtnSelected: {
    borderColor: COLORS.primary,
    backgroundColor: 'rgba(255, 42, 85, 0.16)',
  },
  optText: {
    color: '#fff',
    fontSize: 15,
    textAlign: 'center',
  },
  nextBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 25,
    marginTop: 10,
  },
  nextBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  waitingCard: {
    width: '100%',
    backgroundColor: '#191923',
    borderRadius: 18,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2E2E3E',
    gap: 10,
  },
  waitingTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  waitingSub: {
    color: '#999',
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 6,
  },
});
