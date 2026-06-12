import { useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Dimensions,
  Image,
} from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../../constants/colors';
import { useBiomeStore } from '../../stores/biome.store';
import { useAuthStore } from '../../stores/auth.store';
import { BIOME_ICONS } from '../../constants/biomes';

const { width } = Dimensions.get('window');
const logoHorizontal = require('../../assets/images/logo-horizontal.png');

const QUICK_ACTIONS = [
  {
    key: 'identify',
    icon: 'scan-outline' as const,
    iconActive: 'scan' as const,
    title: 'Identificar',
    sub: 'Foto · IA',
    color: Colors.categories.FLORA,
    route: '/(tabs)/identify',
  },
  {
    key: 'legislation',
    icon: 'document-text-outline' as const,
    iconActive: 'document-text' as const,
    title: 'Legislação',
    sub: 'Por bioma',
    color: Colors.accent,
    route: '/(tabs)/legislation',
  },
  {
    key: 'chat',
    icon: 'chatbubble-ellipses-outline' as const,
    iconActive: 'chatbubble-ellipses' as const,
    title: 'Assistente',
    sub: 'Tire dúvidas',
    color: Colors.info,
    route: '/chat',
  },
  {
    key: 'history',
    icon: 'time-outline' as const,
    iconActive: 'time' as const,
    title: 'Histórico',
    sub: 'Identificações',
    color: Colors.primaryLight,
    route: '/(tabs)/history',
  },
];

export default function HomeScreen() {
  const {
    currentBiome,
    coordinates,
    state,
    municipality,
    locationError,
    locationSource,
    detectionSource,
    isLoadingLocation,
    detectBiome,
  } = useBiomeStore();
  const { user } = useAuthStore();

  useEffect(() => {
    detectBiome();
  }, []);

  const biomeColor = currentBiome
    ? (Colors.biomes as Record<string, string>)[currentBiome.name] || Colors.primary
    : Colors.primary;

  const firstName = user?.name?.split(' ')[0] ?? 'Usuário';

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isLoadingLocation}
            onRefresh={detectBiome}
            tintColor={Colors.primary}
            colors={[Colors.primary]}
          />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Image source={logoHorizontal} style={styles.headerLogo} resizeMode="contain" />
            <Text style={styles.subGreeting}>
              {user?.mode === 'AGRONOMIST' ? 'Modo Agrônomo' : 'Modo Proprietário'}
            </Text>
          </View>
          <View style={styles.headerRight}>
            <TouchableOpacity onPress={() => router.push('/chat')} style={styles.chatBtn}>
              <Ionicons name="chatbubble-ellipses" size={20} color={Colors.primary} />
            </TouchableOpacity>
            <View style={styles.avatarBadge}>
              {user?.avatarUrl ? (
                <Image source={{ uri: user.avatarUrl }} style={styles.avatarImage} />
              ) : (
                <Text style={styles.avatarText}>{firstName.charAt(0).toUpperCase()}</Text>
              )}
            </View>
          </View>
        </View>

        {/* Greeting */}
        <View style={styles.greetingRow}>
          <Text style={styles.greeting}>Olá, {firstName}</Text>
          <Text style={styles.greetingEmoji}>👋</Text>
        </View>

        {/* Biome Card */}
        <View style={styles.biomeSection}>
          {isLoadingLocation ? (
            <View style={styles.loadingCard}>
              <ActivityIndicator color={Colors.primary} size="large" />
              <Text style={styles.loadingTitle}>Detectando localização</Text>
              <Text style={styles.loadingText}>Identificando seu bioma...</Text>
            </View>
          ) : locationError ? (
            <TouchableOpacity style={styles.errorCard} onPress={detectBiome} activeOpacity={0.85}>
              <View style={styles.errorIconWrap}>
                <Ionicons name="location-outline" size={32} color={Colors.error} />
              </View>
              <Text style={styles.errorTitle}>Localização indisponível</Text>
              <Text style={styles.errorText}>{locationError}</Text>
              <View style={styles.retryBtn}>
                <Ionicons name="refresh" size={14} color={Colors.primary} />
                <Text style={styles.retryText}>Tentar novamente</Text>
              </View>
            </TouchableOpacity>
          ) : currentBiome ? (
            <LinearGradient
              colors={[biomeColor, `${biomeColor}D0`]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.biomeCard}
            >
              {/* Top Row */}
              <View style={styles.biomeCardTop}>
                <View style={styles.biomeLabelWrap}>
                  <View style={styles.biomeLabelBadge}>
                    <Text style={styles.biomeLabelText}>IBGE · BIOMAS 2019</Text>
                  </View>
                </View>
                <Text style={styles.biomeIcon}>{BIOME_ICONS[currentBiome.name] || '🌿'}</Text>
              </View>

              {/* Name */}
              <Text style={styles.biomeSubLabel}>Você está no</Text>
              <Text style={styles.biomeName}>{currentBiome.name}</Text>

              {/* Location pills */}
              <View style={styles.locationPillsRow}>
                {coordinates && (
                  <View style={styles.locationPill}>
                    <Ionicons
                      name={locationSource === 'ip' ? 'wifi-outline' : 'navigate-outline'}
                      size={11}
                      color="rgba(255,255,255,0.9)"
                    />
                    <Text style={styles.locationPillText}>
                      {locationSource === 'ip' ? 'por IP' : 'GPS'}
                      {' · '}{coordinates.latitude.toFixed(3)}°
                    </Text>
                  </View>
                )}
                {state && (
                  <View style={styles.locationPill}>
                    <Ionicons name="map-outline" size={11} color="rgba(255,255,255,0.9)" />
                    <Text style={styles.locationPillText}>{state.code} · {state.name}</Text>
                  </View>
                )}
                {municipality && (
                  <View style={styles.locationPill}>
                    <Ionicons name="business-outline" size={11} color="rgba(255,255,255,0.9)" />
                    <Text style={styles.locationPillText}>{municipality.name}</Text>
                  </View>
                )}
              </View>

              {/* Divider */}
              <View style={styles.biomeDividerLine} />

              {/* Stats */}
              <View style={styles.biomeStats}>
                <View style={styles.biomeStat}>
                  <Text style={styles.biomeStatValue}>{currentBiome.area}</Text>
                  <Text style={styles.biomeStatLabel}>Área</Text>
                </View>
                <View style={styles.biomeStatDivider} />
                <View style={styles.biomeStat}>
                  <Text style={styles.biomeStatValue}>{currentBiome.percentage}</Text>
                  <Text style={styles.biomeStatLabel}>do Brasil</Text>
                </View>
                <View style={styles.biomeStatDivider} />
                <View style={styles.biomeStat}>
                  <Text style={styles.biomeStatValue} numberOfLines={1}>
                    {currentBiome.climate.split(' ')[0]}
                  </Text>
                  <Text style={styles.biomeStatLabel}>Clima</Text>
                </View>
              </View>

              {detectionSource === 'ibge-arcgis' && (
                <Text style={styles.biomeAccuracy}>Base espacial oficial IBGE</Text>
              )}
            </LinearGradient>
          ) : null}
        </View>

        {/* Quick Actions */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Ações rápidas</Text>
        </View>

        <View style={styles.actionsGrid}>
          {QUICK_ACTIONS.map((action) => (
            <TouchableOpacity
              key={action.key}
              style={styles.actionCard}
              onPress={() => router.push(action.route as any)}
              activeOpacity={0.78}
            >
              <View style={[styles.actionIconWrap, { backgroundColor: `${action.color}18` }]}>
                <Ionicons name={action.icon} size={26} color={action.color} />
              </View>
              <Text style={styles.actionTitle}>{action.title}</Text>
              <Text style={styles.actionSub}>
                {action.key === 'legislation' && currentBiome
                  ? currentBiome.name
                  : action.sub}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Biome Description */}
        {currentBiome && (
          <View style={styles.descSection}>
            <View style={styles.descHeader}>
              <View style={[styles.descAccent, { backgroundColor: biomeColor }]} />
              <Text style={styles.descTitle}>Sobre o {currentBiome.name}</Text>
            </View>
            <Text style={styles.descText}>{currentBiome.description}</Text>
            <View style={styles.descMeta}>
              <View style={styles.descMetaItem}>
                <Ionicons name="rainy-outline" size={14} color={Colors.primary} />
                <Text style={styles.descMetaText}>{currentBiome.rainfall}</Text>
              </View>
              <View style={styles.descMetaItem}>
                <Ionicons name="location-outline" size={14} color={Colors.primary} />
                <Text style={styles.descMetaText} numberOfLines={1}>
                  {currentBiome.states.slice(0, 4).join(', ')}
                  {currentBiome.states.length > 4 ? ` +${currentBiome.states.length - 4}` : ''}
                </Text>
              </View>
            </View>
          </View>
        )}

        <View style={{ height: 24 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 4,
  },
  headerLeft: { gap: 2 },
  headerLogo: { width: 132, height: 46 },
  subGreeting: { fontSize: 12, color: Colors.textTertiary, fontWeight: '500', letterSpacing: 0.3 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  chatBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primaryTint,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  avatarImage: { width: '100%', height: '100%' },
  avatarText: { fontSize: 15, fontWeight: '700', color: '#FFF' },

  greetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
  },
  greeting: { fontSize: 28, fontWeight: '700', color: Colors.text, letterSpacing: -0.5 },
  greetingEmoji: { fontSize: 26 },

  // Biome Card
  biomeSection: { paddingHorizontal: 20, marginBottom: 4 },
  loadingCard: {
    backgroundColor: Colors.surface,
    borderRadius: 24,
    padding: 40,
    alignItems: 'center',
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  loadingTitle: { fontSize: 16, fontWeight: '700', color: Colors.text },
  loadingText: { fontSize: 13, color: Colors.textSecondary },
  errorCard: {
    backgroundColor: Colors.errorTint,
    borderRadius: 24,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: `${Colors.error}25`,
    gap: 8,
  },
  errorIconWrap: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: `${Colors.error}15`,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  errorTitle: { fontSize: 16, fontWeight: '700', color: Colors.error },
  errorText: { fontSize: 13, color: Colors.textSecondary, textAlign: 'center', lineHeight: 20 },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.primaryTint,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginTop: 4,
  },
  retryText: { fontSize: 13, fontWeight: '600', color: Colors.primary },
  biomeCard: {
    borderRadius: 28,
    padding: 22,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 8,
  },
  biomeCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  biomeLabelWrap: {},
  biomeLabelBadge: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  biomeLabelText: { fontSize: 9, color: 'rgba(255,255,255,0.9)', letterSpacing: 1.5, fontWeight: '700' },
  biomeIcon: { fontSize: 36 },
  biomeSubLabel: { fontSize: 13, color: 'rgba(255,255,255,0.75)', fontStyle: 'italic' },
  biomeName: {
    fontSize: 40,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -1,
    marginTop: 2,
    marginBottom: 14,
  },
  locationPillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 16 },
  locationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(0,0,0,0.18)',
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  locationPillText: { fontSize: 11, color: 'rgba(255,255,255,0.92)', fontWeight: '600' },
  biomeDividerLine: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.2)',
    marginBottom: 14,
  },
  biomeStats: {
    flexDirection: 'row',
    backgroundColor: 'rgba(0,0,0,0.12)',
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 8,
  },
  biomeStat: { flex: 1, alignItems: 'center' },
  biomeStatValue: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
  biomeStatLabel: { fontSize: 10, color: 'rgba(255,255,255,0.7)', marginTop: 3, letterSpacing: 0.3 },
  biomeStatDivider: { width: 1, backgroundColor: 'rgba(255,255,255,0.2)' },
  biomeAccuracy: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.6)',
    marginTop: 10,
    letterSpacing: 0.5,
    textAlign: 'right',
  },

  // Quick Actions
  sectionHeader: {
    paddingHorizontal: 20,
    paddingTop: 28,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: Colors.text },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    gap: 12,
  },
  actionCard: {
    width: (width - 32 - 12) / 2,
    backgroundColor: Colors.surface,
    borderRadius: 20,
    padding: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  actionIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  actionTitle: { fontSize: 15, fontWeight: '700', color: Colors.text, marginBottom: 3 },
  actionSub: { fontSize: 12, color: Colors.textTertiary, fontWeight: '400' },

  // Description Section
  descSection: {
    marginHorizontal: 20,
    marginTop: 24,
    backgroundColor: Colors.surface,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  descHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  descAccent: { width: 4, height: 20, borderRadius: 2 },
  descTitle: { fontSize: 15, fontWeight: '700', color: Colors.text },
  descText: { fontSize: 14, color: Colors.textSecondary, lineHeight: 23 },
  descMeta: { flexDirection: 'row', gap: 20, marginTop: 14, flexWrap: 'wrap' },
  descMetaItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  descMetaText: { fontSize: 12, color: Colors.textSecondary, fontWeight: '500', flex: 1 },
});
