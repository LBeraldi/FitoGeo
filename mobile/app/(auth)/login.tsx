import { useEffect, useState } from 'react';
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
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';
import { Colors } from '../../constants/colors';
import { useAuthStore } from '../../stores/auth.store';

const logoHorizontal = require('../../assets/images/logo-horizontal.png');
const GOOGLE_CLIENT_ID_PLACEHOLDER = 'google-client-id-not-configured.apps.googleusercontent.com';

WebBrowser.maybeCompleteAuthSession();

const getClientId = (value?: string) => {
  const trimmed = value?.trim();
  return trimmed || GOOGLE_CLIENT_ID_PLACEHOLDER;
};

const hasPlatformGoogleClientId = () => {
  if (Platform.OS === 'ios') return Boolean(process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim());
  if (Platform.OS === 'android') return Boolean(process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID?.trim());
  return Boolean(process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim());
};

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const { login, loginWithGoogle, loginAsGuest } = useAuthStore();
  const googleConfigured = hasPlatformGoogleClientId();

  const [googleRequest, googleResponse, promptGoogleAsync] = Google.useIdTokenAuthRequest({
    androidClientId: getClientId(process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID),
    iosClientId: getClientId(process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID),
    webClientId: getClientId(process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID),
    selectAccount: true,
  });

  useEffect(() => {
    if (!googleResponse) return;

    if (googleResponse.type !== 'success') {
      setGoogleLoading(false);
      return;
    }

    const idToken = googleResponse.params.id_token;
    if (!idToken) {
      setGoogleLoading(false);
      Alert.alert('Google', 'Não foi possível obter o token da conta Google.');
      return;
    }

    loginWithGoogle(idToken)
      .then(() => router.replace('/(tabs)'))
      .catch((error) => Alert.alert('Erro ao entrar com Google', error instanceof Error ? error.message : 'Tente novamente'))
      .finally(() => setGoogleLoading(false));
  }, [googleResponse]);

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('Atenção', 'Preencha email e senha para continuar.');
      return;
    }
    setLoading(true);
    try {
      await login(email.trim().toLowerCase(), password);
      router.replace('/(tabs)');
    } catch (error) {
      Alert.alert('Erro ao entrar', error instanceof Error ? error.message : 'Tente novamente');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (!googleConfigured) {
      Alert.alert(
        'Google não configurado',
        'Preencha os Client IDs em mobile/.env e backend/.env, reinicie o Expo e tente novamente.'
      );
      return;
    }

    if (!googleRequest) {
      Alert.alert('Google', 'A autenticação ainda está carregando. Tente novamente em instantes.');
      return;
    }

    setGoogleLoading(true);
    const result = await promptGoogleAsync();
    if (result.type !== 'success') setGoogleLoading(false);
  };

  const continueGuestLogin = async () => {
    setLoading(true);
    try {
      await loginAsGuest();
      router.replace('/(tabs)');
    } catch (error) {
      Alert.alert('Erro', error instanceof Error ? error.message : 'Tente novamente');
    } finally {
      setLoading(false);
    }
  };

  const handleGuestLogin = () => {
    Alert.alert(
      'Entrar sem cadastro',
      'Ao continuar como visitante, você aceita os Termos de uso e a Política de privacidade do GeoFíto.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Continuar', onPress: continueGuestLogin },
      ]
    );
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <LinearGradient
        colors={[Colors.primaryDark, Colors.primary]}
        style={styles.gradient}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Logo */}
          <View style={styles.logoSection}>
            <View style={styles.logoCard}>
              <Image source={logoHorizontal} style={styles.logoImage} resizeMode="contain" />
            </View>
          </View>

          {/* Card */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Entrar na conta</Text>

            <TouchableOpacity
              style={[styles.googleBtn, (loading || googleLoading) && styles.loginBtnDisabled]}
              onPress={handleGoogleLogin}
              disabled={loading || googleLoading}
              activeOpacity={0.82}
            >
              {googleLoading ? (
                <ActivityIndicator color={Colors.text} />
              ) : (
                <>
                  <Ionicons name="logo-google" size={20} color={Colors.text} />
                  <Text style={styles.googleBtnText}>Continuar com Google</Text>
                </>
              )}
            </TouchableOpacity>

            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>ou</Text>
              <View style={styles.dividerLine} />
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
                  autoCorrect={false}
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
                  placeholder="••••••••"
                  placeholderTextColor={Colors.textTertiary}
                  secureTextEntry={!showPassword}
                />
                <TouchableOpacity
                  style={styles.eyeBtn}
                  onPress={() => setShowPassword((v) => !v)}
                >
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={17}
                    color={Colors.textTertiary}
                  />
                </TouchableOpacity>
              </View>
            </View>

            <TouchableOpacity
              style={[styles.loginBtn, loading && styles.loginBtnDisabled]}
              onPress={handleLogin}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <>
                  <Ionicons name="log-in-outline" size={20} color="#FFF" />
                  <Text style={styles.loginBtnText}>Entrar</Text>
                </>
              )}
            </TouchableOpacity>

            <View style={styles.registerRow}>
              <Text style={styles.registerText}>Ainda não tem conta? </Text>
              <Link href="/(auth)/register">
                <Text style={styles.registerLink}>Cadastrar</Text>
              </Link>
            </View>

            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>visitante</Text>
              <View style={styles.dividerLine} />
            </View>

            <TouchableOpacity
              style={styles.guestBtn}
              onPress={handleGuestLogin}
              disabled={loading}
              activeOpacity={0.75}
            >
              <Ionicons name="person-outline" size={18} color={Colors.textSecondary} />
              <Text style={styles.guestBtnText}>Entrar sem cadastro</Text>
            </TouchableOpacity>

            <Text style={styles.legalText}>
              Ao usar o GeoFíto, você concorda com os{' '}
              <Link href={'/legal/terms' as any}>
                <Text style={styles.legalLink}>Termos</Text>
              </Link>
              {' '}e a{' '}
              <Link href={'/legal/privacy' as any}>
                <Text style={styles.legalLink}>Privacidade</Text>
              </Link>
              .
            </Text>
          </View>
        </ScrollView>
      </LinearGradient>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  gradient: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 24, paddingTop: 48, paddingBottom: 32 },

  logoSection: { alignItems: 'center', marginBottom: 32 },
  logoCard: {
    width: '100%',
    maxWidth: 330,
    height: 112,
    borderRadius: 24,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.42)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 8,
  },
  logoImage: { width: '100%', height: 86 },

  card: {
    backgroundColor: Colors.surface,
    borderRadius: 28,
    padding: 28,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 12,
  },
  cardTitle: { fontSize: 22, fontWeight: '800', color: Colors.text, marginBottom: 24, letterSpacing: -0.3 },

  field: { marginBottom: 16 },
  fieldLabel: {
    fontSize: 12, fontWeight: '700', color: Colors.textSecondary,
    marginBottom: 7, letterSpacing: 0.4,
  },
  inputWrap: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.background,
    borderRadius: 14, borderWidth: 1.5, borderColor: Colors.border,
  },
  inputIcon: { marginLeft: 14 },
  input: {
    flex: 1,
    paddingHorizontal: 12, paddingVertical: 14,
    fontSize: 16, color: Colors.text,
  },
  eyeBtn: { padding: 14 },

  loginBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: Colors.primary,
    borderRadius: 16, paddingVertical: 16, marginTop: 8,
    shadowColor: Colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 10, elevation: 5,
  },
  loginBtnDisabled: { opacity: 0.6 },
  loginBtnText: { color: '#FFF', fontSize: 17, fontWeight: '700' },
  googleBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    backgroundColor: Colors.surfaceSecondary,
    borderRadius: 16, paddingVertical: 15,
    borderWidth: 1.5, borderColor: Colors.border,
    marginBottom: 2,
  },
  googleBtnText: { color: Colors.text, fontSize: 16, fontWeight: '700' },

  registerRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 18 },
  registerText: { color: Colors.textSecondary, fontSize: 14 },
  registerLink: { color: Colors.primary, fontSize: 14, fontWeight: '700' },

  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 18 },
  dividerLine: { flex: 1, height: 1, backgroundColor: Colors.borderLight },
  dividerText: { fontSize: 13, color: Colors.textTertiary, fontWeight: '500' },

  guestBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingVertical: 14, borderRadius: 14,
    backgroundColor: Colors.surfaceSecondary,
    borderWidth: 1.5, borderColor: Colors.border,
  },
  guestBtnText: { color: Colors.textSecondary, fontSize: 15, fontWeight: '600' },

  legalText: {
    color: Colors.textTertiary, fontSize: 11, lineHeight: 17,
    textAlign: 'center', marginTop: 18,
  },
  legalLink: { color: Colors.primary, fontWeight: '700' },
});
