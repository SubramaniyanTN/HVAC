import type { AIAnalysis, Alert, HVACUnit, SensorReading, SensorType } from '@/types/hvac';
import { SENSOR_NORMAL_RANGES } from '@/data/sensor-dataset';

const API_KEY_ENV = process.env['EXPO_PUBLIC_GEMINI_API_KEY'] ?? '';

export interface AnalysisRequest {
  unit: HVACUnit;
  recentReadings: Record<SensorType, SensorReading[]>;
  activeAlerts: Alert[];
  normalRanges: typeof SENSOR_NORMAL_RANGES;
}

function formatReadingsTable(
  readings: SensorReading[],
  sensorType: SensorType,
): string {
  const range = SENSOR_NORMAL_RANGES[sensorType];
  const last10 = readings.slice(-10).filter((r) => r.value !== null);

  if (last10.length === 0) return '  (no data)';

  return last10
    .map((r) => {
      const val = (r.value as number).toFixed(2);
      const time = new Date(r.timestamp).toISOString().slice(11, 16);
      const flag =
        (r.value as number) > range.criticalMax || (r.value as number) < range.criticalMin
          ? ' [CRITICAL]'
          : (r.value as number) > range.max || (r.value as number) < range.min
          ? ' [WARNING]'
          : '';
      return `  ${time}: ${val}${range.unit}${flag}`;
    })
    .join('\n');
}

function buildPrompt(request: AnalysisRequest): string {
  const { unit, recentReadings, activeAlerts, normalRanges } = request;

  const sensorSections = (['temperature', 'airflow', 'vibration', 'pressure'] as SensorType[])
    .map((st) => {
      const range = normalRanges[st];
      return `${range.label} (normal: ${range.min}–${range.max}${range.unit}, critical: <${range.criticalMin} or >${range.criticalMax}${range.unit}):\n${formatReadingsTable(recentReadings[st], st)}`;
    })
    .join('\n\n');

  const alertSection =
    activeAlerts.length > 0
      ? activeAlerts
          .map(
            (a) =>
              `- [${a.severity.toUpperCase()}] ${a.sensorType}: ${a.message} (confidence: ${a.confidence}%, z-score: ${a.anomalyData.zScore.toFixed(2)})`,
          )
          .join('\n')
      : 'No active alerts';

  return `You are an expert HVAC maintenance AI assistant. Analyze the following sensor data from an industrial HVAC unit and provide actionable insights for maintenance technicians.

UNIT: ${unit.name}
LOCATION: ${unit.location}, ${unit.floor}
STATUS: ${unit.status.toUpperCase()}

RECENT SENSOR READINGS (last 10 per sensor):
${sensorSections}

ACTIVE ALERTS:
${alertSection}

Based on this data, respond ONLY with a valid JSON object (no markdown, no explanation outside the JSON) in this exact format:
{
  "summary": "One sentence describing the overall health status and primary concern",
  "rootCause": "Most likely root cause of any anomalies, based on the sensor patterns",
  "recommendation": "Specific, actionable steps the technician should take right now",
  "urgency": "immediate|scheduled|monitor"
}

Use "immediate" if there is risk of equipment failure or safety hazard within hours.
Use "scheduled" if maintenance is needed within days but not immediately urgent.
Use "monitor" if the situation is concerning but stable and requires watching.`;
}

export async function analyzeUnit(
  request: AnalysisRequest,
  apiKey: string,
): Promise<AIAnalysis> {
  const effectiveKey = apiKey || API_KEY_ENV;

  if (!effectiveKey || effectiveKey.trim() === '') {
    return {
      unitId: request.unit.id,
      summary: '',
      rootCause: '',
      recommendation: '',
      urgency: 'monitor',
      loading: false,
      error: 'NO_API_KEY',
    };
  }

  const prompt = buildPrompt(request);

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-lite:generateContent?key=${effectiveKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { maxOutputTokens: 400 },
        }),
      },
    );

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`API error ${response.status}: ${errorBody}`);
    }

    const data = (await response.json()) as {
      candidates: Array<{ content: { parts: Array<{ text: string }> } }>;
    };

    const textContent = data.candidates[0]?.content?.parts[0]?.text;
    if (!textContent) throw new Error('No content in response');

    // Parse JSON from response
    const jsonText = textContent.trim();
    // Strip markdown code blocks if present
    const cleaned = jsonText.replace(/^```json?\s*/i, '').replace(/\s*```$/i, '');

    const parsed = JSON.parse(cleaned) as {
      summary: string;
      rootCause: string;
      recommendation: string;
      urgency: 'immediate' | 'scheduled' | 'monitor';
    };

    return {
      unitId: request.unit.id,
      summary: parsed.summary ?? '',
      rootCause: parsed.rootCause ?? '',
      recommendation: parsed.recommendation ?? '',
      urgency: parsed.urgency ?? 'monitor',
      loading: false,
      timestamp: Date.now(),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return {
      unitId: request.unit.id,
      summary: '',
      rootCause: '',
      recommendation: '',
      urgency: 'monitor',
      loading: false,
      error: message,
    };
  }
}
