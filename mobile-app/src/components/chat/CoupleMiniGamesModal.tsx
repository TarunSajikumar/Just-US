import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
  SafeAreaView,
} from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import { COLORS } from '../../theme/colors';

interface CoupleMiniGamesModalProps {
  visible: boolean;
  onClose: () => void;
  partnerName: string;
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
  { q: "Where would be our dream vacation destination?", options: ["Beach Resort 🏖️", "Mountain Cabin 🏔️", "Paris/Rome 🗼", "Cozy Stargazing Trip ✨"] },
  { q: "What is our ideal weekend date night?", options: ["Movie & Cuddles 🍿", "Fancy Candlelight Dinner 🕯️", "Late Night Drive 🚗", "Gaming/Cooking Together 🍳"] },
  { q: "What is our love language?", options: ["Words of Affirmation 💬", "Quality Time ⏰", "Physical Touch 💖", "Receiving Gifts 🎁"] },
];

export const CoupleMiniGamesModal: React.FC<CoupleMiniGamesModalProps> = ({
  visible,
  onClose,
  partnerName,
  onSendGameMessage,
  socketGameMove,
  incomingGameMove,
  onOpenQuestionPacks,
  onOpenThumbKiss,
  onOpenStreak,
}) => {
  const [activeTab, setActiveTab] = useState<'menu' | 'truth_dare' | 'tictactoe' | 'quiz'>('menu');

  // Truth or Dare state
  const [promptType, setPromptType] = useState<'Truth' | 'Dare' | null>(null);
  const [currentPrompt, setCurrentPrompt] = useState<string>('');

  // Tic-Tac-Toe state
  const [board, setBoard] = useState<(string | null)[]>(Array(9).fill(null));
  const [turn, setTurn] = useState<'❤️' | '⭐'>('❤️');
  const [winner, setWinner] = useState<string | null>(null);

  // Quiz state
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);

  useEffect(() => {
    if (incomingGameMove && incomingGameMove.gameType === 'tictactoe') {
      const { newBoard, nextTurn, newWinner } = incomingGameMove.gameState;
      if (newBoard) setBoard(newBoard);
      if (nextTurn) setTurn(nextTurn);
      if (newWinner !== undefined) setWinner(newWinner);
    }
  }, [incomingGameMove]);

  const getRandomPrompt = (type: 'Truth' | 'Dare') => {
    setPromptType(type);
    const list = type === 'Truth' ? TRUTH_PROMPTS : DARE_PROMPTS;
    const randomIndex = Math.floor(Math.random() * list.length);
    setCurrentPrompt(list[randomIndex]);
  };

  const checkWinner = (b: (string | null)[]) => {
    const lines = [
      [0,1,2], [3,4,5], [6,7,8],
      [0,3,6], [1,4,7], [2,5,8],
      [0,4,8], [2,4,6]
    ];
    for (let i = 0; i < lines.length; i++) {
      const [x, y, z] = lines[i];
      if (b[x] && b[x] === b[y] && b[x] === b[z]) return b[x];
    }
    if (b.every(cell => cell !== null)) return 'Draw';
    return null;
  };

  const handleCellPress = (index: number) => {
    if (board[index] || winner) return;

    const newBoard = [...board];
    newBoard[index] = turn;
    const newWinner = checkWinner(newBoard);
    const nextTurn = turn === '❤️' ? '⭐' : '❤️';

    setBoard(newBoard);
    setTurn(nextTurn);
    setWinner(newWinner);

    if (socketGameMove) {
      socketGameMove('tictactoe', { newBoard, nextTurn, newWinner });
    }
  };

  const resetTicTacToe = () => {
    const newBoard = Array(9).fill(null);
    setBoard(newBoard);
    setTurn('❤️');
    setWinner(null);
    if (socketGameMove) {
      socketGameMove('tictactoe', { newBoard, nextTurn: '❤️', newWinner: null });
    }
  };

  const handleSharePromptToChat = () => {
    if (currentPrompt) {
      onSendGameMessage?.(`🎮 Mini-Game [${promptType}]: "${currentPrompt}"`);
      onClose();
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <SafeAreaView style={styles.modalOverlay}>
        <View style={styles.container}>
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity onPress={activeTab === 'menu' ? onClose : () => setActiveTab('menu')}>
              <FontAwesome name={activeTab === 'menu' ? "times" : "arrow-left"} size={20} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>
              {activeTab === 'menu' && '🎮 Couple Mini Games'}
              {activeTab === 'truth_dare' && '🔥 Truth or Dare'}
              {activeTab === 'tictactoe' && '💖 Love Tic-Tac-Toe'}
              {activeTab === 'quiz' && '❓ Couple Quiz'}
            </Text>
            <TouchableOpacity onPress={onClose}>
              <FontAwesome name="check" size={18} color={COLORS.primary} />
            </TouchableOpacity>
          </View>

          {/* Body */}
          <ScrollView contentContainerStyle={styles.body}>
            {activeTab === 'menu' && (
              <View style={styles.menuContainer}>
                <Text style={styles.subtitle}>Play fun games live with {partnerName}! 💕</Text>

                <TouchableOpacity style={styles.gameCard} onPress={() => setActiveTab('truth_dare')}>
                  <View style={[styles.gameIcon, { backgroundColor: '#FF2A55' }]}>
                    <FontAwesome name="fire" size={24} color="#fff" />
                  </View>
                  <View style={styles.gameInfo}>
                    <Text style={styles.gameTitle}>Truth or Dare</Text>
                    <Text style={styles.gameDesc}>100+ spicy & romantic prompts to test each other.</Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity style={styles.gameCard} onPress={() => setActiveTab('tictactoe')}>
                  <View style={[styles.gameIcon, { backgroundColor: '#00D2FF' }]}>
                    <FontAwesome name="heart" size={24} color="#fff" />
                  </View>
                  <View style={styles.gameInfo}>
                    <Text style={styles.gameTitle}>Love Tic-Tac-Toe</Text>
                    <Text style={styles.gameDesc}>Hearts ❤️ vs Stars ⭐ turn-based live game.</Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity style={styles.gameCard} onPress={() => setActiveTab('quiz')}>
                  <View style={[styles.gameIcon, { backgroundColor: '#A000FF' }]}>
                    <FontAwesome name="question-circle" size={24} color="#fff" />
                  </View>
                  <View style={styles.gameInfo}>
                    <Text style={styles.gameTitle}>Couple Quiz</Text>
                    <Text style={styles.gameDesc}>Answer fun questions and see how well you match.</Text>
                  </View>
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
                      <Text style={styles.gameDesc}>15+ themed packs: Soulmates, Therapy, Spicy & Gossip.</Text>
                    </View>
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
                      <Text style={styles.gameDesc}>Touch thumbs on screen together to seal a kiss.</Text>
                    </View>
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
                      <Text style={styles.gameDesc}>Play daily games together to maintain your streak.</Text>
                    </View>
                  </TouchableOpacity>
                )}
              </View>
            )}

            {/* Truth or Dare */}
            {activeTab === 'truth_dare' && (
              <View style={styles.gameBox}>
                <Text style={styles.gameSubtitle}>Choose your challenge:</Text>
                <View style={styles.btnRow}>
                  <TouchableOpacity style={[styles.choiceBtn, { backgroundColor: '#FF2A55' }]} onPress={() => getRandomPrompt('Truth')}>
                    <Text style={styles.choiceBtnText}>✨ Truth</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.choiceBtn, { backgroundColor: '#A000FF' }]} onPress={() => getRandomPrompt('Dare')}>
                    <Text style={styles.choiceBtnText}>🔥 Dare</Text>
                  </TouchableOpacity>
                </View>

                {currentPrompt ? (
                  <View style={styles.promptCard}>
                    <Text style={styles.promptBadge}>Selected {promptType}</Text>
                    <Text style={styles.promptText}>"{currentPrompt}"</Text>
                    <TouchableOpacity style={styles.shareBtn} onPress={handleSharePromptToChat}>
                      <FontAwesome name="paper-plane" size={14} color="#fff" style={{ marginRight: 6 }} />
                      <Text style={styles.shareBtnText}>Send to Chat</Text>
                    </TouchableOpacity>
                  </View>
                ) : null}
              </View>
            )}

            {/* Tic Tac Toe */}
            {activeTab === 'tictactoe' && (
              <View style={styles.gameBox}>
                <Text style={styles.gameSubtitle}>
                  {winner ? (winner === 'Draw' ? "It's a Draw! 🤝" : `Winner: ${winner} 🎉`) : `Turn: ${turn}`}
                </Text>

                <View style={styles.grid}>
                  {board.map((cell, idx) => (
                    <TouchableOpacity key={idx} style={styles.gridCell} onPress={() => handleCellPress(idx)}>
                      <Text style={styles.cellText}>{cell}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <TouchableOpacity style={styles.resetBtn} onPress={resetTicTacToe}>
                  <FontAwesome name="refresh" size={16} color="#fff" style={{ marginRight: 6 }} />
                  <Text style={styles.resetBtnText}>New Game</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Quiz */}
            {activeTab === 'quiz' && (
              <View style={styles.gameBox}>
                <Text style={styles.quizProgress}>Question {quizIndex + 1} of {QUIZ_QUESTIONS.length}</Text>
                <Text style={styles.quizQuestion}>{QUIZ_QUESTIONS[quizIndex].q}</Text>

                {QUIZ_QUESTIONS[quizIndex].options.map((opt) => (
                  <TouchableOpacity
                    key={opt}
                    style={[styles.optBtn, selectedAnswer === opt && styles.optBtnSelected]}
                    onPress={() => setSelectedAnswer(opt)}
                  >
                    <Text style={styles.optText}>{opt}</Text>
                  </TouchableOpacity>
                ))}

                {selectedAnswer && (
                  <TouchableOpacity
                    style={styles.nextBtn}
                    onPress={() => {
                      onSendGameMessage?.(`🎮 Quiz Match: "${QUIZ_QUESTIONS[quizIndex].q}" → My Answer: ${selectedAnswer}`);
                      if (quizIndex < QUIZ_QUESTIONS.length - 1) {
                        setQuizIndex(quizIndex + 1);
                        setSelectedAnswer(null);
                      } else {
                        onClose();
                      }
                    }}
                  >
                    <Text style={styles.nextBtnText}>Send & Next Question ➔</Text>
                  </TouchableOpacity>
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
    backgroundColor: COLORS.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    minHeight: '75%',
    maxHeight: '90%',
    paddingHorizontal: 20,
    paddingTop: 16,
    borderWidth: 1,
    borderColor: '#333',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#222',
  },
  headerTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  body: {
    paddingVertical: 20,
  },
  subtitle: {
    color: COLORS.subtext,
    fontSize: 14,
    marginBottom: 20,
    textAlign: 'center',
  },
  menuContainer: {
    gap: 16,
  },
  gameCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#333',
    gap: 16,
  },
  gameIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gameInfo: {
    flex: 1,
  },
  gameTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  gameDesc: {
    color: COLORS.subtext,
    fontSize: 12,
    marginTop: 2,
  },
  gameBox: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  gameSubtitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 16,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 20,
  },
  choiceBtn: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 25,
  },
  choiceBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  promptCard: {
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    padding: 20,
    width: '100%',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#333',
    marginTop: 10,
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
    lineHeight: 24,
    marginBottom: 16,
  },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  shareBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  grid: {
    width: 270,
    height: 270,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginVertical: 16,
  },
  gridCell: {
    width: 80,
    height: 80,
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#333',
  },
  cellText: {
    fontSize: 32,
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.card,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#444',
  },
  resetBtnText: {
    color: '#fff',
    fontSize: 14,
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
    marginBottom: 20,
  },
  optBtn: {
    width: '100%',
    backgroundColor: '#1A1A1A',
    padding: 14,
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#333',
  },
  optBtnSelected: {
    borderColor: COLORS.primary,
    backgroundColor: 'rgba(255, 42, 85, 0.15)',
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
    marginTop: 16,
  },
  nextBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
});
