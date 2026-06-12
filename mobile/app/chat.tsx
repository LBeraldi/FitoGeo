import { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Colors } from '../constants/colors';
import { useBiomeStore } from '../stores/biome.store';
import { useAuthStore } from '../stores/auth.store';
import { API_ORIGIN, chatApi } from '../services/api';
import { BIOME_ICONS } from '../constants/biomes';

const logoMark = require('../assets/images/logo-mark.png');

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  imageUrl?: string;
  createdAt: string;
}

const SUGGESTIONS = [
  'Como faço o CAR?',
  'Qual a Reserva Legal aqui?',
  'Como identificar ferrugem?',
  'Posso desmatar para plantar?',
];

export default function ChatScreen() {
  const { currentBiome } = useBiomeStore();
  const { user } = useAuthStore();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const flatListRef = useRef<FlatList>(null);

  const biomeColor = currentBiome
    ? (Colors.biomes as Record<string, string>)[currentBiome.name] || Colors.primary
    : Colors.primary;

  useEffect(() => {
    initSession();
  }, []);

  const initSession = async () => {
    try {
      const { data } = await chatApi.createSession({
        biome: currentBiome?.name,
        title: `${currentBiome?.name || 'Conversa'} · ${new Date().toLocaleDateString('pt-BR')}`,
      });
      setSessionId(data.id);
      setMessages([{
        id: 'welcome',
        role: 'assistant',
        content: `Olá! Sou a assistente do GeoFito.\n\n${currentBiome
          ? `Você está no ${currentBiome.name}. Posso ajudar com identificação de espécies, legislação ambiental, manejo de pragas e muito mais.`
          : 'Posso ajudar com identificação de espécies, legislação ambiental e manejo de pragas.'
        }\n\nEnvie uma foto ou faça sua pergunta.`,
        createdAt: new Date().toISOString(),
      }]);
    } catch {
      Alert.alert('Erro', 'Não foi possível iniciar a conversa.');
    }
  };

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
      allowsEditing: true,
    });
    if (!result.canceled) setSelectedImage(result.assets[0].uri);
  };

  const sendMessage = async () => {
    if ((!input.trim() && !selectedImage) || !sessionId) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input.trim() || 'O que é isso?',
      imageUrl: selectedImage || undefined,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    const msgContent = input.trim();
    setInput('');
    const imgToSend = selectedImage;
    setSelectedImage(null);
    setIsLoading(true);

    try {
      const formData = new FormData();
      formData.append('sessionId', sessionId);
      formData.append('message', msgContent || 'Identifique o que está nesta imagem');
      if (imgToSend) {
        formData.append('image', { uri: imgToSend, type: 'image/jpeg', name: 'chat_image.jpg' } as any);
      }
      const { data } = await chatApi.sendMessage(formData);
      setMessages((prev) => [...prev, {
        id: data.message.id,
        role: 'assistant',
        content: data.message.content,
        createdAt: data.message.createdAt,
      }]);
    } catch (error) {
      Alert.alert('Erro', error instanceof Error ? error.message : 'Tente novamente');
    } finally {
      setIsLoading(false);
    }

    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
  };

  const renderMessage = ({ item }: { item: Message }) => {
    const isUser = item.role === 'user';
    const time = new Date(item.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

    return (
      <View style={[styles.messageRow, isUser ? styles.messageRowUser : styles.messageRowAssistant]}>
        {!isUser && (
          <View style={styles.avatar}>
            <Image source={logoMark} style={styles.avatarLogo} resizeMode="contain" />
          </View>
        )}
        <View style={styles.bubbleWrap}>
          <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleAssistant]}>
            {item.imageUrl && (
              <Image
                source={{ uri: item.imageUrl.startsWith('http') ? item.imageUrl : `${API_ORIGIN}${item.imageUrl}` }}
                style={styles.messageImage}
              />
            )}
            <Text style={[styles.messageText, isUser && styles.messageTextUser]}>
              {item.content}
            </Text>
          </View>
          <Text style={[styles.messageTime, isUser && styles.messageTimeUser]}>{time}</Text>
        </View>
      </View>
    );
  };

  const canSend = (input.trim().length > 0 || selectedImage !== null) && !isLoading;

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      {/* Biome context bar */}
      {currentBiome && (
        <View style={[styles.contextBar, { borderBottomColor: `${biomeColor}25` }]}>
          <View style={[styles.contextBiomeDot, { backgroundColor: biomeColor }]} />
          <Text style={styles.contextBiomeText}>
            {BIOME_ICONS[currentBiome.name]} {currentBiome.name}
          </Text>
          <Text style={styles.contextModeDot}>·</Text>
          <Text style={styles.contextModeText}>
            {user?.mode === 'AGRONOMIST' ? 'Agrônomo' : 'Proprietário'}
          </Text>
        </View>
      )}

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={100}
      >
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={renderMessage}
          contentContainerStyle={styles.messagesList}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd()}
          showsVerticalScrollIndicator={false}
          ListFooterComponent={
            isLoading ? (
              <View style={styles.typingRow}>
                <View style={styles.avatar}>
                  <Image source={logoMark} style={styles.avatarLogo} resizeMode="contain" />
                </View>
                <View style={styles.typingBubble}>
                  <View style={styles.typingDots}>
                    <View style={[styles.typingDot, { backgroundColor: Colors.textTertiary }]} />
                    <View style={[styles.typingDot, { backgroundColor: Colors.textTertiary, opacity: 0.6 }]} />
                    <View style={[styles.typingDot, { backgroundColor: Colors.textTertiary, opacity: 0.3 }]} />
                  </View>
                </View>
              </View>
            ) : null
          }
        />

        {/* Quick suggestions */}
        {messages.length <= 1 && (
          <View style={styles.suggestionsWrap}>
            <Text style={styles.suggestionsLabel}>Sugestões</Text>
            <View style={styles.suggestionsRow}>
              {SUGGESTIONS.map((s) => (
                <TouchableOpacity
                  key={s}
                  style={styles.suggestion}
                  onPress={() => setInput(s)}
                  activeOpacity={0.75}
                >
                  <Text style={styles.suggestionText}>{s}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* Image preview */}
        {selectedImage && (
          <View style={styles.imagePreviewWrap}>
            <Image source={{ uri: selectedImage }} style={styles.imagePreview} />
            <TouchableOpacity onPress={() => setSelectedImage(null)} style={styles.imagePreviewRemove}>
              <Ionicons name="close-circle" size={22} color={Colors.error} />
            </TouchableOpacity>
            <Text style={styles.imagePreviewLabel}>Imagem selecionada</Text>
          </View>
        )}

        {/* Input bar */}
        <View style={styles.inputBar}>
          <TouchableOpacity style={styles.inputBarBtn} onPress={pickImage} activeOpacity={0.75}>
            <Ionicons name="image-outline" size={21} color={Colors.primary} />
          </TouchableOpacity>

          <TextInput
            style={styles.input}
            value={input}
            onChangeText={setInput}
            placeholder="Pergunte sobre espécies, legislação..."
            placeholderTextColor={Colors.textTertiary}
            multiline
            maxLength={1000}
          />

          <TouchableOpacity
            style={[styles.sendBtn, canSend && styles.sendBtnActive]}
            onPress={sendMessage}
            disabled={!canSend}
            activeOpacity={0.85}
          >
            <Ionicons name="send" size={17} color={canSend ? '#FFF' : Colors.textTertiary} />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },

  contextBar: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 16, paddingVertical: 10,
    backgroundColor: Colors.surface, borderBottomWidth: 1,
  },
  contextBiomeDot: { width: 8, height: 8, borderRadius: 4 },
  contextBiomeText: { fontSize: 13, fontWeight: '600', color: Colors.text },
  contextModeDot: { fontSize: 13, color: Colors.textTertiary },
  contextModeText: { fontSize: 12, color: Colors.textSecondary },

  messagesList: { paddingHorizontal: 16, paddingVertical: 16, paddingBottom: 8 },

  messageRow: { flexDirection: 'row', marginBottom: 14, alignItems: 'flex-end', gap: 10 },
  messageRowUser: { justifyContent: 'flex-end' },
  messageRowAssistant: { justifyContent: 'flex-start' },

  avatar: {
    width: 34, height: 34, borderRadius: 17,
    justifyContent: 'center', alignItems: 'center', flexShrink: 0,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    overflow: 'hidden',
  },
  avatarLogo: { width: 28, height: 28 },

  bubbleWrap: { maxWidth: '76%' },
  bubble: {
    borderRadius: 20, padding: 13,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 4, elevation: 1,
  },
  bubbleUser: {
    backgroundColor: Colors.primary,
    borderBottomRightRadius: 5,
  },
  bubbleAssistant: {
    backgroundColor: Colors.surface,
    borderBottomLeftRadius: 5,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  messageImage: {
    width: '100%', height: 160, borderRadius: 12, marginBottom: 8,
  },
  messageText: { fontSize: 15, color: Colors.text, lineHeight: 23 },
  messageTextUser: { color: '#FFF' },
  messageTime: { fontSize: 10, color: Colors.textTertiary, marginTop: 4, marginLeft: 4 },
  messageTimeUser: { textAlign: 'right', marginRight: 4, marginLeft: 0 },

  typingRow: {
    flexDirection: 'row', alignItems: 'flex-end', gap: 10,
    paddingHorizontal: 16, marginBottom: 14,
  },
  typingBubble: {
    backgroundColor: Colors.surface, borderRadius: 20, borderBottomLeftRadius: 5,
    padding: 14, borderWidth: 1, borderColor: Colors.borderLight,
  },
  typingDots: { flexDirection: 'row', gap: 4, alignItems: 'center' },
  typingDot: { width: 7, height: 7, borderRadius: 4 },

  suggestionsWrap: { paddingHorizontal: 16, paddingBottom: 8 },
  suggestionsLabel: {
    fontSize: 11, fontWeight: '700', color: Colors.textTertiary,
    letterSpacing: 0.5, marginBottom: 8,
  },
  suggestionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  suggestion: {
    paddingHorizontal: 14, paddingVertical: 8,
    backgroundColor: Colors.surface, borderRadius: 20,
    borderWidth: 1.5, borderColor: `${Colors.primary}30`,
  },
  suggestionText: { fontSize: 13, color: Colors.primary, fontWeight: '600' },

  imagePreviewWrap: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    marginHorizontal: 16, marginBottom: 8,
    backgroundColor: Colors.surface, borderRadius: 14, padding: 10,
    borderWidth: 1, borderColor: Colors.borderLight,
  },
  imagePreview: { width: 52, height: 52, borderRadius: 10 },
  imagePreviewRemove: {},
  imagePreviewLabel: { flex: 1, fontSize: 13, color: Colors.textSecondary, fontWeight: '500' },

  inputBar: {
    flexDirection: 'row', alignItems: 'flex-end', gap: 10,
    paddingHorizontal: 12, paddingVertical: 10,
    backgroundColor: Colors.surface,
    borderTopWidth: 1, borderTopColor: Colors.borderLight,
  },
  inputBarBtn: {
    width: 42, height: 42, borderRadius: 21,
    backgroundColor: Colors.primaryTint,
    justifyContent: 'center', alignItems: 'center',
  },
  input: {
    flex: 1,
    backgroundColor: Colors.background,
    borderRadius: 22,
    paddingHorizontal: 16, paddingVertical: 10,
    fontSize: 15, color: Colors.text,
    maxHeight: 120,
    borderWidth: 1, borderColor: Colors.border,
    lineHeight: 22,
  },
  sendBtn: {
    width: 42, height: 42, borderRadius: 21,
    backgroundColor: Colors.border,
    justifyContent: 'center', alignItems: 'center',
  },
  sendBtnActive: {
    backgroundColor: Colors.primary,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 4,
  },
});
