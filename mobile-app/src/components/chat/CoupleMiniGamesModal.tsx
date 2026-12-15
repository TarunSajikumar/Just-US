import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
  SafeAreaView,
  TextInput,
} from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import { COLORS } from '../../theme/colors';

interface CoupleMiniGamesModalProps {
  visible: boolean;
  onClose: () => void;
  partnerName: string;
  partnerId?: string;
  currentUserId?: string;
  currentUserName?: string;
  onSendGameMessage?: (msg: string) => void;
  socketGameMove?: (gameType: string, state: any) => void;
  incomingGameMove?: { senderId: string; gameType: string; gameState: any } | null;
  onOpenQuestionPacks?: () => void;
  onOpenThumbKiss?: () => void;
  onOpenStreak?: () => void;
}

const TRUTH_PROMPTS = [
  "What was your very first impression when you met me?",
  "What is your favorite memory of us together?",
  "What is one secret fantasy or dream you haven't shared yet?",
  "When did you first realize you were falling in love with me?",
  "What is something I do that instantly makes you smile?",
  "If we could teleport anywhere in the world tonight, where would we go?",
  "What song always reminds you of our relationship?",
  "What is one outfit I wear that you love the most?",
  "What is your absolute favorite thing about our relationship?",
];

const DARE_PROMPTS = [
  "Send a 10-second cute voice message singing a love song!",
  "Send a selfie right now with your cutest facial expression!",
  "Write a 4-line love poem for me in chat right now!",
  "Give 3 compliments to me in a row!",
  "Tell me 5 things you love about me without hesitating!",
  "Send an emoji that describes how you feel about me right now!",
  "Promise to bring me my favorite snack next time we meet!",
];

const QUIZ_QUESTIONS = [
  {
    q: "Where should our dream vacation destination be?",
    options: ["Beach Resort 🏖️", "Mountain Cabin 🏔️", "Paris / Rome 🗼", "Stargazing Trip ✨"],
  },
  {
    q: "What is your ideal weekend date night with me?",
    options: ["Movie & Cuddles 🍿", "Candlelight Dinner 🕯️", "Late Night Drive 🚗", "Cooking Together 🍳"],
  },
  {
    q: "Which love language makes you feel most loved?",
    options: ["Words of Affirmation 💬", "Quality Time ⏰", "Physical Touch 💖", "Receiving Gifts 🎁"],
  },
  {
    q: "What should we do right now if we were together?",
    options: ["Long Hug 🤗", "Go for Ice Cream 🍨", "Watch a Movie 🎬", "Midnight Walk 🌙"],
  },
  {
    q: "Which nickname from me do you like the most?",
    options: ["Baby 💕", "Cutie 😘", "My Love ❤️", "Your Special Name ✨"],
  },
  {
    q: "Pick a surprise date for next weekend!",
    options: ["Coffee & Bookstore ☕", "Sunset Picnic 🌅", "Arcade & Street Food 🎮", "Home Spa & Movie 🛁"],
  },
];

type GameTab = 'menu' | 'truth_dare' | 'tictactoe' | 'quiz';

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
  onOpenQuestionPacks,
  onOpenThumbKiss,
  onOpenStreak,
}) => {
  const [activeTab, setActiveTab] = useState<GameTab>('menu');

  // Pending game invite from partner
  const [pendingInvite, setPendingInvite] = useState<{
    game: GameTab;
    fromName: string;
  } | null>(null);

  // Truth or Dare state
  const [promptType, setPromptType] = useState<'Truth' | 'Dare' | null>(null);
  const [currentPrompt, setCurrentPrompt] = useState<string>('');
  const [incomingChallenge, setIncomingChallenge] = useState<{
    promptType: 'Truth' | 'Dare';
    prompt: string;
    askedByName: string;
  } | null>(null);
  const [challengeReply, setChallengeReply] = useState('');
  const [lastChallengeResult, setLastChallengeResult] = useState<string | null>(null);

  // Tic-Tac-Toe strict turn-based state
  const [board, setBoard] = useState<(string | null)[]>(Array(9).fill(null));
  const [symbolByUser, setSymbolByUser] = useState<Record<string, '❌' | '⭕'>>({});
  const [turnUserId, setTurnUserId] = useState<string | null>(null);
  const [winner, setWinner] = useState<string | null>(null);
  const [winnerUserId, setWinnerUserId] = useState<string | null>(null);

  // Quiz state — strictly ask partner, never answer your own question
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

  // Sync incoming live game events
  useEffect(() => {
    if (!incomingGameMove) return;
    const { gameType, gameState } = incomingGameMove;
    if (!gameState) return;

    if (gameType === 'game_invite') {
      setPendingInvite({
        game: gameState.game || 'tictactoe',
        fromName: gameState.invitedByName || partnerName,
      });
      return;
    }

    if (gameType === 'tictactoe') {
      if (gameState.newBoard) setBoard(gameState.newBoard);
      if (gameState.symbolByUser) setSymbolByUser(gameState.symbolByUser);
      setTurnUserId(gameState.turnUserId ?? null);
      setWinner(gameState.newWinner ?? null);
      setWinnerUserId(gameState.winnerUserId ?? null);
      setActiveTab('tictactoe');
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
      setActiveTab('quiz');
      return;
    }

    if (gameType === 'quiz_answer') {
      setLastQuizResult({
        question: gameState.question,
        answer: gameState.answer,
        answeredByName: gameState.answeredByName || partnerName,
      });
      setQuizPhase('ask');
      setActiveTab('quiz');
      return;
    }

    if (gameType === 'truth_dare_ask') {
      setIncomingChallenge({
        promptType: gameState.promptType || 'Truth',
        prompt: gameState.prompt,
        askedByName: gameState.askedByName || partnerName,
      });
      setChallengeReply('');
      setLastChallengeResult(null);
      setActiveTab('truth_dare');
      return;
    }

    if (gameType === 'truth_dare_answer') {
      setLastChallengeResult(
        `${gameState.answeredByName || partnerName} replied: "${gameState.reply}"`,
      );
      setActiveTab('truth_dare');
    }
  }, [incomingGameMove, partnerName]);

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

  // ─── Truth or Dare Helpers ──────────────────────────────────────────────────
  const getRandomPrompt = (type: 'Truth' | 'Dare') => {
    setPromptType(type);
    const list = type === 'Truth' ? TRUTH_PROMPTS : DARE_PROMPTS;
    const randomIndex = Math.floor(Math.random() * list.length);
    setCurrentPrompt(list[randomIndex]);
  };

  const handleSendChallengeToPartner = () => {
    if (!currentPrompt || !promptType) return;
    socketGameMove?.('truth_dare_ask', {
      promptType,
      prompt: currentPrompt,
      askedBy: currentUserId,
      askedByName: currentUserName,
    });
    onSendGameMessage?.(
      `🔥 ${promptType} for ${partnerName}: "${currentPrompt}" — Reply in chat or 🎮 Games!`,
    );
    setLastChallengeResult(`Sent ${promptType} to ${partnerName}! Waiting for their reply...`);
  };

  const handleReplyToChallenge = () => {
    if (!incomingChallenge || !challengeReply.trim()) return;
    const reply = challengeReply.trim();
    socketGameMove?.('truth_dare_answer', {
      prompt: incomingChallenge.prompt,
      reply,
      answeredBy: currentUserId,
      answeredByName: currentUserName,
    });
    onSendGameMessage?.(
      `💬 ${incomingChallenge.promptType} Reply ("${incomingChallenge.prompt}"): ${reply}`,
    );
    setIncomingChallenge(null);
    setChallengeReply('');
    setLastChallengeResult('Reply sent! Now pick a Truth or Dare to challenge back.');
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
    } else if (newWinner) {
      onSendGameMessage?.(
        `🏆 Love Tic-Tac-Toe: ${currentUserName} (${activeMySymbol}) won! 🎉 Tap 🎮 Games to play again!`,
      );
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

  // ─── Couple Quiz Helpers (Ask Partner, Never Answer Own) ───────────────────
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
    setIncomingQuiz(null);
    setSelectedAnswer(null);
    setCustomAnswerText('');
    setQuizPhase('ask');
    setQuizIndex((prev) => (prev + 1) % QUIZ_QUESTIONS.length);
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <SafeAreaView style={styles.modalOverlay}>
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
              {activeTab === 'menu' && '🎮 Couple Mini Games'}
              {activeTab === 'truth_dare' && '🔥 Truth or Dare'}
              {activeTab === 'tictactoe' && '❌ Love Tic-Tac-Toe ⭕'}
              {activeTab === 'quiz' && '❓ Ask Couple Quiz'}
            </Text>
            <TouchableOpacity onPress={onClose} style={styles.headerIconBtn}>
              <FontAwesome name="times" size={18} color="#888" />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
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
                  Play turn-by-turn live with {partnerName}! 💕
                </Text>

                <TouchableOpacity
                  style={styles.invitePartnerCard}
                  onPress={() => sendGameInvite('tictactoe', 'Couple Mini Games')}
                >
                  <FontAwesome name="paper-plane" size={15} color="#fff" />
                  <Text style={styles.invitePartnerText}>
                    Ask {partnerName}: &quot;Are you ready to play?&quot;
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.gameCard} onPress={() => setActiveTab('tictactoe')}>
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

                <TouchableOpacity style={styles.gameCard} onPress={() => setActiveTab('truth_dare')}>
                  <View style={[styles.gameIcon, { backgroundColor: '#FF2A55' }]}>
                    <FontAwesome name="fire" size={24} color="#fff" />
                  </View>
                  <View style={styles.gameInfo}>
                    <Text style={styles.gameTitle}>Truth or Dare</Text>
                    <Text style={styles.gameDesc}>
                      Send a spicy or sweet challenge for {partnerName} to answer.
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

            {/* ─── Truth or Dare (Challenge Partner) ─────────────────── */}
            {activeTab === 'truth_dare' && (
              <View style={styles.gameBox}>
                {incomingChallenge && (
                  <View style={styles.incomingBox}>
                    <Text style={styles.incomingLabel}>
                      🎯 {incomingChallenge.askedByName} sent you a {incomingChallenge.promptType}!
                    </Text>
                    <Text style={styles.incomingQuestion}>
                      &quot;{incomingChallenge.prompt}&quot;
                    </Text>
                    <TextInput
                      style={styles.replyInput}
                      placeholder="Write your answer or say Done!..."
                      placeholderTextColor="#777"
                      value={challengeReply}
                      onChangeText={setChallengeReply}
                    />
                    <TouchableOpacity
                      style={[styles.shareBtn, !challengeReply.trim() && styles.btnDisabled]}
                      onPress={handleReplyToChallenge}
                      disabled={!challengeReply.trim()}
                    >
                      <FontAwesome name="paper-plane" size={13} color="#fff" style={{ marginRight: 6 }} />
                      <Text style={styles.shareBtnText}>Send Reply to {incomingChallenge.askedByName}</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {lastChallengeResult && (
                  <View style={styles.statusToastBox}>
                    <Text style={styles.statusToastText}>{lastChallengeResult}</Text>
                  </View>
                )}

                <Text style={styles.gameSubtitle}>
                  Pick a challenge to ask {partnerName}:
                </Text>
                <View style={styles.btnRow}>
                  <TouchableOpacity
                    style={[styles.choiceBtn, { backgroundColor: '#FF2A55' }]}
                    onPress={() => getRandomPrompt('Truth')}
                  >
                    <Text style={styles.choiceBtnText}>✨ Truth</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.choiceBtn, { backgroundColor: '#A000FF' }]}
                    onPress={() => getRandomPrompt('Dare')}
                  >
                    <Text style={styles.choiceBtnText}>🔥 Dare</Text>
                  </TouchableOpacity>
                </View>

                {currentPrompt ? (
                  <View style={styles.promptCard}>
                    <Text style={styles.promptBadge}>
                      {promptType} for {partnerName}
                    </Text>
                    <Text style={styles.promptText}>&quot;{currentPrompt}&quot;</Text>
                    <TouchableOpacity style={styles.shareBtn} onPress={handleSendChallengeToPartner}>
                      <FontAwesome name="paper-plane" size={14} color="#fff" style={{ marginRight: 6 }} />
                      <Text style={styles.shareBtnText}>Ask {partnerName}</Text>
                    </TouchableOpacity>
                  </View>
                ) : null}
              </View>
            )}

            {/* ─── Tic-Tac-Toe (Strict Turn-Based ❌ vs ⭕) ───────────── */}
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

            {/* ─── Couple Quiz (Ask Partner, Never Answer Own) ────────── */}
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
                  /* Partner sent YOU a question to answer */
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
                  /* You asked a question — waiting for partner */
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
                  /* Ask Mode — pick or write a question FOR partner */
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
  container: {
    backgroundColor: '#111118',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    minHeight: '76%',
    maxHeight: '92%',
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
    paddingBottom: 30,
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
  gameTitle: {
    color: '#fff',
    fontSize: 15,
    fontWeight: 'bold',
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
  gameSubtitle: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 14,
    textAlign: 'center',
  },
  btnRow: {
    flexDirection: 'row',
    gap: 14,
    marginBottom: 16,
  },
  choiceBtn: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 25,
  },
  choiceBtnText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: 'bold',
  },
  promptCard: {
    backgroundColor: '#191923',
    borderRadius: 16,
    padding: 18,
    width: '100%',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#333',
    marginTop: 6,
  },
  promptBadge: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  promptText: {
    color: '#fff',
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 23,
    marginBottom: 14,
  },
  incomingBox: {
    width: '100%',
    backgroundColor: 'rgba(255, 45, 85, 0.12)',
    borderWidth: 1,
    borderColor: '#FF2D55',
    borderRadius: 16,
    padding: 16,
    marginBottom: 18,
    alignItems: 'center',
    gap: 10,
  },
  incomingLabel: {
    color: '#FF7296',
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  incomingQuestion: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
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
  statusToastText: {
    color: '#4ADE80',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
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
