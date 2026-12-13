import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  TextInput,
  FlatList,
  StatusBar,
} from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import {
  QUESTION_PACKS,
  QUESTION_CATEGORIES,
  QuestionPack,
} from '../../constants/questionPacksData';
import { QuestionCardPlayerModal } from '../../components/QuestionCardPlayerModal';

interface QuestionPacksScreenProps {
  navigation?: any;
  _route?: any;
}

export const QuestionPacksScreen: React.FC<QuestionPacksScreenProps> = ({ navigation }) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activePack, setActivePack] = useState<QuestionPack | null>(null);
  const [isPlayerVisible, setIsPlayerVisible] = useState<boolean>(false);

  // Filter packs based on category and search query
  const filteredPacks = QUESTION_PACKS.filter((pack) => {
    const matchesCategory =
      selectedCategory === 'All' || pack.category === selectedCategory;
    const matchesSearch =
      pack.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      pack.subtitle.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const handleOpenPack = (pack: QuestionPack) => {
    setActivePack(pack);
    setIsPlayerVisible(true);
  };

  const handleSendToChat = (text: string) => {
    if (navigation) {
      navigation.navigate('ChatTab', {
        screen: 'Chat',
        params: { initialMessage: text },
      });
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#000000" />

      {/* Screen Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation?.goBack()} style={styles.backBtn}>
          <FontAwesome name="chevron-left" size={18} color="#ffffff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Select a Pack</Text>
        <TouchableOpacity style={styles.infoBtn} onPress={() => {}}>
          <FontAwesome name="info-circle" size={20} color="#aaaaaa" />
        </TouchableOpacity>
      </View>

      {/* Search Input */}
      <View style={styles.searchBarContainer}>
        <FontAwesome name="search" size={15} color="#888888" style={{ marginRight: 10 }} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search packs or questions..."
          placeholderTextColor="#666666"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <FontAwesome name="times-circle" size={16} color="#888888" />
          </TouchableOpacity>
        )}
      </View>

      {/* Category Pills */}
      <View style={styles.categoryContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryScroll}>
          {QUESTION_CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat;
            return (
              <TouchableOpacity
                key={cat}
                style={[styles.categoryPill, isSelected && styles.categoryPillActive]}
                onPress={() => setSelectedCategory(cat)}
              >
                <Text style={[styles.categoryPillText, isSelected && styles.categoryPillTextActive]}>
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Packs List */}
      <FlatList
        data={filteredPacks}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.packCard}
            onPress={() => handleOpenPack(item)}
            activeOpacity={0.8}
          >
            <View style={styles.packCardLeft}>
              <Text style={styles.packTitle}>{item.title}</Text>
              <Text style={styles.packSubtitle} numberOfLines={2}>
                {item.subtitle}
              </Text>
              <View style={styles.countBadge}>
                <Text style={styles.countText}>{item.questions.length} Questions</Text>
              </View>
            </View>

            <View style={[styles.packIconBox, { backgroundColor: 'rgba(255, 255, 255, 0.05)' }]}>
              <FontAwesome name={item.icon as any || 'heart'} size={32} color={item.themeColor} />
            </View>
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <FontAwesome name="question-circle" size={48} color="#444444" />
            <Text style={styles.emptyTitle}>No packs found</Text>
            <Text style={styles.emptyText}>Try searching for a different topic or category</Text>
          </View>
        }
      />

      {/* Question Card Player Modal */}
      <QuestionCardPlayerModal
        visible={isPlayerVisible}
        pack={activePack}
        onClose={() => setIsPlayerVisible(false)}
        onSendToChat={handleSendToChat}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#1A1A1A',
  },
  backBtn: {
    padding: 6,
  },
  headerTitle: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: '700',
  },
  infoBtn: {
    padding: 6,
  },
  searchBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#121212',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginHorizontal: 18,
    marginTop: 14,
    borderWidth: 1,
    borderColor: '#262626',
  },
  searchInput: {
    flex: 1,
    color: '#ffffff',
    fontSize: 14,
  },
  categoryContainer: {
    marginVertical: 14,
  },
  categoryScroll: {
    paddingHorizontal: 18,
    gap: 10,
  },
  categoryPill: {
    backgroundColor: '#181818',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#2C2C2C',
  },
  categoryPillActive: {
    backgroundColor: '#FF2D55',
    borderColor: '#FF2D55',
  },
  categoryPillText: {
    color: '#aaaaaa',
    fontSize: 14,
    fontWeight: '600',
  },
  categoryPillTextActive: {
    color: '#ffffff',
  },
  listContent: {
    paddingHorizontal: 18,
    paddingBottom: 30,
    gap: 14,
  },
  packCard: {
    flexDirection: 'row',
    backgroundColor: '#111111',
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#262626',
  },
  packCardLeft: {
    flex: 1,
    marginRight: 16,
  },
  packTitle: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 6,
  },
  packSubtitle: {
    color: '#999999',
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 10,
  },
  countBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255, 45, 85, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  countText: {
    color: '#FF2D55',
    fontSize: 11,
    fontWeight: '700',
  },
  packIconBox: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyTitle: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '700',
    marginTop: 16,
  },
  emptyText: {
    color: '#777777',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 6,
  },
});
