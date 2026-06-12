import { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Switch,
  Image,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors } from '../../constants/colors';
import { useAuthStore } from '../../stores/auth.store';
import { authApi } from '../../services/api';

const logoHorizontal = require('../../assets/images/logo-horizontal.png');

interface ProfileStats {
  _count: { identifications: number; chatSessions: number; properties: number };
}

export default function ProfileScreen() {
  const { user, logout, updateMode, isGuest } = useAuthStore();
  const [stats, setStats] = useState<ProfileStats | null>(null);
  const [isAgro, setIsAgro] = useState(user?.mode === 'AGRONOMIST');

  useEffect(() => {
    if (!isGuest) {
      authApi.getProfile().then(({ data }) => setStats(data)).catch(() => {});
    }
  }, [isGuest]);

  const handleModeToggle = async () => {
    const newMode = isAgro ? 'OWNER' : 'AGRONOMIST';
    try {
      await updateMode(newMode);
      setIsAgro(!isAgro);
    } catch {
      Alert.alert('Erro', 'Não foi possível alterar o modo.');
    }
  };

  const handleLogout = () => {
    Alert.alert('Sair da conta', 'Deseja encerrar sua sessão?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Sair', style: 'destructive', onPress: logout },
    ]);
  };

  const initial = user?.name?.charAt(0).toUpperCase() ?? '?';

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>

        {/* Hero */}
        <LinearGradient
          colors={[Colors.primaryDark, Colors.primary]}
          style={styles.hero}
        >
          <View style={styles.heroAvatar}>
            {user?.avatarUrl ? (
              <Image source={{ uri: user.avatarUrl }} style={styles.heroAvatarImage} />
            ) : (
              <Text style={styles.heroAvatarText}>{initial}</Text>
            )}
          </View>
          <Text style={styles.heroName}>{user?.name}</Text>
          {!isGuest && user?.email ? (
            <Text style={styles.heroEmail}>{user.email}</Text>
          ) : (
            <Text style={styles.heroEmail}>Visitante · sem cadastro</Text>
          )}
          <View style={[styles.heroBadge, { backgroundColor: isAgro ? 'rgba(42,106,196,0.3)' : 'rgba(255,255,255,0.15)' }]}>
            <Text style={styles.heroBadgeText}>
              {isAgro ? '🔬 Modo Agrônomo' : '🌾 Modo Proprietário'}
            </Text>
          </View>
          {user?.authProvider?.includes('google') && (
            <View style={styles.googleBadge}>
              <Ionicons name="logo-google" size={13} color="#FFF" />
              <Text style={styles.googleBadgeText}>Conta Google</Text>
            </View>
          )}
        </LinearGradient>

        {/* Stats */}
        {stats && (
          <View style={styles.statsCard}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{stats._count.identifications}</Text>
              <Text style={styles.statLabel}>Identificações</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{stats._count.chatSessions}</Text>
              <Text style={styles.statLabel}>Conversas</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{stats._count.properties}</Text>
              <Text style={styles.statLabel}>Propriedades</Text>
            </View>
          </View>
        )}

        {/* Settings */}
        <Text style={styles.sectionLabel}>CONFIGURAÇÕES</Text>
        <View style={styles.settingsCard}>
          <View style={styles.settingRow}>
            <View style={[styles.settingIconWrap, { backgroundColor: Colors.primaryTint }]}>
              <Ionicons name="person-outline" size={18} color={Colors.primary} />
            </View>
            <View style={styles.settingContent}>
              <Text style={styles.settingLabel}>Modo de uso</Text>
              <Text style={styles.settingDesc}>
                {isAgro ? 'Terminologia técnica e científica' : 'Linguagem prática de campo'}
              </Text>
            </View>
            <Switch
              value={isAgro}
              onValueChange={handleModeToggle}
              trackColor={{ false: Colors.border, true: `${Colors.info}80` }}
              thumbColor={isAgro ? Colors.info : Colors.textTertiary}
            />
          </View>

          <View style={styles.settingDivider} />

          <TouchableOpacity
            style={styles.settingRow}
            activeOpacity={0.7}
            onPress={() => Alert.alert('Em breve', 'Notificações chegam na próxima versão.')}
          >
            <View style={[styles.settingIconWrap, { backgroundColor: Colors.accentTint }]}>
              <Ionicons name="notifications-outline" size={18} color={Colors.accent} />
            </View>
            <Text style={styles.settingLabel}>Notificações</Text>
            <View style={styles.settingBadge}>
              <Text style={styles.settingBadgeText}>Em breve</Text>
            </View>
          </TouchableOpacity>

          <View style={styles.settingDivider} />

          <TouchableOpacity
            style={styles.settingRow}
            activeOpacity={0.7}
            onPress={() => Alert.alert('Em breve', 'Modo offline planejado para v2.')}
          >
            <View style={[styles.settingIconWrap, { backgroundColor: Colors.infoTint }]}>
              <Ionicons name="cloud-download-outline" size={18} color={Colors.info} />
            </View>
            <Text style={styles.settingLabel}>Modo offline</Text>
            <View style={styles.settingBadge}>
              <Text style={styles.settingBadgeText}>Em breve</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* About */}
        <Text style={styles.sectionLabel}>SOBRE O APP</Text>
        <View style={styles.settingsCard}>
          {[
            { icon: 'leaf-outline', label: 'Sobre o GeoFíto', route: '/legal/about', iconBg: Colors.primaryTint, iconColor: Colors.primary },
            { icon: 'shield-checkmark-outline', label: 'Privacidade e LGPD', route: '/legal/privacy', iconBg: Colors.successTint, iconColor: Colors.success },
            { icon: 'document-text-outline', label: 'Termos de uso', route: '/legal/terms', iconBg: Colors.infoTint, iconColor: Colors.info },
          ].map((item, i) => (
            <View key={item.route}>
              {i > 0 && <View style={styles.settingDivider} />}
              <TouchableOpacity
                style={styles.settingRow}
                activeOpacity={0.7}
                onPress={() => router.push(item.route as any)}
              >
                <View style={[styles.settingIconWrap, { backgroundColor: item.iconBg }]}>
                  <Ionicons name={item.icon as any} size={18} color={item.iconColor} />
                </View>
                <Text style={styles.settingLabel}>{item.label}</Text>
                <Ionicons name="chevron-forward" size={15} color={Colors.textTertiary} />
              </TouchableOpacity>
            </View>
          ))}
          <View style={styles.settingDivider} />
          <View style={styles.settingRow}>
            <View style={[styles.settingIconWrap, { backgroundColor: Colors.surfaceSecondary }]}>
              <Ionicons name="code-slash-outline" size={18} color={Colors.textTertiary} />
            </View>
            <Text style={styles.settingLabel}>Versão</Text>
            <Text style={styles.versionText}>1.0.0</Text>
          </View>
        </View>

        {/* Logout */}
        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout} activeOpacity={0.82}>
          <Ionicons name="log-out-outline" size={19} color={Colors.error} />
          <Text style={styles.logoutText}>Sair da conta</Text>
        </TouchableOpacity>

        {/* Footer */}
        <View style={styles.footer}>
          <Image source={logoHorizontal} style={styles.footerLogo} resizeMode="contain" />
        </View>

        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },

  hero: {
    paddingTop: 40,
    paddingBottom: 32,
    paddingHorizontal: 24,
    alignItems: 'center',
    gap: 6,
  },
  heroAvatar: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center', alignItems: 'center',
    borderWidth: 2, borderColor: 'rgba(255,255,255,0.3)',
    marginBottom: 6,
    overflow: 'hidden',
  },
  heroAvatarImage: { width: '100%', height: '100%' },
  heroAvatarText: { fontSize: 34, fontWeight: '800', color: '#FFF' },
  heroName: { fontSize: 22, fontWeight: '700', color: '#FFF', letterSpacing: -0.3 },
  heroEmail: { fontSize: 14, color: 'rgba(255,255,255,0.7)', marginBottom: 6 },
  heroBadge: {
    paddingHorizontal: 14, paddingVertical: 7,
    borderRadius: 20, marginTop: 2,
  },
  heroBadgeText: { fontSize: 13, fontWeight: '600', color: '#FFF' },
  googleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  googleBadgeText: { fontSize: 12, fontWeight: '700', color: '#FFF' },

  statsCard: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginTop: -20,
    backgroundColor: Colors.surface,
    borderRadius: 20,
    padding: 18,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  statItem: { flex: 1, alignItems: 'center', gap: 3 },
  statValue: { fontSize: 28, fontWeight: '800', color: Colors.primary, letterSpacing: -0.5 },
  statLabel: { fontSize: 11, color: Colors.textTertiary, fontWeight: '500' },
  statDivider: { width: 1, backgroundColor: Colors.borderLight, marginVertical: 4 },

  sectionLabel: {
    fontSize: 10, fontWeight: '800', color: Colors.textTertiary,
    letterSpacing: 2, paddingHorizontal: 24, marginBottom: 8, marginTop: 4,
  },
  settingsCard: {
    marginHorizontal: 20, marginBottom: 20,
    backgroundColor: Colors.surface,
    borderRadius: 20, overflow: 'hidden',
    borderWidth: 1, borderColor: Colors.borderLight,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 6, elevation: 2,
  },
  settingRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 16, paddingVertical: 14,
  },
  settingIconWrap: {
    width: 36, height: 36, borderRadius: 10,
    justifyContent: 'center', alignItems: 'center', flexShrink: 0,
  },
  settingContent: { flex: 1 },
  settingLabel: { fontSize: 15, color: Colors.text, fontWeight: '600', flex: 1 },
  settingDesc: { fontSize: 12, color: Colors.textTertiary, marginTop: 1 },
  settingDivider: { height: 1, backgroundColor: Colors.borderLight, marginLeft: 64 },
  settingBadge: {
    backgroundColor: Colors.surfaceSecondary,
    borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3,
  },
  settingBadgeText: { fontSize: 11, color: Colors.textTertiary, fontWeight: '600' },
  versionText: { fontSize: 14, color: Colors.textTertiary, fontWeight: '500' },

  logoutBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    marginHorizontal: 20, marginBottom: 8,
    paddingVertical: 16, borderRadius: 16,
    borderWidth: 1.5, borderColor: `${Colors.error}35`,
    backgroundColor: Colors.errorTint,
  },
  logoutText: { fontSize: 15, fontWeight: '700', color: Colors.error },

  footer: { alignItems: 'center', marginTop: 28, paddingHorizontal: 20 },
  footerLogo: { width: 170, height: 64, opacity: 0.72 },
});
