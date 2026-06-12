import { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
  Share,
} from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors } from '../../constants/colors';
import { API_ORIGIN, identificationApi } from '../../services/api';
import { generateIdentificationPdf } from '../../services/species-report';
import { CATEGORY_LABELS, BIOME_ICONS, CONSERVATION_LABELS } from '../../constants/biomes';

const LOW_CONFIDENCE_THRESHOLD = 50;

const getConfidenceNotice = (confidence: number) => {
  if (confidence >= LOW_CONFIDENCE_THRESHOLD) return null;
  return confidence < 25
    ? 'Confiança muito baixa. Trate como hipótese e envie novas fotos da mesma planta antes de usar o resultado.'
    : 'Confiança moderada/baixa. Confirme com especialista antes de decisão técnica, legal ou produtiva.';
};

export default function IdentificationDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [identification, setIdentification] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [feedbackSent, setFeedbackSent] = useState<'confirmed' | 'incorrect' | 'unsure' | null>(null);

  useEffect(() => {
    if (id) {
      identificationApi.getById(id).then(({ data }) => {
        setIdentification(data);
        setFeedbackSent(data.feedbacks?.[0]?.verdict || null);
        setIsLoading(false);
      }).catch(() => {
        setIsLoading(false);
        Alert.alert('Erro', 'Identificação não encontrada.');
        router.back();
      });
    }
  }, [id]);

  const handleShare = async () => {
    if (!identification) return;
    await Share.share({
      message: `GeoFito identificou: ${identification.commonName} (${identification.scientificName})\nBioma: ${identification.biome}\nConfiança: ${identification.confidence}%`,
    });
  };

  const handlePdf = async () => {
    if (!identification) return;
    setIsGeneratingPdf(true);
    try {
      await generateIdentificationPdf(identification);
    } catch {
      Alert.alert('Erro', 'Não foi possível gerar o PDF.');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handleFeedback = async (verdict: 'confirmed' | 'incorrect' | 'unsure') => {
    if (!identification || feedbackSent) return;
    try {
      await identificationApi.feedback(identification.id, { verdict });
      setFeedbackSent(verdict);
      Alert.alert('Obrigado', 'Seu feedback foi registrado.');
    } catch (error) {
      Alert.alert('Erro', error instanceof Error ? error.message : 'Não foi possível registrar o feedback.');
    }
  };

  const handleDelete = () => {
    Alert.alert('Excluir identificação', 'Esta ação não pode ser desfeita.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          await identificationApi.delete(id!);
          router.back();
        },
      },
    ]);
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loading}>
          <ActivityIndicator color={Colors.primary} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  if (!identification) return null;

  const catColor = (Colors.categories as Record<string, string>)[identification.category] || Colors.primary;
  const conservColor = identification.iucnCategory
    ? (Colors.conservation as Record<string, string>)[identification.iucnCategory] || Colors.textSecondary
    : Colors.textSecondary;

  const date = new Date(identification.createdAt).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  const imageUrls = identification.imageUrls?.length
    ? identification.imageUrls
    : [identification.imageUrl];
  const locationContextText = identification.locationUsed
    ? 'GPS usado na análise'
    : identification.locationSource === 'gallery-no-location'
      ? 'Localização não usada: galeria'
      : identification.locationSource === 'mixed-no-location'
        ? 'Localização não usada: fotos mistas'
        : identification.locationSource === 'camera-no-gps'
          ? 'Localização não usada: GPS indisponível'
          : 'Localização não usada na análise';
  const confidenceNotice = getConfidenceNotice(Number(identification.confidence || 0));

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Image */}
        <View style={styles.imageContainer}>
          <Image
            source={{ uri: `${API_ORIGIN}${imageUrls[0]}` }}
            style={styles.image}
          />
          {imageUrls.length > 1 && (
            <View style={styles.imageCountBadge}>
              <Ionicons name="images-outline" size={13} color="#FFF" />
              <Text style={styles.imageCountText}>{imageUrls.length} fotos</Text>
            </View>
          )}
          <LinearGradient
            colors={['transparent', 'rgba(0,0,0,0.6)']}
            style={styles.imageGradient}
          >
            <View style={styles.imageOverlay}>
              <View style={[styles.catBadge, { backgroundColor: catColor }]}>
                <Text style={styles.catBadgeText}>
                  {CATEGORY_LABELS[identification.category]}
                </Text>
              </View>
              {identification.biome && (
                <View style={styles.biomePill}>
                  <Text style={styles.biomePillIcon}>
                    {BIOME_ICONS[identification.biome] || '🌿'}
                  </Text>
                  <Text style={styles.biomePillText}>{identification.biome}</Text>
                </View>
              )}
            </View>
          </LinearGradient>
        </View>

        <View style={styles.content}>
          {/* Header */}
          <View style={styles.nameSection}>
            <Text style={styles.commonName}>{identification.commonName}</Text>
            <Text style={styles.scientificName}>{identification.scientificName}</Text>
            {identification.family && (
              <Text style={styles.family}>Família: {identification.family}</Text>
            )}
          </View>

          {/* Confidence & Status */}
          <View style={styles.metricsRow}>
            <View style={styles.metric}>
              <Text style={styles.metricLabel}>CONFIANÇA</Text>
              <View style={styles.confidenceBar}>
                <View
                  style={[
                    styles.confidenceFill,
                    {
                      width: `${identification.confidence}%`,
                      backgroundColor: identification.confidence > 70 ? Colors.success : Colors.warning,
                    },
                  ]}
                />
              </View>
              <Text style={styles.metricValue}>{identification.confidence}%</Text>
            </View>

            {identification.iucnCategory && identification.iucnCategory !== 'NE' && (
              <View style={[styles.conservBadge, { backgroundColor: `${conservColor}20` }]}>
                <Ionicons name="alert-circle" size={14} color={conservColor} />
                <View>
                  <Text style={[styles.conservLabel, { color: conservColor }]}>
                    IUCN {identification.iucnCategory}
                  </Text>
                  <Text style={styles.conservDescription}>
                    {CONSERVATION_LABELS[identification.iucnCategory]}
                  </Text>
                </View>
              </View>
            )}
          </View>

          {confidenceNotice && (
            <View style={styles.qualityWarning}>
              <Ionicons name="warning-outline" size={17} color={Colors.warning} />
              <Text style={styles.qualityWarningText}>{confidenceNotice}</Text>
            </View>
          )}

          {/* Info Table */}
          <InfoSection title="IDENTIFICAÇÃO" items={[
            { label: 'Nome popular', value: identification.commonName },
            { label: 'Nome científico', value: identification.scientificName, italic: true },
            { label: 'Família', value: identification.family },
            { label: 'Categoria', value: CATEGORY_LABELS[identification.category] },
          ]} />

          {identification.description && (
            <InfoSection title="DESCRIÇÃO" text={identification.description} />
          )}

          {identification.characteristics && (
            <InfoSection title="CARACTERÍSTICAS FÍSICAS" text={identification.characteristics} />
          )}

          {identification.distribution && (
            <InfoSection title="DISTRIBUIÇÃO" text={identification.distribution} />
          )}

          {identification.managementInfo && (
            <InfoSection
              title="MANEJO / MIP"
              text={identification.managementInfo}
              highlight={Colors.warning}
            />
          )}

          {identification.similarSpecies?.length > 0 && (
            <InfoSection
              title="ESPÉCIES SIMILARES"
              items={identification.similarSpecies.map((s: string) => ({ value: `• ${s}` }))}
            />
          )}

          {/* Metadata */}
          <View style={styles.metaSection}>
            <View style={styles.metaRow}>
              <Ionicons name="calendar-outline" size={16} color={Colors.textTertiary} />
              <Text style={styles.metaText}>{date}</Text>
            </View>
            {identification.latitude && (
              <View style={styles.metaRow}>
                <Ionicons name="location-outline" size={16} color={Colors.textTertiary} />
                <Text style={styles.metaText}>
                  {identification.latitude.toFixed(5)}°, {identification.longitude.toFixed(5)}°
                </Text>
              </View>
            )}
            <View style={styles.metaRow}>
              <Ionicons name="navigate-circle-outline" size={16} color={Colors.textTertiary} />
              <Text style={styles.metaText}>{locationContextText}</Text>
            </View>
            {identification.property && (
              <View style={styles.metaRow}>
                <Ionicons name="business-outline" size={16} color={Colors.textTertiary} />
                <Text style={styles.metaText}>{identification.property.name}</Text>
              </View>
            )}
          </View>

          {/* Sources */}
          {identification.sources?.length > 0 && (
            <View style={styles.sourcesBox}>
              <Text style={styles.sourcesTitle}>FONTES</Text>
              <Text style={styles.sourcesText}>{identification.sources.join(' · ')}</Text>
            </View>
          )}

          <View style={styles.feedbackBox}>
            <Text style={styles.feedbackTitle}>Este resultado ajudou?</Text>
            {feedbackSent ? (
              <Text style={styles.feedbackThanks}>Feedback registrado.</Text>
            ) : (
              <View style={styles.feedbackActions}>
                <TouchableOpacity style={styles.feedbackBtn} onPress={() => handleFeedback('confirmed')}>
                  <Ionicons name="checkmark-circle-outline" size={16} color={Colors.success} />
                  <Text style={styles.feedbackBtnText}>Correto</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.feedbackBtn} onPress={() => handleFeedback('unsure')}>
                  <Ionicons name="help-circle-outline" size={16} color={Colors.warning} />
                  <Text style={styles.feedbackBtnText}>Incerto</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.feedbackBtn} onPress={() => handleFeedback('incorrect')}>
                  <Ionicons name="close-circle-outline" size={16} color={Colors.error} />
                  <Text style={styles.feedbackBtnText}>Incorreto</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Actions */}
          <View style={styles.actions}>
            <TouchableOpacity style={styles.shareBtn} onPress={handleShare}>
              <Ionicons name="share-outline" size={18} color={Colors.primary} />
              <Text style={styles.shareBtnText}>Compartilhar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.pdfBtn}
              onPress={handlePdf}
              disabled={isGeneratingPdf}
            >
              {isGeneratingPdf ? (
                <ActivityIndicator size="small" color={Colors.primary} />
              ) : (
                <Ionicons name="document-text-outline" size={18} color={Colors.primary} />
              )}
              <Text style={styles.pdfBtnText}>PDF</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.chatBtn}
              onPress={() => router.push('/chat')}
            >
              <Ionicons name="chatbubble-outline" size={18} color={Colors.primary} />
              <Text style={styles.chatBtnText}>Tirar dúvida</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.deleteBtn} onPress={handleDelete}>
              <Ionicons name="trash-outline" size={18} color={Colors.error} />
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function InfoSection({
  title,
  text,
  items,
  highlight,
}: {
  title: string;
  text?: string;
  items?: { label?: string; value: string; italic?: boolean }[];
  highlight?: string;
}) {
  return (
    <View style={[infoStyles.section, highlight && { backgroundColor: `${highlight}10`, borderRadius: 12 }]}>
      <Text style={[infoStyles.title, highlight && { color: highlight }]}>{title}</Text>
      {text && <Text style={infoStyles.text}>{text}</Text>}
      {items?.map((item, i) => (
        <View key={i} style={infoStyles.item}>
          {item.label && <Text style={infoStyles.itemLabel}>{item.label}</Text>}
          <Text style={[infoStyles.itemValue, item.italic && { fontStyle: 'italic' }]}>
            {item.value}
          </Text>
        </View>
      ))}
    </View>
  );
}

const infoStyles = StyleSheet.create({
  section: {
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
    paddingTop: 16,
    marginTop: 16,
  },
  title: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.textTertiary,
    letterSpacing: 1.8,
    marginBottom: 9,
    textTransform: 'uppercase',
  },
  text: { fontSize: 14, color: Colors.text, lineHeight: 24 },
  item: { marginBottom: 8 },
  itemLabel: { fontSize: 11, color: Colors.textTertiary, marginBottom: 2, fontWeight: '600' },
  itemValue: { fontSize: 14, color: Colors.text, lineHeight: 22 },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  imageContainer: { width: '100%', height: 320, position: 'relative' },
  image: { width: '100%', height: '100%' },
  imageCountBadge: {
    position: 'absolute',
    top: 14,
    right: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  imageCountText: { color: '#FFF', fontSize: 12, fontWeight: '700' },
  imageGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 130,
    justifyContent: 'flex-end',
    padding: 16,
  },
  imageOverlay: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  catBadge: { paddingHorizontal: 11, paddingVertical: 5, borderRadius: 9 },
  catBadgeText: { fontSize: 11, fontWeight: '800', color: '#FFF', letterSpacing: 0.3 },
  biomePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9,
  },
  biomePillIcon: { fontSize: 13 },
  biomePillText: { fontSize: 12, fontWeight: '600', color: '#FFF' },
  content: { padding: 22 },
  nameSection: { marginBottom: 18 },
  commonName: { fontSize: 30, fontWeight: '800', color: Colors.text, letterSpacing: -0.5 },
  scientificName: { fontSize: 17, fontStyle: 'italic', color: Colors.textSecondary, marginTop: 5 },
  family: { fontSize: 13, color: Colors.textTertiary, marginTop: 4, fontWeight: '500' },
  metricsRow: { flexDirection: 'row', gap: 12, marginBottom: 10, flexWrap: 'wrap' },
  metric: { flex: 1 },
  metricLabel: { fontSize: 10, color: Colors.textTertiary, letterSpacing: 1.2, marginBottom: 7, fontWeight: '700' },
  confidenceBar: {
    height: 8,
    backgroundColor: Colors.borderLight,
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 5,
  },
  confidenceFill: { height: '100%', borderRadius: 4 },
  metricValue: { fontSize: 15, fontWeight: '800', color: Colors.text },
  qualityWarning: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    backgroundColor: Colors.warningTint,
    borderWidth: 1,
    borderColor: `${Colors.warning}30`,
    borderRadius: 14,
    padding: 12,
    marginBottom: 14,
  },
  qualityWarningText: { flex: 1, fontSize: 13, color: Colors.textSecondary, lineHeight: 20 },
  conservBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    flex: 1,
  },
  conservLabel: { fontSize: 13, fontWeight: '800' },
  conservDescription: { fontSize: 11, color: Colors.textSecondary },
  metaSection: {
    marginTop: 18,
    paddingTop: 18,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
    gap: 10,
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  metaText: { fontSize: 13, color: Colors.textSecondary, lineHeight: 20 },
  sourcesBox: {
    marginTop: 16,
    padding: 14,
    backgroundColor: Colors.surfaceSecondary,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  sourcesTitle: { fontSize: 9, color: Colors.textTertiary, letterSpacing: 1.8, marginBottom: 5, fontWeight: '700' },
  sourcesText: { fontSize: 12, color: Colors.textSecondary, lineHeight: 19 },
  feedbackBox: {
    marginTop: 18,
    padding: 16,
    borderRadius: 16,
    backgroundColor: Colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  feedbackTitle: { fontSize: 13, fontWeight: '700', color: Colors.text, marginBottom: 12, textAlign: 'center' },
  feedbackActions: { flexDirection: 'row', gap: 8 },
  feedbackBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderWidth: 1.5,
    borderColor: Colors.borderLight,
    borderRadius: 12,
    paddingVertical: 10,
    backgroundColor: Colors.surface,
  },
  feedbackBtnText: { fontSize: 11, fontWeight: '700', color: Colors.textSecondary },
  feedbackThanks: { fontSize: 13, color: Colors.success, fontWeight: '700', textAlign: 'center' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 24 },
  shareBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 2,
    borderColor: Colors.primary,
    borderRadius: 14,
    paddingVertical: 13,
  },
  shareBtnText: { color: Colors.primary, fontWeight: '700', fontSize: 13 },
  pdfBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 2,
    borderColor: Colors.primary,
    borderRadius: 14,
    paddingVertical: 13,
  },
  pdfBtnText: { color: Colors.primary, fontWeight: '700', fontSize: 13 },
  chatBtn: {
    flex: 1.4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.primary,
    borderRadius: 14,
    paddingVertical: 13,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
  },
  chatBtnText: { color: '#FFF', fontWeight: '700', fontSize: 13 },
  deleteBtn: {
    width: 50,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: `${Colors.error}35`,
    borderRadius: 14,
    backgroundColor: Colors.errorTint,
  },
});
