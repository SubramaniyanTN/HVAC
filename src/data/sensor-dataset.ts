import type { SensorReading, SensorType } from '@/types/hvac';

function createSeededRandom(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) & 0xffffffff;
    return (s >>> 0) / 0xffffffff;
  };
}

export const SENSOR_NORMAL_RANGES: Record<
  SensorType,
  { min: number; max: number; criticalMin: number; criticalMax: number; unit: string; label: string }
> = {
  temperature: {
    min: 19,
    max: 23,
    criticalMin: 15,
    criticalMax: 30,
    unit: '°C',
    label: 'Temperature',
  },
  airflow: {
    min: 800,
    max: 1200,
    criticalMin: 500,
    criticalMax: 1500,
    unit: 'CFM',
    label: 'Airflow',
  },
  vibration: {
    min: 0.1,
    max: 0.6,
    criticalMin: 0,
    criticalMax: 3.0,
    unit: 'mm/s',
    label: 'Vibration',
  },
  pressure: {
    min: 97,
    max: 103,
    criticalMin: 90,
    criticalMax: 110,
    unit: 'kPa',
    label: 'Pressure',
  },
};

export const HVAC_UNITS_META: Array<{
  id: string;
  name: string;
  location: string;
  floor: string;
}> = [
  { id: 'hvac-01', name: 'Chiller Alpha', location: 'Zone A', floor: 'Floor 1' },
  { id: 'hvac-02', name: 'Air Handler Bravo', location: 'Zone B', floor: 'Floor 2' },
  { id: 'hvac-03', name: 'Cooling Tower Charlie', location: 'Zone C', floor: 'Roof' },
  { id: 'hvac-04', name: 'Fan Coil Delta', location: 'Zone D', floor: 'Floor 3' },
  { id: 'hvac-05', name: 'Chiller Echo', location: 'Zone E', floor: 'Floor 1' },
];

const READING_COUNT = 96; // 8 hours at 5-min intervals
const BASE_TIME = 1748390400000; // Fixed base timestamp for determinism

function makeReading(
  unitId: string,
  sensorType: SensorType,
  index: number,
  value: number | null,
): SensorReading {
  return {
    timestamp: BASE_TIME + index * 5 * 60 * 1000,
    value,
    unitId,
    sensorType,
  };
}

// HVAC-01: All normal
function generateHvac01(rng: () => number): Record<SensorType, SensorReading[]> {
  const temperature: SensorReading[] = [];
  const airflow: SensorReading[] = [];
  const vibration: SensorReading[] = [];
  const pressure: SensorReading[] = [];

  for (let i = 0; i < READING_COUNT; i++) {
    temperature.push(makeReading('hvac-01', 'temperature', i, 20 + rng() * 2));
    airflow.push(makeReading('hvac-01', 'airflow', i, 950 + rng() * 100));
    vibration.push(makeReading('hvac-01', 'vibration', i, 0.2 + rng() * 0.2));
    pressure.push(makeReading('hvac-01', 'pressure', i, 99 + rng() * 2));
  }

  return { temperature, airflow, vibration, pressure };
}

// HVAC-02: Temperature drift upward (refrigerant leak)
function generateHvac02(rng: () => number): Record<SensorType, SensorReading[]> {
  const temperature: SensorReading[] = [];
  const airflow: SensorReading[] = [];
  const vibration: SensorReading[] = [];
  const pressure: SensorReading[] = [];

  for (let i = 0; i < READING_COUNT; i++) {
    // Drift starts at reading 66, rising from 22°C to 28°C over 30 readings
    let tempBase = 22;
    if (i >= 66) {
      const progress = (i - 66) / 30;
      tempBase = 22 + progress * 6;
    }
    temperature.push(makeReading('hvac-02', 'temperature', i, tempBase + (rng() - 0.5) * 0.4));
    airflow.push(makeReading('hvac-02', 'airflow', i, 980 + (rng() - 0.5) * 60));
    vibration.push(makeReading('hvac-02', 'vibration', i, 0.25 + rng() * 0.15));
    pressure.push(makeReading('hvac-02', 'pressure', i, 100 + (rng() - 0.5) * 2));
  }

  return { temperature, airflow, vibration, pressure };
}

// HVAC-03: Vibration bearing failure + false alarm spikes on other sensors
function generateHvac03(rng: () => number): Record<SensorType, SensorReading[]> {
  const temperature: SensorReading[] = [];
  const airflow: SensorReading[] = [];
  const vibration: SensorReading[] = [];
  const pressure: SensorReading[] = [];

  const SPIKES: Record<number, number> = { 60: 4.2, 75: 3.9, 90: 5.1 };

  for (let i = 0; i < READING_COUNT; i++) {
    // Vibration: gradually increasing 0.5 -> 2.8 mm/s with spikes
    const vibBase = 0.5 + (i / 95) * 2.3;
    const vibVal = SPIKES[i] !== undefined ? SPIKES[i] : vibBase + rng() * 0.2;
    vibration.push(makeReading('hvac-03', 'vibration', i, vibVal));

    // Temperature: normal early on, then rising sharply after reading 70
    // Bearing friction generates heat → temp climbs above 23°C threshold
    const tempBase = i < 70
      ? 20 + (i / 95) * 1.5
      : 21.1 + ((i - 70) / 25) * 5.4; // rises to ~26.5°C by end
    temperature.push(makeReading('hvac-03', 'temperature', i, tempBase + (rng() - 0.5) * 0.3));

    // Airflow: drops in last 20 readings as bearing seizes affects fan
    const airBase = i < 76
      ? 1000 + (rng() - 0.5) * 50
      : 1000 - ((i - 76) / 20) * 280 + (rng() - 0.5) * 40; // drops to ~720 CFM
    airflow.push(makeReading('hvac-03', 'airflow', i, airBase));

    // Pressure: builds up as airflow is restricted
    const pressBase = i < 76
      ? 100 + (rng() - 0.5) * 2
      : 100 + ((i - 76) / 20) * 6 + (rng() - 0.5) * 1.5; // rises to ~106 kPa
    pressure.push(makeReading('hvac-03', 'pressure', i, pressBase));
  }

  return { temperature, airflow, vibration, pressure };
}

// HVAC-04: Airflow degradation with NULL readings and elevated pressure
function generateHvac04(rng: () => number): Record<SensorType, SensorReading[]> {
  const temperature: SensorReading[] = [];
  const airflow: SensorReading[] = [];
  const vibration: SensorReading[] = [];
  const pressure: SensorReading[] = [];

  // 12 null reading indices - spread them across degradation period
  const nullIndices = new Set([42, 44, 55, 57, 63, 65, 70, 72, 78, 80, 85, 87]);

  for (let i = 0; i < READING_COUNT; i++) {
    temperature.push(makeReading('hvac-04', 'temperature', i, 21 + (rng() - 0.5) * 1.5));
    vibration.push(makeReading('hvac-04', 'vibration', i, 0.3 + rng() * 0.2));

    // Airflow: starts 1000 CFM, drops to 450 over 96 readings
    if (nullIndices.has(i)) {
      airflow.push(makeReading('hvac-04', 'airflow', i, null));
    } else {
      const degraded = 1000 - (i / 95) * 550;
      airflow.push(makeReading('hvac-04', 'airflow', i, degraded + (rng() - 0.5) * 40));
    }

    // Pressure slightly elevated (back-pressure from clogged filter)
    const pressureElevation = (i / 95) * 4;
    pressure.push(makeReading('hvac-04', 'pressure', i, 101 + pressureElevation + (rng() - 0.5) * 1.5));
  }

  return { temperature, airflow, vibration, pressure };
}

// HVAC-05: Noisy pressure spikes + slow temp rise
function generateHvac05(rng: () => number): Record<SensorType, SensorReading[]> {
  const temperature: SensorReading[] = [];
  const airflow: SensorReading[] = [];
  const vibration: SensorReading[] = [];
  const pressure: SensorReading[] = [];

  for (let i = 0; i < READING_COUNT; i++) {
    // Temperature: normal until last 20 readings, then rising 0.1°C per reading
    let tempBase = 21;
    if (i >= 76) {
      tempBase = 21 + (i - 76) * 0.1;
    }
    temperature.push(makeReading('hvac-05', 'temperature', i, tempBase + (rng() - 0.5) * 0.3));
    airflow.push(makeReading('hvac-05', 'airflow', i, 1000 + (rng() - 0.5) * 60));
    vibration.push(makeReading('hvac-05', 'vibration', i, 0.2 + rng() * 0.25));

    // Pressure: lots of spikes that self-resolve (the false alarm machine)
    const pressBase = 100 + (rng() - 0.5) * 1.5;
    const spikeChance = rng();
    let spikeVal = 0;
    if (spikeChance > 0.75) {
      spikeVal = (rng() > 0.5 ? 1 : -1) * (5 + rng() * 6);
    }
    pressure.push(makeReading('hvac-05', 'pressure', i, pressBase + spikeVal));
  }

  return { temperature, airflow, vibration, pressure };
}

export function generateSensorDataset(): Record<string, Record<SensorType, SensorReading[]>> {
  // Each unit gets its own seeded RNG for full determinism
  return {
    'hvac-01': generateHvac01(createSeededRandom(1001)),
    'hvac-02': generateHvac02(createSeededRandom(2002)),
    'hvac-03': generateHvac03(createSeededRandom(3003)),
    'hvac-04': generateHvac04(createSeededRandom(4004)),
    'hvac-05': generateHvac05(createSeededRandom(5005)),
  };
}
