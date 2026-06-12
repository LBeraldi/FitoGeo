import { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Linking,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors } from '../../constants/colors';
import { useBiomeStore } from '../../stores/biome.store';
import { legislationApi } from '../../services/api';
import { BIOME_ICONS } from '../../constants/biomes';

interface LegislationItem {
  id: string;
  type: string;
  number: string;
  year?: number;
  title: string;
  description?: string;
  url?: string;
}

interface BiomeLegislation {
  biomeName: string;
  reservaLegal: { percentage: string; details: string };
  organs: string[];
  pra: string;
  legislations: LegislationItem[];
}

interface StateLicensing {
  stateCode: string;
  stateName: string;
  agency: string;
  portalUrl?: string;
  geoPortalUrl?: string;
  systems: string[];
  map: Array<{ id: string; title: string; description: string }>;
  documents: string[];
  notes: string[];
  sources: string[];
  sourceLinks: Array<{ label: string; url: string }>;
}

const TYPE_COLORS: Record<string, string> = {
  Federal: Colors.primary,
  Estadual: Colors.info,
  'Fitossanit.': Colors.warning,
  ICMBio: Colors.success,
  MAPA: Colors.accent,
};

export default function LegislationScreen() {
  const { currentBiome, state, locationSource, detectionSource } = useBiomeStore();
  const [legislation, setLegislation] = useState<BiomeLegislation | null>(null);
  const [licensing, setLicensing] = useState<StateLicensing | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingLicensing, setIsLoadingLicensing] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    if (currentBiome) loadLegislation(currentBiome.name);
  }, [currentBiome?.name]);

  useEffect(() => {
    if (state?.code) loadLicensing(state.code);
    else setLicensing(null);
  }, [state?.code]);

  const loadLegislation = async (biome: string) => {
    setIsLoading(true);
    try {
      const { data } = await legislationApi.getByBiome(biome);
      setLegislation(data);
    } catch {
      Alert.alert('Erro', 'Não foi possível carregar a legislação.');
    } finally {
      setIsLoading(false);
    }
  };

  const loadLicensing = async (stateCode: string) => {
    setIsLoadingLicensing(true);
    try {
      const { data } = await legislationApi.getLicensingByState(stateCode);
      setLicensing(data);
    } catch {
      setLicensing(null);
    } finally {
      setIsLoadingLicensing(false);
    }
  };

  const openUrl = async (url?: string) => {
    if (!url) return;
    try { await Linking.openURL(url); }
    catch { Alert.alert('Erro', 'Não foi possível abrir o link.'); }
  };

  const biomeColor = currentBiome
    ? (Colors.biomes as Record<string, string>)[currentBiome.name] || Colors.primary
    : Colors.primary;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>

        {/* Header with biome gradient */}
        <LinearGradient
          colors={[`${biomeColor}18`, Colors.background]}
          style={styles.header}
        >
          <Text style={styles.screenLabel}>LEGISLAÇÃO AMBIENTAL</Text>
          {currentBiome ? (
            <>
              <View style={styles.biomeHeaderRow}>
                <Text style={styles.biomeHeaderIcon}>{BIOME_ICONS[currentBiome.name] || '🌿'}</Text>
                <Text style={[styles.biomeName, { color: biomeColor }]}>{currentBiome.name}</Text>
              </View>
              <Text style={styles.biomeSubtitle}>
                {state ? `${state.name} · ${state.code}` : 'Base ambiental aplicável'}
              </Text>
            </>
          ) : (
            <Text style={styles.title}>Legislação orientativa</Text>
          )}
        </LinearGradient>

        {isLoading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color={Colors.primary} size="large" />
            <Text style={styles.loadingText}>Carregando legislação...</Text>
          </View>
        ) : !currentBiome ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIconWrap}>
              <Ionicons name="location-outline" size={38} color={Colors.primary} style={{ opacity: 0.4 }} />
            </View>
            <Text style={styles.emptyTitle}>Localização necessária</Text>
            <Text style={styles.emptyText}>
              A legislação é exibida com base no seu bioma e estado. Atualize a localização na aba Início.
            </Text>
          </View>
        ) : legislation ? (
          <>
            {/* Quick References Card */}
            <View style={styles.quickRefCard}>
              <View style={styles.sectionLabelRow}>
                <View style={[styles.sectionAccent, { backgroundColor: biomeColor }]} />
                <Text style={styles.sectionLabel}>REFERÊNCIAS RÁPIDAS</Text>
              </View>

              <View style={styles.quickRefGrid}>
                <View style={styles.quickRefItem}>
                  <Text style={styles.quickRefItemLabel}>Reserva Legal</Text>
                  <Text style={[styles.quickRefItemValue, { color: biomeColor }]}>
                    {legislation.reservaLegal.percentage}
                  </Text>
                  <Text style={styles.quickRefItemDetail}>{legislation.reservaLegal.details}</Text>
                </View>

                <View style={styles.quickRefDivider} />

                <View style={styles.quickRefItem}>
                  <Text style={styles.quickRefItemLabel}>Órgãos competentes</Text>
                  {legislation.organs.map((org, i) => (
                    <View key={i} style={styles.organChip}>
                      <Text style={styles.organChipText}>{org}</Text>
                    </View>
                  ))}
                </View>
              </View>

              <View style={styles.praBox}>
                <View style={styles.praLabelRow}>
                  <View style={[styles.praIconWrap, { backgroundColor: Colors.accentTint }]}>
                    <Ionicons name="leaf-outline" size={14} color={Colors.accent} />
                  </View>
                  <Text style={styles.praLabel}>PRA</Text>
                </View>
                <Text style={styles.praText}>{legislation.pra}</Text>
              </View>
            </View>

            {/* Licensing Map */}
            {isLoadingLicensing ? (
              <View style={styles.card}>
                <ActivityIndicator color={Colors.primary} />
                <Text style={styles.loadingText}>Carregando mapa de licenciamento...</Text>
              </View>
            ) : licensing ? (
              <View style={styles.card}>
                <View style={styles.sectionLabelRow}>
                  <View style={[styles.sectionAccent, { backgroundColor: Colors.info }]} />
                  <Text style={styles.sectionLabel}>MAPA DE LICENCIAMENTO</Text>
                </View>

                <View style={styles.licensingHeader}>
                  <View style={styles.licensingIconWrap}>
                    <Ionicons name="map" size={20} color={Colors.info} />
                  </View>
                  <View style={styles.licensingHeaderText}>
                    <Text style={styles.licensingAgency}>{licensing.agency}</Text>
                    <Text style={styles.licensingState}>{licensing.stateName} · {licensing.stateCode}</Text>
                    <Text style={styles.licensingSource}>
                      {locationSource === 'gps' ? 'GPS' : 'IP'} ·{' '}
                      {detectionSource === 'ibge-arcgis' ? 'Base IBGE oficial' : 'Fallback local'}
                    </Text>
                  </View>
                </View>

                {licensing.systems.length > 0 && (
                  <View style={styles.systemChips}>
                    {licensing.systems.map((s) => (
                      <View key={s} style={styles.systemChip}>
                        <Text style={styles.systemChipText}>{s}</Text>
                      </View>
                    ))}
                  </View>
                )}

                <View style={styles.stepsSection}>
                  {licensing.map.map((step, i) => (
                    <View key={step.id} style={styles.step}>
                      <View style={styles.stepLeft}>
                        <View style={[styles.stepNumber, { backgroundColor: Colors.primary }]}>
                          <Text style={styles.stepNumberText}>{i + 1}</Text>
                        </View>
                        {i < licensing.map.length - 1 && <View style={styles.stepLine} />}
                      </View>
                      <View style={styles.stepContent}>
                        <Text style={styles.stepTitle}>{step.title}</Text>
                        <Text style={styles.stepDesc}>{step.description}</Text>
                      </View>
                    </View>
                  ))}
                </View>

                {licensing.documents.length > 0 && (
                  <View style={styles.documentsBox}>
                    <View style={styles.docsHeader}>
                      <Ionicons name="document-outline" size={14} color={Colors.textSecondary} />
                      <Text style={styles.docsTitle}>Documentos-base</Text>
                    </View>
                    {licensing.documents.slice(0, 4).map((doc) => (
                      <Text key={doc} style={styles.docItem}>· {doc}</Text>
                    ))}
                  </View>
                )}

                {licensing.notes.length > 0 && (
                  <View style={styles.notesBox}>
                    <View style={styles.docsHeader}>
                      <Ionicons name="warning-outline" size={14} color={Colors.warning} />
                      <Text style={[styles.docsTitle, { color: Colors.warning }]}>Notas importantes</Text>
                    </View>
                    {licensing.notes.map((note) => (
                      <Text key={note} style={styles.docItem}>· {note}</Text>
                    ))}
                  </View>
                )}

                <View style={styles.linkBtns}>
                  {licensing.portalUrl && (
                    <TouchableOpacity style={styles.linkBtn} onPress={() => openUrl(licensing.portalUrl)}>
                      <Ionicons name="open-outline" size={14} color={Colors.primary} />
                      <Text style={styles.linkBtnText}>Portal Oficial</Text>
                    </TouchableOpacity>
                  )}
                  {licensing.geoPortalUrl && (
                    <TouchableOpacity style={[styles.linkBtn, { backgroundColor: Colors.infoTint, borderColor: `${Colors.info}40` }]} onPress={() => openUrl(licensing.geoPortalUrl)}>
                      <Ionicons name="navigate-outline" size={14} color={Colors.info} />
                      <Text style={[styles.linkBtnText, { color: Colors.info }]}>Geoportal</Text>
                    </TouchableOpacity>
                  )}
                </View>

                {licensing.sourceLinks?.length > 0 && (
                  <View style={styles.sourceLinksBox}>
                    <Text style={styles.sourceLinksTitle}>FONTES OFICIAIS</Text>
                    {licensing.sourceLinks.map((source) => (
                      <TouchableOpacity
                        key={source.url}
                        style={styles.sourceLinkRow}
                        onPress={() => openUrl(source.url)}
                      >
                        <Ionicons name="link-outline" size={13} color={Colors.primary} />
                        <Text style={styles.sourceLinkText}>{source.label}</Text>
                        <Ionicons name="chevron-forward" size={12} color={Colors.textTertiary} />
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>
            ) : (
              <View style={styles.card}>
                <View style={styles.licensingHeader}>
                  <View style={[styles.licensingIconWrap, { backgroundColor: Colors.surfaceSecondary }]}>
                    <Ionicons name="map-outline" size={20} color={Colors.textTertiary} />
                  </View>
                  <View style={styles.licensingHeaderText}>
                    <Text style={styles.sectionLabel}>MAPA DE LICENCIAMENTO</Text>
                    <Text style={styles.licensingAgency}>UF não detectada</Text>
                    <Text style={styles.licensingSource}>
                      Atualize a localização na aba Início.
                    </Text>
                  </View>
                </View>
              </View>
            )}

            {/* AI Assistant CTA */}
            <TouchableOpacity
              style={styles.aiCta}
              onPress={() => router.push('/chat')}
              activeOpacity={0.85}
            >
              <View style={styles.aiCtaIcon}>
                <Ionicons name="chatbubble-ellipses" size={18} color={Colors.primary} />
              </View>
              <View style={styles.aiCtaText}>
                <Text style={styles.aiCtaTitle}>Dúvida sobre a legislação?</Text>
                <Text style={styles.aiCtaSub}>Pergunte ao assistente IA do GeoFíto</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={Colors.primary} />
            </TouchableOpacity>

            {/* Legislation list */}
            <View style={styles.legListHeader}>
              <View style={[styles.sectionAccent, { backgroundColor: Colors.primary }]} />
              <Text style={styles.sectionLabel}>NORMAS APLICÁVEIS</Text>
            </View>

            <View style={styles.legList}>
              {legislation.legislations.map((leg) => {
                const typeColor = TYPE_COLORS[leg.type] || Colors.primary;
                const isOpen = expanded === leg.id;
                return (
                  <TouchableOpacity
                    key={leg.id}
                    style={[styles.legCard, isOpen && styles.legCardOpen]}
                    onPress={() => setExpanded(isOpen ? null : leg.id)}
                    activeOpacity={0.8}
                  >
                    <View style={styles.legCardHeader}>
                      <View style={[styles.legTypeBadge, { backgroundColor: `${typeColor}15` }]}>
                        <Text style={[styles.legTypeBadgeText, { color: typeColor }]}>{leg.type}</Text>
                      </View>
                      <View style={styles.legInfo}>
                        <Text style={styles.legNumber}>{leg.number}</Text>
                        <Text style={styles.legTitle} numberOfLines={isOpen ? undefined : 2}>{leg.title}</Text>
                      </View>
                      <Ionicons
                        name={isOpen ? 'chevron-up' : 'chevron-down'}
                        size={16}
                        color={Colors.textTertiary}
                      />
                    </View>
                    {isOpen && leg.description && (
                      <View style={styles.legExpanded}>
                        <Text style={styles.legDescription}>{leg.description}</Text>
                        {leg.url && (
                          <TouchableOpacity style={styles.legLinkBtn} onPress={() => openUrl(leg.url)}>
                            <Ionicons name="open-outline" size={13} color={Colors.primary} />
                            <Text style={styles.legLinkText}>Abrir fonte oficial</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Disclaimer */}
            <View style={styles.disclaimer}>
              <Ionicons name="information-circle-outline" size={15} color={Colors.textTertiary} />
              <Text style={styles.disclaimerText}>
                Informação orientativa. Não substitui consultoria jurídica ou consulta formal ao órgão ambiental competente.
              </Text>
            </View>
          </>
        ) : null}

        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },

  header: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 20 },
  screenLabel: {
    fontSize: 10, fontWeight: '800', color: Colors.textTertiary,
    letterSpacing: 2, marginBottom: 8,
  },
  biomeHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
  biomeHeaderIcon: { fontSize: 32 },
  biomeName: { fontSize: 34, fontWeight: '800', letterSpacing: -1 },
  biomeSubtitle: { fontSize: 16, color: Colors.textSecondary, fontWeight: '500' },
  title: { fontSize: 28, fontWeight: '800', color: Colors.text, letterSpacing: -0.5 },

  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 48, gap: 12 },
  loadingText: { fontSize: 14, color: Colors.textSecondary },

  emptyState: { paddingHorizontal: 40, paddingTop: 48, alignItems: 'center', gap: 14 },
  emptyIconWrap: {
    width: 88, height: 88, borderRadius: 44,
    backgroundColor: Colors.primaryTint, justifyContent: 'center', alignItems: 'center', marginBottom: 4,
  },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: Colors.text, textAlign: 'center' },
  emptyText: { fontSize: 14, color: Colors.textSecondary, textAlign: 'center', lineHeight: 22 },

  sectionLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 },
  sectionAccent: { width: 3, height: 16, borderRadius: 2 },
  sectionLabel: { fontSize: 10, fontWeight: '800', color: Colors.textTertiary, letterSpacing: 2 },

  quickRefCard: {
    marginHorizontal: 20, marginBottom: 16,
    backgroundColor: Colors.surface, borderRadius: 20, padding: 18,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 8, elevation: 3,
    borderWidth: 1, borderColor: Colors.borderLight,
  },
  quickRefGrid: { flexDirection: 'row', gap: 16, marginBottom: 14 },
  quickRefItem: { flex: 1, gap: 4 },
  quickRefItemLabel: { fontSize: 11, color: Colors.textTertiary, fontWeight: '600', letterSpacing: 0.3 },
  quickRefItemValue: { fontSize: 30, fontWeight: '800', letterSpacing: -1 },
  quickRefItemDetail: { fontSize: 12, color: Colors.textSecondary, lineHeight: 18 },
  quickRefDivider: { width: 1, backgroundColor: Colors.borderLight },
  organChip: {
    backgroundColor: Colors.primaryTint, borderRadius: 8,
    paddingHorizontal: 8, paddingVertical: 4, alignSelf: 'flex-start', marginTop: 4,
  },
  organChipText: { fontSize: 12, fontWeight: '700', color: Colors.primary },
  praBox: {
    backgroundColor: Colors.accentTint, borderRadius: 12, padding: 14,
    borderWidth: 1, borderColor: `${Colors.accent}20`,
  },
  praLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 7 },
  praIconWrap: { width: 24, height: 24, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  praLabel: { fontSize: 11, fontWeight: '800', color: Colors.accent, letterSpacing: 0.5 },
  praText: { fontSize: 13, color: Colors.textSecondary, lineHeight: 20 },

  card: {
    marginHorizontal: 20, marginBottom: 16,
    backgroundColor: Colors.surface, borderRadius: 20, padding: 18, gap: 14,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 8, elevation: 3,
    borderWidth: 1, borderColor: Colors.borderLight,
  },
  licensingHeader: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  licensingIconWrap: {
    width: 44, height: 44, borderRadius: 14,
    backgroundColor: Colors.infoTint, justifyContent: 'center', alignItems: 'center',
  },
  licensingHeaderText: { flex: 1, gap: 2 },
  licensingAgency: { fontSize: 16, fontWeight: '700', color: Colors.text },
  licensingState: { fontSize: 13, color: Colors.textSecondary },
  licensingSource: { fontSize: 11, color: Colors.textTertiary, marginTop: 2 },

  systemChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  systemChip: {
    backgroundColor: Colors.primaryTint, borderRadius: 8,
    paddingHorizontal: 10, paddingVertical: 5,
  },
  systemChipText: { color: Colors.primary, fontSize: 11, fontWeight: '700' },

  stepsSection: { gap: 0 },
  step: { flexDirection: 'row', gap: 12 },
  stepLeft: { alignItems: 'center', width: 28 },
  stepNumber: {
    width: 28, height: 28, borderRadius: 14,
    justifyContent: 'center', alignItems: 'center',
  },
  stepNumberText: { color: '#FFF', fontSize: 12, fontWeight: '700' },
  stepLine: { width: 2, flex: 1, backgroundColor: Colors.borderLight, marginTop: 2, marginBottom: 2 },
  stepContent: { flex: 1, paddingBottom: 14, paddingTop: 4 },
  stepTitle: { fontSize: 13, fontWeight: '700', color: Colors.text, marginBottom: 3 },
  stepDesc: { fontSize: 12, color: Colors.textSecondary, lineHeight: 18 },

  documentsBox: {
    backgroundColor: Colors.surfaceSecondary, borderRadius: 12, padding: 14,
    borderWidth: 1, borderColor: Colors.borderLight,
  },
  notesBox: {
    backgroundColor: Colors.warningTint, borderRadius: 12, padding: 14,
    borderWidth: 1, borderColor: `${Colors.warning}25`,
  },
  docsHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  docsTitle: { fontSize: 12, fontWeight: '700', color: Colors.textSecondary },
  docItem: { fontSize: 12, color: Colors.textSecondary, lineHeight: 19 },

  linkBtns: { flexDirection: 'row', gap: 10 },
  linkBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: Colors.primaryTint, borderRadius: 12, paddingVertical: 11,
    borderWidth: 1, borderColor: `${Colors.primary}35`,
  },
  linkBtnText: { color: Colors.primary, fontSize: 13, fontWeight: '700' },

  sourceLinksBox: { borderTopWidth: 1, borderTopColor: Colors.borderLight, paddingTop: 12, gap: 2 },
  sourceLinksTitle: { fontSize: 9, fontWeight: '800', color: Colors.textTertiary, letterSpacing: 1.8, marginBottom: 8 },
  sourceLinkRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingVertical: 8, borderRadius: 8,
  },
  sourceLinkText: { flex: 1, color: Colors.primary, fontSize: 13, fontWeight: '600' },

  aiCta: {
    marginHorizontal: 20, marginBottom: 24,
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: Colors.surface, borderRadius: 18, padding: 16,
    borderWidth: 1.5, borderColor: `${Colors.primary}25`,
    shadowColor: Colors.primary, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 2,
  },
  aiCtaIcon: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: Colors.primaryTint, justifyContent: 'center', alignItems: 'center',
  },
  aiCtaText: { flex: 1 },
  aiCtaTitle: { fontSize: 14, fontWeight: '700', color: Colors.primary },
  aiCtaSub: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },

  legListHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 20, marginBottom: 10,
  },
  legList: { paddingHorizontal: 20, gap: 8 },

  legCard: {
    backgroundColor: Colors.surface, borderRadius: 16, padding: 14,
    borderWidth: 1, borderColor: Colors.borderLight,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 1,
  },
  legCardOpen: { borderColor: `${Colors.primary}30` },
  legCardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  legTypeBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, flexShrink: 0 },
  legTypeBadgeText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  legInfo: { flex: 1, gap: 2 },
  legNumber: { fontSize: 11, color: Colors.textTertiary, fontWeight: '500' },
  legTitle: { fontSize: 14, fontWeight: '600', color: Colors.text, lineHeight: 21 },
  legExpanded: {
    marginTop: 12, paddingTop: 12,
    borderTopWidth: 1, borderTopColor: Colors.borderLight,
  },
  legDescription: { fontSize: 13, color: Colors.textSecondary, lineHeight: 21 },
  legLinkBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    alignSelf: 'flex-start', marginTop: 10,
    backgroundColor: Colors.primaryTint, borderRadius: 9,
    paddingHorizontal: 12, paddingVertical: 7,
  },
  legLinkText: { color: Colors.primary, fontSize: 12, fontWeight: '700' },

  disclaimer: {
    flexDirection: 'row', gap: 8, marginHorizontal: 20, marginTop: 8,
    padding: 14, backgroundColor: Colors.surfaceSecondary, borderRadius: 12,
    alignItems: 'flex-start', borderWidth: 1, borderColor: Colors.borderLight,
  },
  disclaimerText: { flex: 1, fontSize: 12, color: Colors.textTertiary, lineHeight: 18 },
});
