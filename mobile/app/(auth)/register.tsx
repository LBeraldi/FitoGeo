import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
  Image,
} from 'react-native';
import { Link, router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../constants/colors';
import { useAuthStore } from '../../stores/auth.store';

const logoHorizontal = require('../../assets/images/logo-horizontal.png');

export default function RegisterScreen() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [mode, setMode] = useState<'OWNER' | 'AGRONOMIST'>('OWNER');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const { register } = useAuthStore();

  const handleRegister = async () => {
    if (!name || !email || !password) {
      Alert.alert('Atenção', 'Preencha todos os campos.');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Senha curta', 'A senha deve ter pelo menos 6 caracteres.');
      return;
    }
    if (!acceptedTerms) {
      Alert.alert('Termos', 'Leia e aceite os Termos de uso e a Política de privacidade para continuar.');
      return;
    }
    setLoading(true);
    try {
      await register(name.trim(), email.trim().toLowerCase(), password, mode);
      router.replace('/(tabs)');
    } catch (error) {
      Alert.alert('Erro ao cadastrar', error instanceof Error ? error.message : 'Tente novamente');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <LinearGradient
        colors={[Colors.primaryDark, Colors.primary]}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
              <Ionicons name="arrow-back" size={20} color="rgba(255,255,255,0.8)" />
            </TouchableOpacity>
            <View style={styles.logoPill}>
              <Image source={logoHorizontal} style={styles.logoImage} resizeMode="contain" />
            </View>
            <Text style={styles.headerSub}>Criar conta</Text>
          </View>

          {/* Card */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Criar sua conta</Text>

            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Nome completo</Text>
              <View style={styles.inputWrap}>
                <Ionicons name="person-outline" size={17} color={Colors.textTertiary} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  value={name}
                  onChangeText={setName}
                  placeholder="João da Silva"
                  placeholderTextColor={Colors.textTertiary}
                  autoCapitalize="words"
                />
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Email</Text>
              <View style={styles.inputWrap}>
                <Ionicons name="mail-outline" size={17} color={Colors.textTertiary} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  value={email}
                  onChangeText={setEmail}
                  placeholder="seu@email.com"
                  placeholderTextColor={Colors.textTertiary}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Senha</Text>
              <View style={styles.inputWrap}>
                <Ionicons name="lock-closed-outline" size={17} color={Colors.textTertiary} style={styles.inputIcon} />
                <TextInput
                  style={[styles.input, { paddingRight: 44 }]}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Mínimo 6 caracteres"
                  placeholderTextColor={Colors.textTertiary}
                  secureTextEntry={!showPassword}
                />
                <TouchableOpacity style={styles.eyeBtn} onPress={() => setShowPassword((v) => !v)}>
                  <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={17} color={Colors.textTertiary} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Mode selection */}
            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Perfil de uso</Text>
              <View style={styles.modeRow}>
                {[
                  { value: 'OWNER' as const, emoji: '🌾', label: 'Proprietário', sub: 'Linguagem prática' },
                  { value: 'AGRONOMIST' as const, emoji: '🔬', label: 'Agrônomo', sub: 'Dados técnicos' },
                ].map((m) => {
                  const active = mode === m.value;
                  return (
                    <TouchableOpacity
                      key={m.value}
                      style={[styles.modeCard, active && styles.modeCardActive]}
                      onPress={() => setMode(m.value)}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.modeEmoji}>{m.emoji}</Text>
                      <Text style={[styles.modeLabel, active && styles.modeLabelActive]}>{m.label}</Text>
                      <Text style={[styles.modeSub, active && styles.modeSubActive]}>{m.sub}</Text>
                      {active && (
                        <View style={styles.modeCheck}>
                          <Ionicons name="checkmark" size={12} color="#FFF" />
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Terms */}
            <TouchableOpacity
              style={[styles.termsRow, acceptedTerms && styles.termsRowActive]}
              onPress={() => setAcceptedTerms((v) => !v)}
              activeOpacity={0.8}
            >
              <View style={[styles.checkbox, acceptedTerms && styles.checkboxActive]}>
                {acceptedTerms && <Ionicons name="checkmark" size={13} color="#FFF" />}
              </View>
              <Text style={styles.termsText}>
                Li e aceito os{' '}
                <Link href={'/legal/terms' as any} onPress={(e) => e.stopPropagation()}>
                  <Text style={styles.termsLink}>Termos de uso</Text>
                </Link>
                {' '}e a{' '}
                <Link href={'/legal/privacy' as any} onPress={(e) => e.stopPropagation()}>
                  <Text style={styles.termsLink}>Política de privacidade</Text>
                </Link>
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.registerBtn, (loading || !acceptedTerms) && styles.registerBtnDisabled]}
              onPress={handleRegister}
              disabled={loading || !acceptedTerms}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <>
                  <Ionicons name="person-add-outline" size={20} color="#FFF" />
                  <Text style={styles.registerBtnText}>Criar conta</Text>
                </>
              )}
            </TouchableOpacity>

            <View style={styles.loginRow}>
              <Text style={styles.loginText}>Já tem conta? </Text>
              <Link href="/(auth)/login">
                <Text style={styles.loginLink}>Entrar</Text>
              </Link>
            </View>
          </View>
        </ScrollView>
      </LinearGradient>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, padding: 24, paddingTop: 56, paddingBottom: 32 },

  header: { alignItems: 'center', marginBottom: 28, gap: 4 },
  backBtn: {
    position: 'absolute', left: -8, top: 0,
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center', alignItems: 'center',
  },
  logoPill: {
    width: 220,
    height: 72,
    borderRadius: 20,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.38)',
  },
  logoImage: { width: '100%', height: 54 },
  headerSub: { fontSize: 14, color: 'rgba(255,255,255,0.6)', fontWeight: '500' },

  card: {
    backgroundColor: Colors.surface,
    borderRadius: 28, padding: 28,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.25, shadowRadius: 20, elevation: 12,
  },
  cardTitle: { fontSize: 20, fontWeight: '800', color: Colors.text, marginBottom: 22, letterSpacing: -0.3 },

  field: { marginBottom: 16 },
  fieldLabel: {
    fontSize: 12, fontWeight: '700', color: Colors.textSecondary,
    marginBottom: 7, letterSpacing: 0.4,
  },
  inputWrap: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.background, borderRadius: 14,
    borderWidth: 1.5, borderColor: Colors.border,
  },
  inputIcon: { marginLeft: 14 },
  input: {
    flex: 1, paddingHorizontal: 12, paddingVertical: 14,
    fontSize: 16, color: Colors.text,
  },
  eyeBtn: { padding: 14 },

  modeRow: { flexDirection: 'row', gap: 12 },
  modeCard: {
    flex: 1, borderRadius: 16, padding: 14, alignItems: 'center', gap: 4,
    backgroundColor: Colors.background,
    borderWidth: 2, borderColor: Colors.border,
  },
  modeCardActive: {
    borderColor: Colors.primary, backgroundColor: Colors.primaryTint,
  },
  modeEmoji: { fontSize: 26, marginBottom: 2 },
  modeLabel: { fontSize: 14, fontWeight: '700', color: Colors.textSecondary },
  modeLabelActive: { color: Colors.primary },
  modeSub: { fontSize: 11, color: Colors.textTertiary, textAlign: 'center' },
  modeSubActive: { color: Colors.primaryLight },
  modeCheck: {
    position: 'absolute', top: 8, right: 8,
    width: 20, height: 20, borderRadius: 10,
    backgroundColor: Colors.primary, justifyContent: 'center', alignItems: 'center',
  },

  termsRow: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 12,
    backgroundColor: Colors.background, borderRadius: 14,
    borderWidth: 1.5, borderColor: Colors.border,
    padding: 14, marginBottom: 16,
  },
  termsRowActive: { borderColor: `${Colors.primary}50`, backgroundColor: Colors.primarySubtle },
  checkbox: {
    width: 22, height: 22, borderRadius: 7,
    borderWidth: 2, borderColor: Colors.border,
    justifyContent: 'center', alignItems: 'center', flexShrink: 0, marginTop: 1,
  },
  checkboxActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  termsText: { flex: 1, color: Colors.textSecondary, fontSize: 13, lineHeight: 20 },
  termsLink: { color: Colors.primary, fontWeight: '700' },

  registerBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: Colors.primary, borderRadius: 16, paddingVertical: 16, marginTop: 4,
    shadowColor: Colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 10, elevation: 5,
  },
  registerBtnDisabled: { opacity: 0.55 },
  registerBtnText: { color: '#FFF', fontSize: 17, fontWeight: '700' },

  loginRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 20 },
  loginText: { color: Colors.textSecondary, fontSize: 14 },
  loginLink: { color: Colors.primary, fontSize: 14, fontWeight: '700' },
});
