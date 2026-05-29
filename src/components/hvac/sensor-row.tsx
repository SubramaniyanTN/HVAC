import { StyleSheet, Text, View } from 'react-native';
import type { SensorReading, SensorType } from '@/types/hvac';
import { SENSOR_NORMAL_RANGES } from '@/data/sensor-dataset';
import { Sparkline } from './sparkline';
import { computeRollingStats, detectAnomaly, detectTrendAnomaly } from '@/lib/anomaly-detector';

interface SensorRowProps {
  sensorType: SensorType;
  readings: SensorReading[];
  isDark?: boolean;
}

function getTrendArrow(slope: number, stdDev: number): string {
  const threshold = stdDev * 0.1;
  if (slope > threshold) return '↑';
  if (slope < -threshold) return '↓';
  return '→';
}

function getValueColor(value: number | null, sensorType: SensorType): string {
  if (value === null) return '#8E8E93';
  const range = SENSOR_NORMAL_RANGES[sensorType];
  if (value > range.criticalMax || value < range.criticalMin) return '#FF3B30';
  if (value > range.max || value < range.min) return '#FF9500';
  return '#34C759';
}

export function SensorRow({ sensorType, readings, isDark = false }: SensorRowProps) {
  const range = SENSOR_NORMAL_RANGES[sensorType];

  const stats = computeRollingStats(readings, 30);
  const latestReading = readings[readings.length - 1];
  const latestValue = latestReading?.value ?? null;

  const anomaly = latestReading
    ? detectAnomaly(latestReading, stats, sensorType)
    : null;
  const trendResult = detectTrendAnomaly(readings, 15);

  const displayValue =
    latestValue !== null ? `${latestValue.toFixed(1)}${range.unit}` : 'N/A';
  const valueColor = getValueColor(latestValue, sensorType);
  const trendArrow = getTrendArrow(stats.trend, stats.stdDev);
  const trendColor = stats.trend > stats.stdDev * 0.1
    ? '#FF9500'
    : stats.trend < -stats.stdDev * 0.1
    ? '#007AFF'
    : isDark
    ? '#8E8E93'
    : '#6C6C70';

  const confidence = anomaly?.confidence ?? 0;
  const textColor = isDark ? '#FFFFFF' : '#000000';
  const subtextColor = isDark ? '#8E8E93' : '#6C6C70';
  const cardBg = isDark ? '#1C1C1E' : '#F2F2F7';
  const dividerColor = isDark ? '#2C2C2E' : '#E5E5EA';

  return (
    <View style={[styles.container, { backgroundColor: cardBg }]}>
      <View style={styles.header}>
        <View style={styles.labelSection}>
          <Text style={[styles.sensorLabel, { color: textColor }]}>{range.label}</Text>
          <Text style={[styles.rangeText, { color: subtextColor }]}>
            Normal: {range.min}–{range.max}{range.unit}
          </Text>
        </View>

        <View style={styles.valueSection}>
          <Text style={[styles.value, { color: valueColor }]}>{displayValue}</Text>
          {latestValue === null && (
            <Text style={[styles.missingTag, { color: '#FF9500' }]}>MISSING</Text>
          )}
        </View>

        <View style={styles.metaSection}>
          <Text style={[styles.trendArrow, { color: trendColor }]}>{trendArrow}</Text>
          {confidence > 0 && (
            <View style={[styles.confidencePill, { backgroundColor: confidence > 70 ? '#FF3B30' : confidence > 50 ? '#FF9500' : '#FFCC00' }]}>
              <Text style={styles.confidenceText}>{Math.round(confidence)}%</Text>
            </View>
          )}
        </View>
      </View>

      {anomaly?.detected && (
        <Text style={[styles.anomalyReason, { color: '#FF9500', borderTopColor: dividerColor }]}>
          {anomaly.reason}
        </Text>
      )}

      {trendResult.detected && !anomaly?.detected && (
        <Text style={[styles.anomalyReason, { color: '#FFCC00', borderTopColor: dividerColor }]}>
          Trending {trendResult.slope > 0 ? 'upward' : 'downward'} — slope: {Math.abs(trendResult.slope).toFixed(3)}{range.unit}/reading
        </Text>
      )}

      <View style={[styles.sparklineContainer, { borderTopColor: dividerColor }]}>
        <Sparkline
          readings={readings}
          sensorType={sensorType}
          height={36}
          barCount={48}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 8,
  },
  labelSection: {
    flex: 1,
  },
  sensorLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
  rangeText: {
    fontSize: 11,
    marginTop: 2,
  },
  valueSection: {
    alignItems: 'flex-end',
    minWidth: 80,
  },
  value: {
    fontSize: 20,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  missingTag: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginTop: 2,
  },
  metaSection: {
    alignItems: 'center',
    minWidth: 44,
    gap: 4,
  },
  trendArrow: {
    fontSize: 20,
    fontWeight: '600',
  },
  confidencePill: {
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  confidenceText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  anomalyReason: {
    fontSize: 12,
    paddingHorizontal: 14,
    paddingBottom: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 8,
  },
  sparklineContainer: {
    paddingHorizontal: 14,
    paddingBottom: 10,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
