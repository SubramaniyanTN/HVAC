import { useCallback } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useNavigation } from 'expo-router';
import { useEffect } from 'react';
import { useHVACStore } from '@/hooks/use-hvac-store';
import { SensorRow } from '@/components/hvac/sensor-row';
import { AlertItem } from '@/components/hvac/alert-item';
import { StatusDot } from '@/components/hvac/status-dot';
import { SeverityBadge } from '@/components/ui/severity-badge';
import type { Alert, SensorType } from '@/types/hvac';

const SENSOR_TYPES: SensorType[] = ['temperature', 'airflow', 'vibration', 'pressure'];

const URGENCY_COLORS = {
  immediate: '#FF3B30',
  scheduled: '#FF9500',
  monitor: '#007AFF',
};

const URGENCY_LABELS = {
  immediate: 'IMMEDIATE ACTION',
  scheduled: 'SCHEDULE MAINTENANCE',
  monitor: 'CONTINUE MONITORING',
};

export default function UnitDetailScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const { id } = useLocalSearchParams<{ id: string }>();
  const navigation = useNavigation();
  const { units, alerts, analyses, apiKey, actions } = useHVACStore();

  const unit = units.find((u) => u.id === id);
  const unitAlerts = alerts.filter((a) => a.unitId === id);
  const analysis = analyses[id ?? ''];

  useEffect(() => {
    if (unit) {
      navigation.setOptions({ title: unit.name });
    }
  }, [unit, navigation]);

  const handleAnalyze = useCallback(() => {
    if (id) {
      void actions.requestAnalysis(id);
    }
  }, [id, actions]);

  const handleAcknowledge = useCallback(
    (alertId: string) => {
      actions.acknowledgeAlert(alertId);
    },
    [actions],
  );

  const bgColor = isDark ? '#000000' : '#F2F2F7';
  const textColor = isDark ? '#FFFFFF' : '#000000';
  const subtextColor = isDark ? '#8E8E93' : '#6C6C70';
  const cardBg = isDark ? '#1C1C1E' : '#FFFFFF';
  const dividerColor = isDark ? '#2C2C2E' : '#E5E5EA';

  if (!unit) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: bgColor }]}>
        <View style={styles.errorState}>
          <Text style={[styles.errorText, { color: textColor }]}>Unit not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  const statusLabel =
    unit.status.charAt(0).toUpperCase() + unit.status.slice(1);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: bgColor }]} edges={['bottom']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Status header */}
        <View style={[styles.statusCard, { backgroundColor: cardBg }]}>
          <View style={styles.statusHeader}>
            <StatusDot status={unit.status} size={14} />
            <Text style={[styles.unitName, { color: textColor }]}>{unit.name}</Text>
            <View
              style={[
                styles.statusPill,
                {
                  backgroundColor:
                    unit.status === 'critical'
                      ? 'rgba(255,59,48,0.15)'
                      : unit.status === 'warning'
                      ? 'rgba(255,149,0,0.15)'
                      : 'rgba(52,199,89,0.15)',
                },
              ]}
            >
              <Text
                style={[
                  styles.statusText,
                  {
                    color:
                      unit.status === 'critical'
                        ? '#FF3B30'
                        : unit.status === 'warning'
                        ? '#FF9500'
                        : '#34C759',
                  },
                ]}
              >
                {statusLabel}
              </Text>
            </View>
          </View>
          <Text style={[styles.locationText, { color: subtextColor }]}>
            {unit.floor} · {unit.location}
          </Text>
          {unitAlerts.length > 0 && (
            <Text style={[styles.alertCountText, { color: '#FF3B30', marginTop: 4 }]}>
              {unitAlerts.length} active alert{unitAlerts.length > 1 ? 's' : ''} detected
            </Text>
          )}
        </View>

        {/* Active Alerts */}
        {unitAlerts.length > 0 && (
          <View style={styles.sectionContainer}>
            <Text style={[styles.sectionTitle, { color: subtextColor }]}>ACTIVE ALERTS</Text>
            {unitAlerts.map((alert: Alert) => (
              <AlertItem
                key={alert.id}
                alert={alert}
                onAcknowledge={handleAcknowledge}
                isDark={isDark}
              />
            ))}
          </View>
        )}

        {/* AI Analysis */}
        <View style={styles.sectionContainer}>
          <Text style={[styles.sectionTitle, { color: subtextColor }]}>AI ANALYSIS</Text>

          {!apiKey ? (
            <View style={[styles.aiCard, { backgroundColor: cardBg }]}>
              <Text style={[styles.aiNoKeyTitle, { color: textColor }]}>
                AI Analysis Unavailable
              </Text>
              <Text style={[styles.aiNoKeyText, { color: subtextColor }]}>
                Add your Anthropic API key in Settings to get Claude AI-powered root cause analysis and maintenance recommendations.
              </Text>
            </View>
          ) : analysis?.loading ? (
            <View style={[styles.aiCard, { backgroundColor: cardBg }]}>
              <View style={styles.aiLoadingRow}>
                <Text style={[styles.aiLoadingText, { color: textColor }]}>
                  Analyzing with Claude AI...
                </Text>
              </View>
              <Text style={[styles.aiLoadingSubtext, { color: subtextColor }]}>
                Reviewing sensor patterns and anomalies
              </Text>
            </View>
          ) : analysis && !analysis.error ? (
            <View style={[styles.aiCard, { backgroundColor: cardBg }]}>
              <View style={[styles.urgencyBanner, { backgroundColor: URGENCY_COLORS[analysis.urgency] + '20', borderColor: URGENCY_COLORS[analysis.urgency] + '40' }]}>
                <Text style={[styles.urgencyText, { color: URGENCY_COLORS[analysis.urgency] }]}>
                  {URGENCY_LABELS[analysis.urgency]}
                </Text>
              </View>

              <View style={styles.aiSection}>
                <Text style={[styles.aiLabel, { color: subtextColor }]}>SUMMARY</Text>
                <Text style={[styles.aiText, { color: textColor }]}>{analysis.summary}</Text>
              </View>

              <View style={[styles.aiDivider, { backgroundColor: dividerColor }]} />

              <View style={styles.aiSection}>
                <Text style={[styles.aiLabel, { color: subtextColor }]}>ROOT CAUSE</Text>
                <Text style={[styles.aiText, { color: textColor }]}>{analysis.rootCause}</Text>
              </View>

              <View style={[styles.aiDivider, { backgroundColor: dividerColor }]} />

              <View style={styles.aiSection}>
                <Text style={[styles.aiLabel, { color: subtextColor }]}>RECOMMENDATION</Text>
                <Text style={[styles.aiText, { color: textColor }]}>{analysis.recommendation}</Text>
              </View>

              {analysis.timestamp && (
                <Text style={[styles.aiTimestamp, { color: subtextColor }]}>
                  Analyzed {new Date(analysis.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </Text>
              )}

              <Pressable
                onPress={handleAnalyze}
                style={({ pressed }) => [
                  styles.reAnalyzeButton,
                  { opacity: pressed ? 0.7 : 1, borderColor: dividerColor },
                ]}
              >
                <Text style={[styles.reAnalyzeText, { color: subtextColor }]}>
                  Re-analyze
                </Text>
              </Pressable>
            </View>
          ) : analysis?.error ? (
            <View style={[styles.aiCard, { backgroundColor: cardBg }]}>
              <Text style={[styles.aiErrorTitle, { color: '#FF3B30' }]}>Analysis Failed</Text>
              <Text style={[styles.aiErrorText, { color: subtextColor }]}>
                {analysis.error === 'NO_API_KEY'
                  ? 'No API key configured. Add key in Settings.'
                  : analysis.error}
              </Text>
              <Pressable
                onPress={handleAnalyze}
                style={({ pressed }) => [styles.analyzeButton, { opacity: pressed ? 0.8 : 1 }]}
              >
                <Text style={styles.analyzeButtonText}>Try Again</Text>
              </Pressable>
            </View>
          ) : (
            <View style={[styles.aiCard, { backgroundColor: cardBg }]}>
              <Text style={[styles.aiPromptText, { color: textColor }]}>
                Get instant AI diagnosis of sensor anomalies, likely root causes, and specific maintenance recommendations.
              </Text>
              <Pressable
                onPress={handleAnalyze}
                style={({ pressed }) => [styles.analyzeButton, { opacity: pressed ? 0.8 : 1 }]}
              >
                <Text style={styles.analyzeButtonText}>Analyze with AI</Text>
              </Pressable>
            </View>
          )}
        </View>

        {/* Sensor Readings */}
        <View style={styles.sectionContainer}>
          <Text style={[styles.sectionTitle, { color: subtextColor }]}>SENSOR READINGS</Text>
          {SENSOR_TYPES.map((st) => (
            <SensorRow
              key={st}
              sensorType={st}
              readings={unit.sensors[st] ?? []}
              isDark={isDark}
            />
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 60,
    gap: 8,
    paddingTop: 8,
  },
  sectionContainer: {
    paddingHorizontal: 16,
    gap: 6,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginLeft: 2,
    marginBottom: 2,
  },
  statusCard: {
    marginHorizontal: 16,
    borderRadius: 14,
    padding: 16,
    gap: 4,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  unitName: {
    fontSize: 20,
    fontWeight: '700',
    flex: 1,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  locationText: {
    fontSize: 14,
    marginLeft: 24,
  },
  alertCountText: {
    fontSize: 13,
    fontWeight: '600',
    marginLeft: 24,
  },
  aiCard: {
    borderRadius: 14,
    padding: 16,
    gap: 12,
  },
  urgencyBanner: {
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  urgencyText: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1,
  },
  aiSection: {
    gap: 4,
  },
  aiLabel: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  aiText: {
    fontSize: 14,
    lineHeight: 21,
  },
  aiDivider: {
    height: StyleSheet.hairlineWidth,
  },
  aiTimestamp: {
    fontSize: 11,
    textAlign: 'right',
    marginTop: -4,
  },
  reAnalyzeButton: {
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: 'center',
    borderWidth: 1,
  },
  reAnalyzeText: {
    fontSize: 13,
    fontWeight: '500',
  },
  aiLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  aiLoadingText: {
    fontSize: 16,
    fontWeight: '600',
  },
  aiLoadingSubtext: {
    fontSize: 13,
  },
  aiNoKeyTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  aiNoKeyText: {
    fontSize: 14,
    lineHeight: 20,
  },
  aiErrorTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  aiErrorText: {
    fontSize: 13,
    lineHeight: 18,
  },
  aiPromptText: {
    fontSize: 14,
    lineHeight: 21,
  },
  analyzeButton: {
    backgroundColor: '#007AFF',
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
  },
  analyzeButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  errorState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    fontSize: 18,
  },
});
