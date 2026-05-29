export type SensorType = 'temperature' | 'airflow' | 'vibration' | 'pressure';
export type AlertSeverity = 'critical' | 'high' | 'medium' | 'low';
export type UnitStatus = 'normal' | 'warning' | 'critical' | 'offline';

export interface SensorReading {
  timestamp: number;
  value: number | null; // null = missing/corrupted data
  unitId: string;
  sensorType: SensorType;
}

export interface RollingStats {
  mean: number;
  stdDev: number;
  min: number;
  max: number;
  trend: number; // slope (positive = increasing)
}

export interface AnomalyResult {
  detected: boolean;
  confidence: number; // 0-100
  zScore: number;
  reason: string;
  severity: AlertSeverity;
}

export interface Alert {
  id: string;
  unitId: string;
  unitName: string;
  sensorType: SensorType;
  severity: AlertSeverity;
  confidence: number; // 0-100
  message: string;
  detail: string;
  timestamp: number;
  acknowledged: boolean;
  anomalyData: {
    currentValue: number | null;
    expectedRange: [number, number];
    zScore: number;
  };
}

export interface HVACUnit {
  id: string;
  name: string;
  location: string;
  floor: string;
  status: UnitStatus;
  lastUpdated: number;
  sensors: Record<SensorType, SensorReading[]>;
  activeAlerts: Alert[];
}

export interface AIAnalysis {
  unitId: string;
  summary: string;
  rootCause: string;
  recommendation: string;
  urgency: 'immediate' | 'scheduled' | 'monitor';
  loading: boolean;
  error?: string;
  timestamp?: number;
}
