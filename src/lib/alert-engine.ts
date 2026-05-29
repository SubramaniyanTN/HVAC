import type { Alert, AlertSeverity, HVACUnit, SensorReading, SensorType } from '@/types/hvac';
import {
  computeCrossSensorBoost,
  computeRollingStats,
  detectAnomaly,
  detectTrendAnomaly,
} from '@/lib/anomaly-detector';
import { SENSOR_NORMAL_RANGES } from '@/data/sensor-dataset';

const COOLDOWN_MS = 30 * 60 * 1000; // 30 minutes
const MIN_CONFIDENCE = 55;

const ALERT_MESSAGES: Record<SensorType, Record<string, string>> = {
  temperature: {
    high: 'Elevated temperature detected — possible refrigerant issue',
    low: 'Low temperature detected — possible overcooling',
    missing: 'Temperature sensor data gap — check connectivity',
    trend: 'Temperature trending upward — monitor closely',
  },
  airflow: {
    high: 'Excessive airflow detected — check dampers',
    low: 'Reduced airflow — check filters and dampers',
    missing: 'Airflow sensor data gap — check connectivity',
    trend: 'Airflow degrading — filter replacement may be needed',
  },
  vibration: {
    high: 'Abnormal vibration — inspect bearings immediately',
    low: 'Unusual low vibration — sensor may be faulty',
    missing: 'Vibration sensor data gap — check connectivity',
    trend: 'Vibration increasing — bearing wear detected',
  },
  pressure: {
    high: 'High pressure deviation detected — check system load',
    low: 'Low pressure detected — possible refrigerant leak',
    missing: 'Pressure sensor data gap — check connectivity',
    trend: 'Pressure trending — monitor system closely',
  },
};

function getAlertMessage(
  sensorType: SensorType,
  value: number | null,
  stats: { mean: number },
): string {
  if (value === null) return ALERT_MESSAGES[sensorType].missing;
  if (value > stats.mean) return ALERT_MESSAGES[sensorType].high;
  return ALERT_MESSAGES[sensorType].low;
}

function getAlertDetail(
  sensorType: SensorType,
  value: number | null,
  zScore: number,
  confidence: number,
): string {
  if (value === null) {
    return `Sensor not reporting data. This may indicate a wiring or network issue. Confidence: ${Math.round(confidence)}%`;
  }
  const range = SENSOR_NORMAL_RANGES[sensorType];
  return `Current: ${value.toFixed(2)}${range.unit} | Z-score: ${zScore.toFixed(2)} | AI confidence: ${Math.round(confidence)}%`;
}

export function generateAlerts(
  units: HVACUnit[],
  dataset: Record<string, Record<SensorType, SensorReading[]>>,
  acknowledgedIds: Set<string>,
): Alert[] {
  const alerts: Alert[] = [];
  const now = Date.now();

  for (const unit of units) {
    const unitData = dataset[unit.id];
    if (!unitData) continue;

    const sensorTypes: SensorType[] = ['temperature', 'airflow', 'vibration', 'pressure'];

    // First pass: compute anomaly results for all sensors
    const anomalyResults: Partial<Record<SensorType, ReturnType<typeof detectAnomaly>>> = {};
    const statsMap: Partial<Record<SensorType, ReturnType<typeof computeRollingStats>>> = {};

    for (const sensorType of sensorTypes) {
      const readings = unitData[sensorType];
      if (!readings || readings.length === 0) continue;

      const stats = computeRollingStats(readings, 30);
      statsMap[sensorType] = stats;

      const latestReading = readings[readings.length - 1];
      const result = detectAnomaly(latestReading, stats, sensorType);
      anomalyResults[sensorType] = result;
    }

    // Cross-sensor boost
    const crossBoost = computeCrossSensorBoost(anomalyResults);

    // Second pass: generate alerts with boosted confidence
    for (const sensorType of sensorTypes) {
      const readings = unitData[sensorType];
      if (!readings || readings.length === 0) continue;

      const result = anomalyResults[sensorType];
      const stats = statsMap[sensorType];
      if (!result || !stats) continue;

      // Trend detection
      const trendResult = detectTrendAnomaly(readings, 15);

      let confidence = result.confidence;

      // Apply cross-sensor boost if this sensor is also anomalous
      if (result.detected && crossBoost > 0) {
        confidence = Math.min(100, confidence + crossBoost);
      }

      // Use trend confidence if it's stronger
      if (trendResult.detected && trendResult.confidence > confidence) {
        confidence = trendResult.confidence;
      }

      if (!result.detected && !trendResult.detected) continue;
      if (confidence < MIN_CONFIDENCE) continue;

      const latestReading = readings[readings.length - 1];
      const range = SENSOR_NORMAL_RANGES[sensorType];
      const expectedRange: [number, number] = [range.min, range.max];

      // Determine severity
      let severity: AlertSeverity;
      if (confidence > 85) severity = 'critical';
      else if (confidence > 70) severity = 'high';
      else if (confidence > 50) severity = 'medium';
      else severity = 'low';

      const alertId = `${unit.id}-${sensorType}`;

      if (acknowledgedIds.has(alertId)) continue;

      const message = getAlertMessage(sensorType, latestReading.value, stats);
      const detail = getAlertDetail(
        sensorType,
        latestReading.value,
        result.zScore,
        confidence,
      );

      alerts.push({
        id: alertId,
        unitId: unit.id,
        unitName: unit.name,
        sensorType,
        severity,
        confidence: Math.round(confidence),
        message,
        detail,
        timestamp: latestReading.timestamp,
        acknowledged: false,
        anomalyData: {
          currentValue: latestReading.value,
          expectedRange,
          zScore: result.zScore,
        },
      });
    }
  }

  return sortAlerts(deduplicateAlerts(alerts));
}

export function sortAlerts(alerts: Alert[]): Alert[] {
  const severityOrder: Record<AlertSeverity, number> = {
    critical: 0,
    high: 1,
    medium: 2,
    low: 3,
  };

  return [...alerts].sort((a, b) => {
    const severityDiff = severityOrder[a.severity] - severityOrder[b.severity];
    if (severityDiff !== 0) return severityDiff;
    const confidenceDiff = b.confidence - a.confidence;
    if (confidenceDiff !== 0) return confidenceDiff;
    return b.timestamp - a.timestamp;
  });
}

export function deduplicateAlerts(alerts: Alert[]): Alert[] {
  const seen = new Map<string, Alert>();

  for (const alert of alerts) {
    // Key: unitId + sensorType (one alert per unit per sensor)
    const key = `${alert.unitId}-${alert.sensorType}`;
    const existing = seen.get(key);

    if (!existing || alert.confidence > existing.confidence) {
      seen.set(key, alert);
    }
  }

  return Array.from(seen.values());
}

