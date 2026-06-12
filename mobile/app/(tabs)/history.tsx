import { useEffect, useState, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  RefreshControl,
  ScrollView,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../constants/colors';
import { API_ORIGIN, identificationApi } from '../../services/api';
import { CATEGORY_LABELS, BIOME_ICONS } from '../../constants/biomes';

interface Identification {
  id: string;
  imageUrl: string;
  commonName: string;
  scientificName: string;
  category: string;
  confidence: number;
  biome?: string | null;
  iucnCategory?: string;
  createdAt: string;
  property?: { name: string };
}

const CATEGORY_FILTERS = [
  { key: 'Todos', label: 'Todos', icon: 'apps-outline' as const },
  { key: 'FLORA', label: 'Flora', icon: 'leaf-outline' as const },
  { key: 'FAUNA', label: 'Fauna', icon: 'paw-outline' as const },
  { key: 'PEST', label: 'Pragas', icon: 'bug-outline' as const },
  { key: 'PATHOGEN', label: 'Patógenos', icon: 'warning-outline' as const },
];

function ImageWithFallback({ uri, style }: { uri: string; style: object }) {
  const [errored, setErrored] = useState(false);
  return errored ? (
    <View style={[style, styles.imageFallback]}>
      <Ionicons name="leaf-outline" size={26} color={Colors.border} />
    </View>
  ) : (
    <Image source={{ uri }} style={style} onError={() => setErrored(true)} />
  );
}

export default function HistoryScreen() {
  const [identifications, setIdentifications] = useState<Identification[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('Todos');
  const [hasMore, setHasMore] = useState(true);
  const [isFetchingMore, setIsFetchingMore] = useState(false);
  const pageRef = useRef(1);

  const fetchPage = useCallback(async (pageNum: number, category: string) => {
    const { data } = await identificationApi.getAll({
      page: pageNum,
      limit: 20,
      category: category !== 'Todos' ? category : undefined,
    });
    return data;
  }, []);

  const loadInitial = useCallback(async (category: string) => {
    setIsLoading(true);
    setIdentifications([]);
    setHasMore(true);
    pageRef.current = 1;
    try {
      const data = await fetchPage(1, category);
      setIdentifications(data.identifications);
      setHasMore(1 < data.pagination.pages);
      pageRef.current = 2;
    } catch {
      // silent
    } finally {
      setIsLoading(false);
    }
  }, [fetchPage]);

  const loadMore = useCallback(async () => {
    if (isFetchingMore || !hasMore) return;
    setIsFetchingMore(true);
    try {
      const data = await fetchPage(pageRef.current, selectedCategory);
      setIdentifications((prev: Identification[]) => [...prev, ...data.identifications]);
      setHasMore(pageRef.current < data.pagination.pages);
      pageRef.current += 1;
    } catch {
      // silent
    } finally {
      setIsFetchingMore(false);
    }
  }, [fetchPage, hasMore, isFetchingMore, selectedCategory]);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    pageRef.current = 1;
    try {
      const data = await fetchPage(1, selectedCategory);
      setIdentifications(data.identifications);
      setHasMore(1 < data.pagination.pages);
      pageRef.current = 2;
    } catch {
      // silent
    } finally {
      setIsRefreshing(false);
    }
  }, [fetchPage, selectedCategory]);

  useEffect(() => {
    loadInitial(selectedCategory);
  }, [selectedCategory]); // eslint-disable-line react-hooks/exhaustive-deps

  const renderItem = ({ item }: { item: Identification }) => {
    const catColor = (Colors.categories as Record<string, string>)[item.category] || Colors.primary;
    const date = new Date(item.createdAt).toLocaleDateString('pt-BR', {
      day: '2-digit', month: 'short',
    });
    const confidenceColor = item.confidence > 70 ? Colors.success : Colors.warning;

    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => router.push(`/identification/${item.id}`)}
        activeOpacity={0.82}
      >
        {/* Left accent bar */}
        <View style={[styles.cardAccent, { backgroundColor: catColor }]} />

        {/* Image */}
        <ImageWithFallback
          uri={`${API_ORIGIN}${item.imageUrl}`}
          style={styles.cardImage}
        />

        {/* Content */}
        <View style={styles.cardContent}>
          <View style={styles.cardTopRow}>
            <View style={[styles.catBadge, { backgroundColor: `${catColor}18` }]}>
              <Text style={[styles.catBadgeText, { color: catColor }]}>
                {CATEGORY_LABELS[item.category] ?? item.category}
              </Text>
            </View>
            <Text style={styles.cardDate}>{date}</Text>
          </View>

          <Text style={styles.cardCommonName} numberOfLines={1}>{item.commonName}</Text>
          <Text style={styles.cardScientificName} numberOfLines={1}>{item.scientificName}</Text>

          <View style={styles.cardMeta}>
            {item.biome && (
              <View style={styles.metaItem}>
                <Text style={styles.metaIcon}>{BIOME_ICONS[item.biome] || '🌿'}</Text>
                <Text style={styles.metaText} numberOfLines={1}>{item.biome}</Text>
              </View>
            )}
            <View style={styles.metaItem}>
              <View style={[styles.confidenceDot, { backgroundColor: confidenceColor }]} />
              <Text style={[styles.metaText, { color: confidenceColor, fontWeight: '700' }]}>
                {item.confidence}%
              </Text>
            </View>
          </View>
        </View>

        <Ionicons name="chevron-forward" size={15} color={Colors.textTertiary} style={styles.cardChevron} />
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Histórico</Text>
          {identifications.length > 0 && !isLoading && (
            <Text style={styles.subtitle}>{identifications.length} identificações</Text>
          )}
        </View>
        <TouchableOpacity
          style={styles.newBtn}
          onPress={() => router.push('/(tabs)/identify')}
          activeOpacity={0.82}
        >
          <Ionicons name="add" size={20} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      {/* Filter chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        {CATEGORY_FILTERS.map((cat) => {
          const active = selectedCategory === cat.key;
          return (
            <TouchableOpacity
              key={cat.key}
              style={[styles.filterChip, active && styles.filterChipActive]}
              onPress={() => setSelectedCategory(cat.key)}
              activeOpacity={0.75}
            >
              <Ionicons
                name={cat.icon}
                size={13}
                color={active ? '#FFF' : Colors.textSecondary}
              />
              <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                {cat.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {isLoading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator color={Colors.primary} size="large" />
          <Text style={styles.loadingText}>Carregando identificações...</Text>
        </View>
      ) : identifications.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyIconWrap}>
            <Ionicons name="leaf-outline" size={44} color={Colors.primary} style={{ opacity: 0.4 }} />
          </View>
          <Text style={styles.emptyTitle}>Nenhuma identificação ainda</Text>
          <Text style={styles.emptyText}>
            Use a câmera para fotografar e identificar espécies em campo.
          </Text>
          <TouchableOpacity
            style={styles.emptyBtn}
            onPress={() => router.push('/(tabs)/identify')}
            activeOpacity={0.85}
          >
            <Ionicons name="scan-outline" size={16} color="#FFF" />
            <Text style={styles.emptyBtnText}>Fazer primeira identificação</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={identifications}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              tintColor={Colors.primary}
              colors={[Colors.primary]}
            />
          }
          onEndReached={loadMore}
          onEndReachedThreshold={0.4}
          ListFooterComponent={
            isFetchingMore
              ? <ActivityIndicator color={Colors.primary} style={{ padding: 20 }} />
              : <View style={{ height: 16 }} />
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },

  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start',
    paddingHorizontal: 20, paddingTop: 18, paddingBottom: 10,
  },
  title: { fontSize: 28, fontWeight: '800', color: Colors.text, letterSpacing: -0.5 },
  subtitle: { fontSize: 13, color: Colors.textTertiary, marginTop: 2, fontWeight: '500' },
  newBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: Colors.primaryTint, justifyContent: 'center', alignItems: 'center',
  },

  filterRow: { paddingHorizontal: 16, paddingVertical: 8, gap: 8 },
  filterChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
    backgroundColor: Colors.surface, borderWidth: 1.5, borderColor: Colors.border,
  },
  filterChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  filterChipText: { fontSize: 13, color: Colors.textSecondary, fontWeight: '600' },
  filterChipTextActive: { color: '#FFF' },

  loadingWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  loadingText: { fontSize: 14, color: Colors.textSecondary },

  list: { paddingHorizontal: 16, paddingTop: 4 },

  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: 18,
    marginBottom: 10,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  cardAccent: { width: 4, alignSelf: 'stretch' },
  cardImage: { width: 82, height: 82, backgroundColor: Colors.border },
  imageFallback: { backgroundColor: Colors.surfaceSecondary, justifyContent: 'center', alignItems: 'center' },
  cardContent: { flex: 1, paddingHorizontal: 12, paddingVertical: 10 },
  cardTopRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5,
  },
  catBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 7 },
  catBadgeText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.3 },
  cardDate: { fontSize: 11, color: Colors.textTertiary, fontWeight: '500' },
  cardCommonName: { fontSize: 15, fontWeight: '700', color: Colors.text, lineHeight: 20 },
  cardScientificName: {
    fontSize: 12, fontStyle: 'italic', color: Colors.textSecondary, marginBottom: 7, lineHeight: 18,
  },
  cardMeta: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaIcon: { fontSize: 12 },
  metaText: { fontSize: 11, color: Colors.textSecondary, fontWeight: '500' },
  confidenceDot: { width: 7, height: 7, borderRadius: 4 },
  cardChevron: { marginRight: 12 },

  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 40, gap: 14 },
  emptyIconWrap: {
    width: 96, height: 96, borderRadius: 48,
    backgroundColor: Colors.primaryTint, justifyContent: 'center', alignItems: 'center',
    marginBottom: 4,
  },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: Colors.text, textAlign: 'center' },
  emptyText: { fontSize: 14, color: Colors.textSecondary, textAlign: 'center', lineHeight: 22 },
  emptyBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: Colors.primary, borderRadius: 14,
    paddingHorizontal: 24, paddingVertical: 14, marginTop: 4,
    shadowColor: Colors.primary, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.3, shadowRadius: 6, elevation: 4,
  },
  emptyBtnText: { color: '#FFF', fontWeight: '700', fontSize: 15 },
});
