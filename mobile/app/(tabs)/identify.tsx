import { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Image,
  ScrollView,
  Dimensions,
} from 'react-native';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors } from '../../constants/colors';
import { useBiomeStore } from '../../stores/biome.store';
import { identificationApi } from '../../services/api';
import { reportCaughtError } from '../../services/error-logging';
import { generateIdentificationPdf } from '../../services/species-report';
import { BIOME_ICONS, CATEGORY_LABELS } from '../../constants/biomes';

type PlantOrgan = 'auto' | 'leaf' | 'flower' | 'fruit' | 'bark';
type PhotoSource = 'camera' | 'gallery';

interface SelectedImage {
  uri: string;
  organ: PlantOrgan;
  source: PhotoSource;
}

const MAX_IMAGES = 5;
const LOW_CONFIDENCE_THRESHOLD = 50;

const ORGAN_OPTIONS: Array<{
  value: PlantOrgan;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}> = [
  { value: 'auto', label: 'Auto', icon: 'sparkles-outline' },
  { value: 'leaf', label: 'Folha', icon: 'leaf-outline' },
  { value: 'flower', label: 'Flor', icon: 'flower-outline' },
  { value: 'fruit', label: 'Fruto', icon: 'nutrition-outline' },
  { value: 'bark', label: 'Caule', icon: 'git-branch-outline' },
];

const TIPS = [
  {
    icon: 'leaf-outline' as const,
    text: 'Folha nítida: frente e verso ajudam bastante',
  },
  {
    icon: 'flower-outline' as const,
    text: 'Flor ou fruto melhoram a precisão',
  },
  {
    icon: 'git-branch-outline' as const,
    text: 'Caule e casca ajudam em árvores',
  },
  {
    icon: 'sunny-outline' as const,
    text: 'Use boa luz natural, evite desfoque',
  },
];

const prepareImageForUpload = async (uri: string) => {
  const result = await ImageManipulator.manipulateAsync(uri, [{ resize: { width: 1800 } }], {
    compress: 0.88,
    format: ImageManipulator.SaveFormat.JPEG,
  });
  return result.uri;
};

const getConfidenceNotice = (confidence: number) => {
  if (confidence >= LOW_CONFIDENCE_THRESHOLD) return null;
  return confidence < 25
    ? 'Confiança muito baixa. Use este resultado apenas como hipótese e tente novas fotos com folha nítida, caule/casca e flor ou fruto quando existirem.'
    : 'Confiança moderada/baixa. Confirme com mais fotos ou com especialista antes de qualquer decisão técnica, legal ou produtiva.';
};

const { width } = Dimensions.get('window');

export default function IdentifyScreen() {
  const { currentBiome, coordinates, state, locationSource } = useBiomeStore();
  const [selectedImages, setSelectedImages] = useState<SelectedImage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [feedbackSent, setFeedbackSent] = useState<'confirmed' | 'incorrect' | 'unsure' | null>(
    null
  );

  const addImages = (uris: string[], source: PhotoSource) => {
    setSelectedImages((current) => {
      const remaining = MAX_IMAGES - current.length;
      const next = uris
        .slice(0, remaining)
        .map((uri) => ({ uri, organ: 'auto' as PlantOrgan, source }));
      return [...current, ...next];
    });
    setResult(null);
  };

  const pickImage = async (useCamera: boolean) => {
    const remaining = MAX_IMAGES - selectedImages.length;
    if (remaining <= 0) {
      Alert.alert('Limite atingido', `Envie no máximo ${MAX_IMAGES} fotos da mesma espécie.`);
      return;
    }
    try {
      let pickerResult: ImagePicker.ImagePickerResult;
      if (useCamera) {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert(
            'Permissão negada',
            'Precisamos de acesso à câmera para identificar espécies.'
          );
          return;
        }
        pickerResult = await ImagePicker.launchCameraAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          quality: 0.85,
          allowsEditing: true,
          aspect: [4, 3],
        });
      } else {
        pickerResult = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          quality: 0.85,
          allowsMultipleSelection: true,
          selectionLimit: remaining,
        });
      }
      if (!pickerResult.canceled) {
        addImages(
          pickerResult.assets.map((a) => a.uri),
          useCamera ? 'camera' : 'gallery'
        );
      }
    } catch (error) {
      reportCaughtError(error, 'pick_image_failed', {
        useCamera,
        selectedImages: selectedImages.length,
      });
      Alert.alert('Erro', 'Nao foi possivel selecionar a imagem.');
    }
  };

  const removeImage = (index: number) => {
    setSelectedImages((c) => c.filter((_, i) => i !== index));
    setResult(null);
  };

  const updateOrgan = (index: number, organ: PlantOrgan) => {
    setSelectedImages((c) => c.map((img, i) => (i === index ? { ...img, organ } : img)));
  };

  const handleIdentify = async () => {
    if (selectedImages.length === 0) return;
    setIsLoading(true);
    try {
      const formData = new FormData();
      for (const [index, image] of selectedImages.entries()) {
        const uploadUri = await prepareImageForUpload(image.uri);
        formData.append('images', {
          uri: uploadUri,
          type: 'image/jpeg',
          name: `species-${index + 1}.jpg`,
        } as any);
        formData.append('organs', image.organ);
        formData.append('imageSources', image.source);
      }
      if (useLocationForIdentification && currentBiome) formData.append('biome', currentBiome.name);
      if (useLocationForIdentification && coordinates) {
        formData.append('latitude', coordinates.latitude.toString());
        formData.append('longitude', coordinates.longitude.toString());
      }
      if (useLocationForIdentification && state) {
        formData.append('stateCode', state.code);
        formData.append('stateName', state.name);
      }
      formData.append('locationSource', useLocationForIdentification ? 'gps' : 'not-used');
      const { data } = await identificationApi.identify(formData);
      setResult(data);
      setFeedbackSent(null);
    } catch (error) {
      reportCaughtError(error, 'identify_species_failed', {
        selectedImages: selectedImages.length,
        useLocationForIdentification,
        biome: currentBiome?.name,
        stateCode: state?.code,
      });
      Alert.alert(
        'Erro na identificação',
        error instanceof Error ? error.message : 'Tente novamente com fotos mais claras.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handlePdf = async () => {
    if (!result?.identification || !result?.result) return;
    setIsGeneratingPdf(true);
    try {
      await generateIdentificationPdf({
        ...result.identification,
        ...result.result,
        imageUrl: result.identification.imageUrl,
        imageUrls: result.identification.imageUrls,
        latitude: result.identification.latitude,
        longitude: result.identification.longitude,
        biome: result.identification.biome,
        stateCode: result.identification.stateCode,
        stateName: result.identification.stateName,
      });
    } catch (error) {
      reportCaughtError(error, 'generate_identification_pdf_failed', {
        identificationId: result.identification.id,
      });
      Alert.alert('Erro', 'Não foi possível gerar o PDF.');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const reset = () => {
    setSelectedImages([]);
    setResult(null);
    setFeedbackSent(null);
  };

  const submitFeedback = async (verdict: 'confirmed' | 'incorrect' | 'unsure') => {
    if (!result?.identification?.id || feedbackSent) return;
    try {
      await identificationApi.feedback(result.identification.id, { verdict });
      setFeedbackSent(verdict);
      Alert.alert('Obrigado!', 'Seu feedback ajuda a melhorar a qualidade das identificações.');
    } catch (error) {
      reportCaughtError(error, 'submit_identification_feedback_failed', {
        identificationId: result.identification.id,
        verdict,
      });
      Alert.alert(
        'Erro',
        error instanceof Error ? error.message : 'Não foi possível registrar o feedback.'
      );
    }
  };

  const biomeColor = currentBiome
    ? (Colors.biomes as Record<string, string>)[currentBiome.name] || Colors.primary
    : Colors.primary;

  const primaryImage = selectedImages[0]?.uri;
  const hasSelectedImages = selectedImages.length > 0;
  const hasOnlyCameraPhotos =
    hasSelectedImages && selectedImages.every((i) => i.source === 'camera');
  const hasGalleryPhotos = selectedImages.some((i) => i.source === 'gallery');
  const useLocationForIdentification =
    hasOnlyCameraPhotos && locationSource === 'gps' && Boolean(coordinates && currentBiome);
  const locationContextText = useLocationForIdentification
    ? `GPS ativo${state?.code ? ` · ${state.code}` : ''}`
    : hasGalleryPhotos
      ? 'Sem localização — fotos da galeria'
      : 'GPS indisponível';
  const confidenceNotice = result
    ? getConfidenceNotice(Number(result.result.confidence || 0))
    : null;
  const categoryColor = result
    ? (Colors.categories as Record<string, string>)[result.result.category] || Colors.primary
    : Colors.primary;
  const identificationSaved = Boolean(result?.identification?.id) && result?.meta?.saved !== false;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Identificar Espécie</Text>
          <View style={styles.locationRow}>
            {currentBiome && (
              <View style={[styles.biomePill, { backgroundColor: `${biomeColor}18` }]}>
                <Text style={styles.biomePillIcon}>{BIOME_ICONS[currentBiome.name]}</Text>
                <Text style={[styles.biomePillText, { color: biomeColor }]}>
                  {currentBiome.name}
                </Text>
              </View>
            )}
            {state && (
              <View style={styles.statePill}>
                <Ionicons name="map-outline" size={12} color={Colors.textSecondary} />
                <Text style={styles.statePillText}>{state.code}</Text>
              </View>
            )}
          </View>
        </View>

        {/* Upload Area or Images */}
        {!hasSelectedImages ? (
          <View style={styles.uploadSection}>
            <View style={styles.uploadArea}>
              <View style={styles.uploadIconRing}>
                <Ionicons name="leaf" size={40} color={Colors.primary} style={{ opacity: 0.5 }} />
              </View>
              <Text style={styles.uploadTitle}>Fotografe a espécie</Text>
              <Text style={styles.uploadSub}>
                Adicione até {MAX_IMAGES} fotos:{'\n'}folha, flor, fruto, caule ou geral
              </Text>
            </View>

            <View style={styles.uploadBtns}>
              <TouchableOpacity
                style={styles.uploadBtnCamera}
                onPress={() => pickImage(true)}
                activeOpacity={0.82}
              >
                <LinearGradient
                  colors={[Colors.primaryLight, Colors.primary]}
                  style={styles.uploadBtnGradient}
                >
                  <Ionicons name="camera" size={24} color="#FFF" />
                  <Text style={styles.uploadBtnText}>Câmera</Text>
                </LinearGradient>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.uploadBtnGallery}
                onPress={() => pickImage(false)}
                activeOpacity={0.82}
              >
                <Ionicons name="images-outline" size={22} color={Colors.primary} />
                <Text style={styles.uploadBtnGalleryText}>Galeria</Text>
              </TouchableOpacity>
            </View>

            {/* Tips */}
            <View style={styles.tipsCard}>
              <View style={styles.tipsTitleRow}>
                <Ionicons name="bulb-outline" size={16} color={Colors.accent} />
                <Text style={styles.tipsTitle}>Dicas para melhor resultado</Text>
              </View>
              {TIPS.map((tip, i) => (
                <View key={i} style={styles.tipRow}>
                  <View style={styles.tipDot}>
                    <Ionicons name={tip.icon} size={14} color={Colors.primary} />
                  </View>
                  <Text style={styles.tipText}>{tip.text}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : (
          <View style={styles.imagesSection}>
            {/* Primary image */}
            <View style={styles.primaryImageWrap}>
              <Image source={{ uri: primaryImage }} style={styles.primaryImage} />
              <LinearGradient
                colors={['transparent', 'rgba(0,0,0,0.5)']}
                style={styles.primaryImageOverlay}
              >
                <View style={styles.primaryImageBadges}>
                  {useLocationForIdentification && currentBiome && (
                    <View style={[styles.biomeBadge, { backgroundColor: biomeColor }]}>
                      <Text style={styles.biomeBadgeText}>{currentBiome.name.toUpperCase()}</Text>
                    </View>
                  )}
                  <View
                    style={[
                      styles.locationContextBadge,
                      useLocationForIdentification
                        ? styles.locationContextBadgeActive
                        : styles.locationContextBadgeInactive,
                    ]}
                  >
                    <Ionicons
                      name={
                        useLocationForIdentification
                          ? 'navigate-circle-outline'
                          : 'location-outline'
                      }
                      size={12}
                      color={useLocationForIdentification ? Colors.primary : Colors.textSecondary}
                    />
                    <Text
                      style={[
                        styles.locationContextBadgeText,
                        useLocationForIdentification && {
                          color: Colors.primary,
                        },
                      ]}
                    >
                      {locationContextText}
                    </Text>
                  </View>
                </View>
              </LinearGradient>
            </View>

            {/* Photos header */}
            <View style={styles.photosHeader}>
              <Text style={styles.photosCount}>
                {selectedImages.length}/{MAX_IMAGES} fotos
              </Text>
              <View style={styles.photoActions}>
                <TouchableOpacity style={styles.photoActionBtn} onPress={() => pickImage(true)}>
                  <Ionicons name="camera-outline" size={17} color={Colors.primary} />
                </TouchableOpacity>
                <TouchableOpacity style={styles.photoActionBtn} onPress={() => pickImage(false)}>
                  <Ionicons name="add-outline" size={19} color={Colors.primary} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.photoActionBtn, styles.photoActionBtnDanger]}
                  onPress={reset}
                >
                  <Ionicons name="trash-outline" size={16} color={Colors.error} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Thumbnails */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.thumbnailRow}
            >
              {selectedImages.map((image, index) => (
                <View key={`${image.uri}-${index}`} style={styles.thumbnailCard}>
                  <Image source={{ uri: image.uri }} style={styles.thumbnail} />
                  <TouchableOpacity style={styles.removeThumb} onPress={() => removeImage(index)}>
                    <Ionicons name="close" size={13} color="#FFF" />
                  </TouchableOpacity>
                  <View style={styles.sourceBadge}>
                    <Ionicons
                      name={image.source === 'camera' ? 'camera-outline' : 'images-outline'}
                      size={10}
                      color="#FFF"
                    />
                  </View>
                  <Text style={styles.thumbnailLabel}>Foto {index + 1}</Text>
                  <View style={styles.organRow}>
                    {ORGAN_OPTIONS.map((opt) => {
                      const sel = image.organ === opt.value;
                      return (
                        <TouchableOpacity
                          key={opt.value}
                          style={[styles.organChip, sel && styles.organChipActive]}
                          onPress={() => updateOrgan(index, opt.value)}
                        >
                          <Ionicons
                            name={opt.icon}
                            size={11}
                            color={sel ? '#FFF' : Colors.primary}
                          />
                          <Text style={[styles.organChipText, sel && { color: '#FFF' }]}>
                            {opt.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Identify Button */}
        {hasSelectedImages && !result && (
          <TouchableOpacity
            style={[styles.identifyBtn, isLoading && styles.identifyBtnLoading]}
            onPress={handleIdentify}
            disabled={isLoading}
            activeOpacity={0.85}
          >
            <LinearGradient
              colors={
                isLoading
                  ? [Colors.textTertiary, Colors.textTertiary]
                  : [Colors.primaryLight, Colors.primary]
              }
              style={styles.identifyBtnGradient}
            >
              {isLoading ? (
                <>
                  <ActivityIndicator color="#FFF" size="small" />
                  <Text style={styles.identifyBtnText}>Identificando...</Text>
                </>
              ) : (
                <>
                  <Ionicons name="scan-outline" size={22} color="#FFF" />
                  <Text style={styles.identifyBtnText}>Identificar Espécie</Text>
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>
        )}

        {/* Result */}
        {result && (
          <View style={styles.resultContainer}>
            {/* Result header with category color */}
            <View style={[styles.resultTopBar, { backgroundColor: `${categoryColor}12` }]}>
              <View style={styles.resultNameBlock}>
                <View style={[styles.categoryTag, { backgroundColor: `${categoryColor}20` }]}>
                  <Text style={[styles.categoryTagText, { color: categoryColor }]}>
                    {CATEGORY_LABELS[result.result.category]}
                  </Text>
                </View>
                <Text style={styles.resultCommonName}>{result.result.commonName}</Text>
                <Text style={styles.resultScientificName}>{result.result.scientificName}</Text>
                {result.result.family && (
                  <Text style={styles.resultFamily}>Família {result.result.family}</Text>
                )}
              </View>
            </View>

            <View style={styles.resultBody}>
              {/* Confidence */}
              <View style={styles.confidenceSection}>
                <View style={styles.confidenceHeader}>
                  <Text style={styles.confidenceLabel}>Confiança da IA</Text>
                  <Text
                    style={[
                      styles.confidenceValue,
                      {
                        color: result.result.confidence > 70 ? Colors.success : Colors.warning,
                      },
                    ]}
                  >
                    {result.result.confidence}%
                  </Text>
                </View>
                <View style={styles.confidenceBarWrap}>
                  <View
                    style={[
                      styles.confidenceFill,
                      {
                        width: `${result.result.confidence}%`,
                        backgroundColor:
                          result.result.confidence > 70 ? Colors.success : Colors.warning,
                      },
                    ]}
                  />
                </View>
              </View>

              {confidenceNotice && (
                <View style={styles.warningBox}>
                  <Ionicons name="warning-outline" size={18} color={Colors.warning} />
                  <Text style={styles.warningText}>{confidenceNotice}</Text>
                </View>
              )}

              {/* Meta chips */}
              <View style={styles.metaChips}>
                <View style={[styles.metaChip, { backgroundColor: Colors.primaryTint }]}>
                  <Ionicons name="images-outline" size={13} color={Colors.primary} />
                  <Text style={[styles.metaChipText, { color: Colors.primary }]}>
                    {selectedImages.length} foto
                    {selectedImages.length > 1 ? 's' : ''}
                  </Text>
                </View>
                <View
                  style={[
                    styles.metaChip,
                    {
                      backgroundColor: result.meta?.locationUsed
                        ? Colors.primaryTint
                        : Colors.surfaceSecondary,
                    },
                  ]}
                >
                  <Ionicons
                    name={
                      result.meta?.locationUsed ? 'navigate-circle-outline' : 'location-outline'
                    }
                    size={13}
                    color={result.meta?.locationUsed ? Colors.primary : Colors.textTertiary}
                  />
                  <Text
                    style={[
                      styles.metaChipText,
                      {
                        color: result.meta?.locationUsed ? Colors.primary : Colors.textTertiary,
                      },
                    ]}
                  >
                    {result.meta?.locationUsed ? 'GPS na análise' : 'Sem localização'}
                  </Text>
                </View>
                {result.result.iucnCategory && result.result.iucnCategory !== 'NE' && (
                  <View
                    style={[
                      styles.metaChip,
                      {
                        backgroundColor: `${(Colors.conservation as Record<string, string>)[result.result.iucnCategory]}18`,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.metaChipText,
                        {
                          color: (Colors.conservation as Record<string, string>)[
                            result.result.iucnCategory
                          ],
                        },
                      ]}
                    >
                      IUCN {result.result.iucnCategory}
                    </Text>
                  </View>
                )}
              </View>

              {/* Info sections */}
              {[
                { title: 'Descrição', content: result.result.description },
                {
                  title: 'Características',
                  content: result.result.characteristics,
                },
                { title: 'Distribuição', content: result.result.distribution },
              ].map((section) =>
                section.content ? (
                  <View key={section.title} style={styles.infoSection}>
                    <Text style={styles.infoSectionTitle}>{section.title.toUpperCase()}</Text>
                    <Text style={styles.infoSectionText}>{section.content}</Text>
                  </View>
                ) : null
              )}

              {result.result.managementInfo && (
                <View style={styles.managementSection}>
                  <View style={styles.managementHeader}>
                    <Ionicons name="warning" size={15} color={Colors.warning} />
                    <Text style={styles.managementTitle}>MANEJO / MIP</Text>
                  </View>
                  <Text style={styles.infoSectionText}>{result.result.managementInfo}</Text>
                </View>
              )}

              {result.result.similarSpecies?.length > 0 && (
                <View style={styles.infoSection}>
                  <Text style={styles.infoSectionTitle}>ESPÉCIES SIMILARES</Text>
                  {result.result.similarSpecies.map((sp: string, i: number) => (
                    <View key={i} style={styles.similarItem}>
                      <View style={styles.similarDot} />
                      <Text style={styles.similarText}>{sp}</Text>
                    </View>
                  ))}
                </View>
              )}

              {result.result.sources?.length > 0 && (
                <View style={styles.sourcesSection}>
                  <Text style={styles.sourcesLabel}>FONTES</Text>
                  <Text style={styles.sourcesText}>{result.result.sources.join(' · ')}</Text>
                </View>
              )}

              {/* Feedback */}
              {identificationSaved ? (
                <View style={styles.feedbackBox}>
                  <Text style={styles.feedbackTitle}>Este resultado foi preciso?</Text>
                  {feedbackSent ? (
                    <View style={styles.feedbackDone}>
                      <Ionicons name="checkmark-circle" size={18} color={Colors.success} />
                      <Text style={styles.feedbackDoneText}>Feedback registrado. Obrigado!</Text>
                    </View>
                  ) : (
                    <View style={styles.feedbackBtns}>
                      {[
                        {
                          verdict: 'confirmed' as const,
                          label: 'Correto',
                          icon: 'checkmark-circle-outline' as const,
                          color: Colors.success,
                        },
                        {
                          verdict: 'unsure' as const,
                          label: 'Incerto',
                          icon: 'help-circle-outline' as const,
                          color: Colors.warning,
                        },
                        {
                          verdict: 'incorrect' as const,
                          label: 'Incorreto',
                          icon: 'close-circle-outline' as const,
                          color: Colors.error,
                        },
                      ].map((fb) => (
                        <TouchableOpacity
                          key={fb.verdict}
                          style={[styles.feedbackBtn, { borderColor: `${fb.color}50` }]}
                          onPress={() => submitFeedback(fb.verdict)}
                          activeOpacity={0.75}
                        >
                          <Ionicons name={fb.icon} size={17} color={fb.color} />
                          <Text style={[styles.feedbackBtnText, { color: fb.color }]}>
                            {fb.label}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </View>
              ) : (
                <View style={styles.temporaryBox}>
                  <Ionicons name="cloud-offline-outline" size={18} color={Colors.warning} />
                  <Text style={styles.temporaryText}>
                    Resultado temporario. A analise foi feita, mas o historico e o feedback ficam
                    indisponiveis ate o banco responder novamente.
                  </Text>
                </View>
              )}

              {/* Action buttons */}
              <View style={styles.resultActions}>
                {identificationSaved && (
                  <TouchableOpacity
                    style={styles.actionBtnPrimary}
                    onPress={() => router.push(`/identification/${result.identification.id}`)}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="document-text-outline" size={16} color="#FFF" />
                    <Text style={styles.actionBtnPrimaryText}>Ficha completa</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={styles.actionBtnSecondary}
                  onPress={handlePdf}
                  disabled={isGeneratingPdf}
                >
                  {isGeneratingPdf ? (
                    <ActivityIndicator color={Colors.primary} size="small" />
                  ) : (
                    <Ionicons name="download-outline" size={18} color={Colors.primary} />
                  )}
                  <Text style={styles.actionBtnSecondaryText}>PDF</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.actionBtnSecondary} onPress={reset}>
                  <Ionicons name="add-outline" size={18} color={Colors.primary} />
                  <Text style={styles.actionBtnSecondaryText}>Nova</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}

        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },

  header: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 12 },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: Colors.text,
    letterSpacing: -0.5,
    marginBottom: 10,
  },
  locationRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  biomePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  biomePillIcon: { fontSize: 13 },
  biomePillText: { fontSize: 12, fontWeight: '600' },
  statePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  statePillText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
  },

  // Upload section
  uploadSection: { paddingHorizontal: 20 },
  uploadArea: {
    backgroundColor: Colors.surface,
    borderRadius: 24,
    padding: 36,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: Colors.border,
    borderStyle: 'dashed',
    gap: 10,
    marginBottom: 16,
  },
  uploadIconRing: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: Colors.primaryTint,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  uploadTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: Colors.text,
    textAlign: 'center',
  },
  uploadSub: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 21,
  },
  uploadBtns: { flexDirection: 'row', gap: 12, marginBottom: 24 },
  uploadBtnCamera: {
    flex: 1,
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  uploadBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
  },
  uploadBtnText: { color: '#FFF', fontSize: 16, fontWeight: '700' },
  uploadBtnGallery: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    borderRadius: 16,
    backgroundColor: Colors.surface,
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  uploadBtnGalleryText: {
    color: Colors.primary,
    fontSize: 16,
    fontWeight: '700',
  },

  // Tips
  tipsCard: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  tipsTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  tipsTitle: { fontSize: 14, fontWeight: '700', color: Colors.text },
  tipRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 10,
  },
  tipDot: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: Colors.primaryTint,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  tipText: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 20,
    flex: 1,
    paddingTop: 4,
  },

  // Images section
  imagesSection: { paddingHorizontal: 20 },
  primaryImageWrap: { borderRadius: 20, overflow: 'hidden', marginBottom: 12 },
  primaryImage: { width: '100%', height: 220, backgroundColor: Colors.border },
  primaryImageOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 80,
    justifyContent: 'flex-end',
    padding: 12,
  },
  primaryImageBadges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  biomeBadge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 7 },
  biomeBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#FFF',
    letterSpacing: 1.2,
  },
  locationContextBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  locationContextBadgeActive: { backgroundColor: 'rgba(255,255,255,0.95)' },
  locationContextBadgeInactive: { backgroundColor: 'rgba(0,0,0,0.4)' },
  locationContextBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.9)',
  },

  photosHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  photosCount: { fontSize: 14, fontWeight: '700', color: Colors.text },
  photoActions: { flexDirection: 'row', gap: 8 },
  photoActionBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  photoActionBtnDanger: {
    borderColor: `${Colors.error}40`,
    backgroundColor: Colors.errorTint,
  },

  thumbnailRow: { gap: 10, paddingBottom: 8 },
  thumbnailCard: {
    width: 170,
    backgroundColor: Colors.surface,
    borderRadius: 14,
    padding: 9,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  thumbnail: {
    width: '100%',
    height: 90,
    borderRadius: 9,
    backgroundColor: Colors.border,
  },
  removeThumb: {
    position: 'absolute',
    top: 15,
    right: 15,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sourceBadge: {
    position: 'absolute',
    top: 15,
    left: 15,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  thumbnailLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.text,
    marginTop: 7,
    marginBottom: 5,
  },
  organRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  organChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: `${Colors.primary}30`,
    backgroundColor: Colors.primarySubtle,
  },
  organChipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  organChipText: { fontSize: 9, fontWeight: '700', color: Colors.primary },

  // Identify button
  identifyBtn: {
    marginHorizontal: 20,
    marginTop: 16,
    borderRadius: 18,
    overflow: 'hidden',
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 7,
  },
  identifyBtnLoading: { opacity: 0.7 },
  identifyBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 18,
  },
  identifyBtnText: { fontSize: 18, fontWeight: '700', color: '#FFF' },

  // Result
  resultContainer: {
    marginHorizontal: 20,
    marginTop: 16,
    backgroundColor: Colors.surface,
    borderRadius: 24,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 14,
    elevation: 5,
  },
  resultTopBar: { padding: 20, paddingBottom: 16 },
  resultNameBlock: { gap: 4 },
  categoryTag: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginBottom: 6,
  },
  categoryTagText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  resultCommonName: {
    fontSize: 24,
    fontWeight: '800',
    color: Colors.text,
    letterSpacing: -0.5,
  },
  resultScientificName: {
    fontSize: 15,
    fontStyle: 'italic',
    color: Colors.textSecondary,
  },
  resultFamily: { fontSize: 13, color: Colors.textTertiary },
  resultBody: { padding: 20, paddingTop: 16 },

  // Confidence
  confidenceSection: { marginBottom: 14 },
  confidenceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  confidenceLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
    letterSpacing: 0.5,
  },
  confidenceValue: { fontSize: 16, fontWeight: '800' },
  confidenceBarWrap: {
    height: 7,
    backgroundColor: Colors.borderLight,
    borderRadius: 4,
    overflow: 'hidden',
  },
  confidenceFill: { height: '100%', borderRadius: 4 },

  warningBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: Colors.warningTint,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: `${Colors.warning}30`,
    marginBottom: 14,
  },
  warningText: {
    flex: 1,
    fontSize: 12,
    color: Colors.textSecondary,
    lineHeight: 19,
  },

  metaChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 18,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  metaChipText: { fontSize: 12, fontWeight: '600' },

  infoSection: {
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
    paddingTop: 14,
    marginTop: 14,
  },
  infoSectionTitle: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.textTertiary,
    letterSpacing: 1.5,
    marginBottom: 7,
  },
  infoSectionText: { fontSize: 14, color: Colors.text, lineHeight: 23 },

  managementSection: {
    backgroundColor: Colors.warningTint,
    borderRadius: 14,
    padding: 14,
    marginTop: 14,
    borderWidth: 1,
    borderColor: `${Colors.warning}20`,
  },
  managementHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 7,
  },
  managementTitle: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.warning,
    letterSpacing: 1.5,
  },

  similarItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  similarDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: Colors.primary,
    flexShrink: 0,
  },
  similarText: { fontSize: 13, color: Colors.text, flex: 1 },

  sourcesSection: {
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  sourcesLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: Colors.textTertiary,
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  sourcesText: { fontSize: 12, color: Colors.textSecondary, lineHeight: 19 },

  // Feedback
  feedbackBox: {
    marginTop: 20,
    padding: 16,
    borderRadius: 14,
    backgroundColor: Colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  feedbackTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 12,
    textAlign: 'center',
  },
  feedbackDone: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  feedbackDoneText: { fontSize: 13, color: Colors.success, fontWeight: '600' },
  feedbackBtns: { flexDirection: 'row', gap: 8 },
  feedbackBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1.5,
    backgroundColor: Colors.surface,
  },
  feedbackBtnText: { fontSize: 11, fontWeight: '700' },
  temporaryBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginTop: 20,
    padding: 14,
    borderRadius: 14,
    backgroundColor: Colors.warningTint,
    borderWidth: 1,
    borderColor: `${Colors.warning}30`,
  },
  temporaryText: {
    flex: 1,
    fontSize: 12,
    color: Colors.textSecondary,
    lineHeight: 19,
  },

  // Action buttons
  resultActions: { flexDirection: 'row', gap: 10, marginTop: 18 },
  actionBtnPrimary: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: Colors.primary,
    borderRadius: 14,
    paddingVertical: 13,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
  },
  actionBtnPrimaryText: { color: '#FFF', fontWeight: '700', fontSize: 14 },
  actionBtnSecondary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderWidth: 2,
    borderColor: Colors.primary,
    borderRadius: 14,
    paddingVertical: 13,
  },
  actionBtnSecondaryText: {
    color: Colors.primary,
    fontWeight: '700',
    fontSize: 13,
  },
});
