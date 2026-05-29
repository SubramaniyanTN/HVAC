import { StyleSheet, View } from 'react-native';
import type { SensorReading, SensorType } from '@/types/hvac';
import { SENSOR_NORMAL_RANGES } from '@/data/sensor-dataset';

interface SparklineProps {
  readings: SensorReading[];
  sensorType: SensorType;
  height?: number;
  barCount?: number;
}

function getBarColor(value: number | null, sensorType: SensorType): string {
  if (value === null) return '#8E8E93';

  const range = SENSOR_NORMAL_RANGES[sensorType];

  if (value > range.criticalMax || value < range.criticalMin) return '#FF3B30';
  if (value > range.max || value < range.min) return '#FF9500';
  return '#34C759';
}

function normalizeValue(value: number | null, sensorType: SensorType): number {
  if (value === null) return 0.1; // Show as a tiny stub

  const range = SENSOR_NORMAL_RANGES[sensorType];
  const rangeMin = range.criticalMin;
  const rangeMax = range.criticalMax;

  const clamped = Math.max(rangeMin, Math.min(rangeMax, value));
  const normalized = (clamped - rangeMin) / (rangeMax - rangeMin);
  return Math.max(0.05, normalized);
}

export function Sparkline({
  readings,
  sensorType,
  height = 40,
  barCount = 24,
}: SparklineProps) {
  const recent = readings.slice(-barCount);

  // Pad with nulls if fewer readings than barCount
  const padded: Array<SensorReading | null> = [];
  for (let i = 0; i < barCount - recent.length; i++) {
    padded.push(null);
  }
  padded.push(...recent);

  return (
    <View style={[styles.container, { height }]}>
      {padded.map((reading, idx) => {
        const value = reading?.value ?? null;
        const normalized = normalizeValue(value, sensorType);
        const barHeight = Math.max(2, normalized * height);
        const color = reading ? getBarColor(value, sensorType) : '#3A3A3C';

        return (
          <View
            key={idx}
            style={[
              styles.barWrapper,
              { height },
            ]}
          >
            <View
              style={[
                styles.bar,
                {
                  height: barHeight,
                  backgroundColor: color,
                  opacity: reading === null ? 0.3 : 1,
                },
              ]}
            />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 1,
  },
  barWrapper: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  bar: {
    borderRadius: 1,
    minHeight: 2,
  },
});
