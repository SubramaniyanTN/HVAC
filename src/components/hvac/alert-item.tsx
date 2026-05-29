import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Alert } from '@/types/hvac';
import { SeverityBadge } from '@/components/ui/severity-badge';
import { SENSOR_NORMAL_RANGES } from '@/data/sensor-dataset';

interface AlertItemProps {
  alert: Alert;
  onAcknowledge: (id: string) => void;
  onPress?: () => void;
  isDark?: boolean;
}

function timeAgo(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 0) return `${days}d ago`;
  if (hours > 0) return `${hours}h ago`;
  if (minutes > 0) return `${minutes}m ago`;
  return 'just now';
}

function getConfidenceColor(confidence: number): string {
  if (confidence > 80) return '#FF3B30';
  if (confidence > 60) return '#FF9500';
  if (confidence > 40) return '#FFCC00';
  return '#34C759';
}

export function AlertItem({ alert, onAcknowledge, onPress, isDark = false }: AlertItemProps) {
  const range = SENSOR_NORMAL_RANGES[alert.sensorType];
  const confidenceColor = getConfidenceColor(alert.confidence);

  const bgColor = isDark ? '#1C1C1E' : '#FFFFFF';
  const borderColor =
    alert.severity === 'critical'
      ? '#FF3B30'
      : alert.severity === 'high'
      ? '#FF9500'
      : isDark
      ? '#2C2C2E'
      : '#E5E5EA';
  const textColor = isDark ? '#FFFFFF' : '#000000';
  const subtextColor = isDark ? '#8E8E93' : '#6C6C70';

  return (
    <Pressable
      onPress={onPress}
      onLongPress={() => onAcknowledge(alert.id)}
      style={({ pressed }) => [
        styles.container,
        {
          backgroundColor: bgColor,
          borderLeftColor: borderColor,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <View style={styles.topRow}>
        <SeverityBadge severity={alert.severity} />
        <Text style={[styles.unitName, { color: textColor }]} numberOfLines={1}>
          {alert.unitName}
        </Text>
        <Text style={[styles.confidenceText, { color: confidenceColor }]}>
          {alert.confidence}%
        </Text>
      </View>

      <Text style={[styles.message, { color: textColor }]} numberOfLines={2}>
        {alert.message}
      </Text>

      <View style={styles.bottomRow}>
        <View style={styles.sensorPill}>
          <Text style={styles.sensorText}>{range.label}</Text>
        </View>

        {alert.anomalyData.currentValue !== null && (
          <Text style={[styles.valueText, { color: subtextColor }]}>
            {alert.anomalyData.currentValue.toFixed(1)}{range.unit}
          </Text>
        )}

        <Text style={[styles.timeText, { color: subtextColor }]}>
          {timeAgo(alert.timestamp)}
        </Text>
      </View>

      <Text style={[styles.hint, { color: subtextColor }]}>
        Long press to acknowledge
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    padding: 14,
    marginHorizontal: 16,
    marginVertical: 5,
    borderLeftWidth: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
    gap: 6,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  unitName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
  },
  confidenceText: {
    fontSize: 16,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  message: {
    fontSize: 13,
    lineHeight: 18,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sensorPill: {
    backgroundColor: 'rgba(0,122,255,0.12)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
  },
  sensorText: {
    color: '#007AFF',
    fontSize: 11,
    fontWeight: '600',
  },
  valueText: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  timeText: {
    marginLeft: 'auto',
    fontSize: 11,
  },
  hint: {
    fontSize: 10,
    fontStyle: 'italic',
  },
});
