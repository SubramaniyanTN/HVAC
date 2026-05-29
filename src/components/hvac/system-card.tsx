import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import type { HVACUnit, SensorType } from '@/types/hvac';
import { StatusDot } from './status-dot';
import { Sparkline } from './sparkline';
import { SENSOR_NORMAL_RANGES } from '@/data/sensor-dataset';

interface SystemCardProps {
  unit: HVACUnit;
  isDark?: boolean;
}

function getMostConcerningSensor(unit: HVACUnit): SensorType {
  const sensorTypes: SensorType[] = ['temperature', 'airflow', 'vibration', 'pressure'];

  // Find the sensor with the most critical alert
  for (const alert of unit.activeAlerts) {
    if (sensorTypes.includes(alert.sensorType)) {
      return alert.sensorType;
    }
  }

  return 'temperature';
}

function getLatestValue(unit: HVACUnit, sensorType: SensorType): string {
  const readings = unit.sensors[sensorType];
  if (!readings || readings.length === 0) return 'N/A';

  const latest = readings[readings.length - 1];
  if (latest.value === null) return 'N/A';

  const range = SENSOR_NORMAL_RANGES[sensorType];
  return `${latest.value.toFixed(1)}${range.unit}`;
}

function getValueColor(unit: HVACUnit, sensorType: SensorType, isDark: boolean): string {
  const readings = unit.sensors[sensorType];
  if (!readings || readings.length === 0) return isDark ? '#8E8E93' : '#6C6C70';

  const latest = readings[readings.length - 1];
  if (latest.value === null) return '#8E8E93';

  const range = SENSOR_NORMAL_RANGES[sensorType];
  if (latest.value > range.criticalMax || latest.value < range.criticalMin) return '#FF3B30';
  if (latest.value > range.max || latest.value < range.min) return '#FF9500';
  return isDark ? '#34C759' : '#248A3D';
}

export function SystemCard({ unit, isDark = false }: SystemCardProps) {
  const router = useRouter();
  const concerningSensor = getMostConcerningSensor(unit);

  const bgColor = isDark ? '#1C1C1E' : '#FFFFFF';
  const textColor = isDark ? '#FFFFFF' : '#000000';
  const subtextColor = isDark ? '#8E8E93' : '#6C6C70';
  const dividerColor = isDark ? '#2C2C2E' : '#F2F2F7';

  const alertCount = unit.activeAlerts.length;
  const criticalCount = unit.activeAlerts.filter((a) => a.severity === 'critical').length;
  const highCount = unit.activeAlerts.filter((a) => a.severity === 'high').length;

  const alertBadgeColor =
    criticalCount > 0 ? '#FF3B30' : highCount > 0 ? '#FF9500' : '#FFCC00';

  const sensorTypes: SensorType[] = ['temperature', 'airflow', 'vibration', 'pressure'];

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/unit/[id]', params: { id: unit.id } })}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: bgColor,
          opacity: pressed ? 0.92 : 1,
          transform: [{ scale: pressed ? 0.99 : 1 }],
        },
      ]}
    >
      {/* Header */}
      <View style={styles.header}>
        <StatusDot status={unit.status} size={12} />
        <View style={styles.titleSection}>
          <Text style={[styles.unitName, { color: textColor }]}>{unit.name}</Text>
          <Text style={[styles.location, { color: subtextColor }]}>
            {unit.floor} · {unit.location}
          </Text>
        </View>

        {alertCount > 0 && (
          <View style={[styles.alertBadge, { backgroundColor: alertBadgeColor }]}>
            <Text style={styles.alertBadgeText}>{alertCount}</Text>
          </View>
        )}

        <Text style={[styles.chevron, { color: subtextColor }]}>›</Text>
      </View>

      {/* Alert summary */}
      {alertCount > 0 && (
        <View style={[styles.alertSummary, { borderTopColor: dividerColor }]}>
          <Text style={[styles.alertSummaryText, { color: alertBadgeColor }]}>
            {criticalCount > 0 ? `${criticalCount} critical` : ''}
            {criticalCount > 0 && highCount > 0 ? ', ' : ''}
            {highCount > 0 ? `${highCount} high` : ''}
            {criticalCount === 0 && highCount === 0
              ? `${alertCount} alert${alertCount > 1 ? 's' : ''}`
              : ''}
            {' '}active
          </Text>
          <Text style={[styles.alertSummaryHint, { color: subtextColor }]}>
            AI-detected anomalies
          </Text>
        </View>
      )}

      {/* Sensor readings grid */}
      <View style={[styles.sensorsGrid, { borderTopColor: dividerColor }]}>
        {sensorTypes.map((st) => (
          <View key={st} style={styles.sensorItem}>
            <Text style={[styles.sensorLabel, { color: subtextColor }]}>
              {SENSOR_NORMAL_RANGES[st].label}
            </Text>
            <Text
              style={[
                styles.sensorValue,
                { color: getValueColor(unit, st, isDark) },
              ]}
            >
              {getLatestValue(unit, st)}
            </Text>
          </View>
        ))}
      </View>

      {/* Sparkline for most concerning sensor */}
      <View style={[styles.sparklineSection, { borderTopColor: dividerColor }]}>
        <Text style={[styles.sparklineLabel, { color: subtextColor }]}>
          {SENSOR_NORMAL_RANGES[concerningSensor].label} (last 24 readings)
        </Text>
        <Sparkline
          readings={unit.sensors[concerningSensor]}
          sensorType={concerningSensor}
          height={32}
          barCount={24}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    marginHorizontal: 16,
    marginVertical: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 10,
  },
  titleSection: {
    flex: 1,
  },
  unitName: {
    fontSize: 16,
    fontWeight: '700',
  },
  location: {
    fontSize: 12,
    marginTop: 2,
  },
  alertBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  alertBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  chevron: {
    fontSize: 22,
    fontWeight: '300',
  },
  alertSummary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  alertSummaryText: {
    fontSize: 13,
    fontWeight: '600',
  },
  alertSummaryHint: {
    fontSize: 11,
    fontStyle: 'italic',
  },
  sensorsGrid: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  sensorItem: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  sensorLabel: {
    fontSize: 10,
    fontWeight: '500',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  sensorValue: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  sparklineSection: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 6,
  },
  sparklineLabel: {
    fontSize: 10,
    fontWeight: '500',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
});
