import { useHVACStore } from '@/hooks/use-hvac-store';
import Constants from 'expo-constants';
import * as Haptics from 'expo-haptics';
import { useCallback, useRef, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useColorScheme,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

function Section({
  title,
  children,
  isDark,
}: {
  title: string;
  children: React.ReactNode;
  isDark: boolean;
}) {
  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: isDark ? '#8E8E93' : '#6C6C70' }]}>
        {title}
      </Text>
      <View style={[styles.sectionCard, { backgroundColor: isDark ? '#1C1C1E' : '#FFFFFF' }]}>
        {children}
      </View>
    </View>
  );
}

function SettingsRow({
  label,
  value,
  isDark,
}: {
  label: string;
  value: string;
  isDark: boolean;
}) {
  return (
    <View style={styles.settingsRow}>
      <Text style={[styles.rowLabel, { color: isDark ? '#FFFFFF' : '#000000' }]}>{label}</Text>
      <Text style={[styles.rowValue, { color: isDark ? '#8E8E93' : '#6C6C70' }]}>{value}</Text>
    </View>
  );
}

export default function SettingsScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const { apiKey, alerts, actions } = useHVACStore();
  console.log({apiKey})

  const [inputKey, setInputKey] = useState(apiKey);
  const [saved, setSaved] = useState(false);
  const inputRef = useRef<TextInput>(null);

  const bgColor = isDark ? '#000000' : '#F2F2F7';
  const textColor = isDark ? '#FFFFFF' : '#000000';
  const inputBg = isDark ? '#2C2C2E' : '#F2F2F7';
  const inputColor = isDark ? '#FFFFFF' : '#000000';
  const placeholderColor = isDark ? '#48484A' : '#AEAEB2';

  const handleSave = useCallback(async () => {
    await actions.setApiKey(inputKey.trim());
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
    inputRef.current?.blur();
  }, [inputKey, actions]);

  const handleClearAcknowledged = useCallback(() => {
    Alert.alert(
      'Clear Acknowledged Alerts',
      'This will reset all acknowledged alerts so they reappear. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: () => {
            actions.refresh();
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          },
        },
      ],
    );
  }, [actions]);

  const appVersion = Constants.expoConfig?.version ?? '1.0.0';

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: bgColor }]} edges={['top']}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: textColor }]}>Settings</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* API Key Section */}
        <Section title="GOOGLE GEMINI AI (FREE)" isDark={isDark}>
          <View style={styles.apiKeyContent}>
            <Text style={[styles.apiKeyDescription, { color: isDark ? '#8E8E93' : '#6C6C70' }]}>
              Free AI analysis via Google Gemini. Get a free key at aistudio.google.com — no credit card needed.
            </Text>

            {!apiKey && (
              <View style={styles.warningBanner}>
                <Text style={styles.warningText}>
                  No API key — AI analysis unavailable. Anomaly detection still active.
                </Text>
              </View>
            )}

            <TextInput
              ref={inputRef}
              style={[
                styles.apiInput,
                {
                  backgroundColor: inputBg,
                  color: inputColor,
                  borderColor: inputKey.startsWith('AIza') ? '#34C759' : isDark ? '#3A3A3C' : '#D1D1D6',
                },
              ]}
              value={inputKey}
              onChangeText={setInputKey}
              placeholder="AIza..."
              placeholderTextColor={placeholderColor}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="done"
              onSubmitEditing={handleSave}
            />

            <Pressable
              onPress={handleSave}
              style={({ pressed }) => [
                styles.saveButton,
                {
                  backgroundColor: saved ? '#34C759' : '#007AFF',
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <Text style={styles.saveButtonText}>
                {saved ? '✓ Saved' : 'Save API Key'}
              </Text>
            </Pressable>

            <Text style={[styles.apiNote, { color: isDark ? '#48484A' : '#AEAEB2' }]}>
              Key is stored locally on device only. Set EXPO_PUBLIC_GEMINI_API_KEY in .env for automatic loading.
            </Text>
          </View>
        </Section>

        {/* Data Section */}
        <Section title="DATA & DETECTION" isDark={isDark}>
          <SettingsRow label="Detection method" value="Z-score + trend analysis" isDark={isDark} />
          <View style={[styles.rowDivider, { backgroundColor: isDark ? '#2C2C2E' : '#F2F2F7' }]} />
          <SettingsRow label="Min alert confidence" value="55%" isDark={isDark} />
          <View style={[styles.rowDivider, { backgroundColor: isDark ? '#2C2C2E' : '#F2F2F7' }]} />
          <SettingsRow label="Alert cooldown" value="30 minutes" isDark={isDark} />
          <View style={[styles.rowDivider, { backgroundColor: isDark ? '#2C2C2E' : '#F2F2F7' }]} />
          <SettingsRow label="Active alerts" value={`${alerts.length} unacknowledged`} isDark={isDark} />
          <View style={[styles.rowDivider, { backgroundColor: isDark ? '#2C2C2E' : '#F2F2F7' }]} />
          <SettingsRow label="Data window" value="96 readings (8 hours)" isDark={isDark} />
        </Section>

        {/* Actions */}
        <Section title="ACTIONS" isDark={isDark}>
          <Pressable
            onPress={handleClearAcknowledged}
            style={({ pressed }) => [styles.destructiveRow, { opacity: pressed ? 0.7 : 1 }]}
          >
            <Text style={styles.destructiveText}>Reset Acknowledged Alerts</Text>
          </Pressable>
        </Section>

        {/* About */}
        <Section title="ABOUT" isDark={isDark}>
          <SettingsRow label="App version" value={appVersion} isDark={isDark} />
          <View style={[styles.rowDivider, { backgroundColor: isDark ? '#2C2C2E' : '#F2F2F7' }]} />
          <SettingsRow label="HVAC units" value="5 monitored" isDark={isDark} />
          <View style={[styles.rowDivider, { backgroundColor: isDark ? '#2C2C2E' : '#F2F2F7' }]} />
          <SettingsRow label="AI model" value="Gemini 2.0 Flash Lite (free)" isDark={isDark} />
          <View style={[styles.rowDivider, { backgroundColor: isDark ? '#2C2C2E' : '#F2F2F7' }]} />
          <SettingsRow label="Expo SDK" value="56" isDark={isDark} />
        </Section>

        <View style={styles.footer}>
          <Text style={[styles.footerText, { color: isDark ? '#3A3A3C' : '#AEAEB2' }]}>
            Built for manufacturing HVAC monitoring
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 12,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 60,
    gap: 0,
  },
  section: {
    marginBottom: 28,
    paddingHorizontal: 16,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: 8,
    marginLeft: 4,
  },
  sectionCard: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  apiKeyContent: {
    padding: 16,
    gap: 12,
  },
  apiKeyDescription: {
    fontSize: 14,
    lineHeight: 20,
  },
  warningBanner: {
    backgroundColor: 'rgba(255,149,0,0.15)',
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,149,0,0.3)',
  },
  warningText: {
    color: '#FF9500',
    fontSize: 13,
    lineHeight: 18,
  },
  apiInput: {
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 14,
    fontFamily: 'monospace',
    borderWidth: 1.5,
  },
  saveButton: {
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  apiNote: {
    fontSize: 11,
    lineHeight: 16,
  },
  settingsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  rowLabel: {
    fontSize: 15,
  },
  rowValue: {
    fontSize: 15,
    maxWidth: '55%',
    textAlign: 'right',
  },
  rowDivider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 16,
  },
  destructiveRow: {
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  destructiveText: {
    color: '#FF3B30',
    fontSize: 15,
    fontWeight: '500',
  },
  footer: {
    alignItems: 'center',
    paddingTop: 8,
    paddingBottom: 8,
  },
  footerText: {
    fontSize: 12,
  },
});
