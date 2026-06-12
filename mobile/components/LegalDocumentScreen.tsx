import { ScrollView, StyleSheet, Text, TouchableOpacity, View, Linking, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../constants/colors';
import { LEGAL_DOCUMENTS, LegalDocumentKey } from '../constants/legal';

export function LegalDocumentScreen({ documentKey }: { documentKey: LegalDocumentKey }) {
  const document = LEGAL_DOCUMENTS[documentKey];

  const openUrl = async (url: string) => {
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('Erro', 'Não foi possível abrir o link.');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.title}>{document.title}</Text>
          <Text style={styles.subtitle}>{document.subtitle}</Text>
          <Text style={styles.updated}>Atualizado em {document.updatedAt}</Text>
        </View>

        {document.sections.map((section) => (
          <View key={section.title} style={styles.section}>
            <Text style={styles.sectionTitle}>{section.title}</Text>
            {section.body && <Text style={styles.body}>{section.body}</Text>}
            {section.bullets?.map((item) => (
              <View key={item} style={styles.bulletRow}>
                <View style={styles.bullet} />
                <Text style={styles.bulletText}>{item}</Text>
              </View>
            ))}
          </View>
        ))}

        {document.links.length > 0 && (
          <View style={styles.linksBox}>
            <Text style={styles.linksTitle}>Fontes e referências</Text>
            {document.links.map((link) => (
              <TouchableOpacity key={link.url} style={styles.linkRow} onPress={() => openUrl(link.url)}>
                <Ionicons name="open-outline" size={16} color={Colors.primary} />
                <Text style={styles.linkText}>{link.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 20, paddingBottom: 40 },
  header: { marginBottom: 18 },
  title: { fontSize: 28, fontWeight: '700', color: Colors.text },
  subtitle: { fontSize: 15, color: Colors.textSecondary, lineHeight: 22, marginTop: 6 },
  updated: { fontSize: 12, color: Colors.textTertiary, marginTop: 8 },
  section: {
    backgroundColor: Colors.surface,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: Colors.primary, marginBottom: 8 },
  body: { fontSize: 14, color: Colors.text, lineHeight: 22 },
  bulletRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, marginBottom: 7 },
  bullet: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: Colors.primary,
    marginTop: 8,
  },
  bulletText: { flex: 1, fontSize: 14, color: Colors.text, lineHeight: 21 },
  linksBox: {
    backgroundColor: `${Colors.primary}10`,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: `${Colors.primary}25`,
  },
  linksTitle: { fontSize: 12, fontWeight: '700', color: Colors.primary, marginBottom: 8 },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 7 },
  linkText: { flex: 1, fontSize: 13, color: Colors.primary, fontWeight: '600' },
});
