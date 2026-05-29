import type { AnomalyResult, AlertSeverity, RollingStats, SensorReading, SensorType } from '@/types/hvac';
import { SENSOR_NORMAL_RANGES } from '@/data/sensor-dataset';

export function computeRollingStats(readings: SensorReading[], windowSize = 30): RollingStats {
  const valid = readings
    .slice(-windowSize)
    .filter((r): r is SensorReading & { value: number } => r.value !== null);

  if (valid.length === 0) {
    return { mean: 0, stdDev: 0, min: 0, max: 0, trend: 0 };
  }

  const values = valid.map((r) => r.value);
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / values.length;
  const stdDev = Math.sqrt(variance);
  const min = Math.min(...values);
  const max = Math.max(...values);

  // Linear regression slope
  let trend = 0;
  if (values.length >= 3) {
    const n = values.length;
    const xMean = (n - 1) / 2;
    const xVals = values.map((_, i) => i);
    const numerator = xVals.reduce((sum, x, i) => sum + (x - xMean) * (values[i] - mean), 0);
    const denominator = xVals.reduce((sum, x) => sum + Math.pow(x - xMean, 2), 0);
    trend = denominator !== 0 ? numerator / denominator : 0;
  }

  return { mean, stdDev, min, max, trend };
}

function confidenceToSeverity(confidence: number): AlertSeverity {
  if (confidence > 85) return 'critical';
  if (confidence > 70) return 'high';
  if (confidence > 50) return 'medium';
  return 'low';
}

export function detectAnomaly(
  reading: SensorReading,
  stats: RollingStats,
  sensorType: SensorType,
): AnomalyResult {
  // Handle missing data
  if (reading.value === null) {
    return {
      detected: true,
      confidence: 70,
      zScore: 0,
      reason: 'Missing data — sensor connectivity issue',
      severity: 'medium',
    };
  }

  const range = SENSOR_NORMAL_RANGES[sensorType];

  // Z-score calculation
  let zScore = 0;
  if (stats.stdDev > 0) {
    zScore = (reading.value - stats.mean) / stats.stdDev;
  } else if (reading.value !== stats.mean) {
    zScore = reading.value > stats.mean ? 3 : -3;
  }

  const absZ = Math.abs(zScore);
  const detected = absZ > 2.0;
  let confidence = detected ? Math.min(100, absZ * 25) : 0;

  // Absolute range violation boosts confidence
  if (reading.value > range.criticalMax || reading.value < range.criticalMin) {
    confidence = Math.max(confidence, 90);
  } else if (reading.value > range.max || reading.value < range.min) {
    confidence = Math.max(confidence, 55);
  }

  let reason = '';
  if (detected || confidence > 0) {
    if (reading.value > stats.mean) {
      reason = `Value ${reading.value.toFixed(2)}${range.unit} is ${absZ.toFixed(1)}σ above baseline (${stats.mean.toFixed(2)}${range.unit})`;
    } else {
      reason = `Value ${reading.value.toFixed(2)}${range.unit} is ${absZ.toFixed(1)}σ below baseline (${stats.mean.toFixed(2)}${range.unit})`;
    }
  }

  return {
    detected: detected || confidence >= 55,
    confidence,
    zScore,
    reason,
    severity: confidenceToSeverity(confidence),
  };
}

export function detectTrendAnomaly(
  readings: SensorReading[],
  windowSize = 15,
): { detected: boolean; slope: number; confidence: number } {
  const recent = readings.slice(-windowSize).filter((r) => r.value !== null);
  if (recent.length < 5) return { detected: false, slope: 0, confidence: 0 };

  const values = recent.map((r) => r.value as number);
  const n = values.length;
  const xMean = (n - 1) / 2;
  const yMean = values.reduce((a, b) => a + b, 0) / n;

  const numerator = values.reduce((sum, y, i) => sum + (i - xMean) * (y - yMean), 0);
  const denominator = values.reduce((sum, _, i) => sum + Math.pow(i - xMean, 2), 0);
  const slope = denominator !== 0 ? numerator / denominator : 0;

  // Compare slope against full-window stats to determine if trend is unusual
  const fullStats = computeRollingStats(readings, 60);
  const normalSlope = Math.abs(fullStats.stdDev * 0.05);
  const absSlope = Math.abs(slope);

  const detected = absSlope > normalSlope * 2;
  const confidence = detected ? Math.min(90, (absSlope / (normalSlope + 0.0001)) * 20) : 0;

  return { detected, slope, confidence };
}

export function computeCrossSensorBoost(
  results: Partial<Record<SensorType, AnomalyResult>>,
): number {
  const anomalousCount = Object.values(results).filter(
    (r): r is AnomalyResult => r !== undefined && r.detected && r.confidence > 50,
  ).length;

  if (anomalousCount >= 2) return 15;
  return 0;
}
