import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
} from 'react';

import { generateSensorDataset, HVAC_UNITS_META, SENSOR_NORMAL_RANGES } from '@/data/sensor-dataset';
import { generateAlerts } from '@/lib/alert-engine';
import { analyzeUnit } from '@/lib/claude-service';
import type {
  AIAnalysis,
  Alert,
  HVACUnit,
  SensorReading,
  SensorType,
  UnitStatus,
} from '@/types/hvac';

const STORAGE_KEY_API = 'hvac_api_key';
const STORAGE_KEY_ACK = 'hvac_acknowledged_ids';

interface HVACState {
  units: HVACUnit[];
  alerts: Alert[];
  acknowledgedIds: Set<string>;
  apiKey: string;
  analyses: Record<string, AIAnalysis>;
  lastRefresh: number;
  dataset: Record<string, Record<SensorType, SensorReading[]>>;
}

type HVACAction =
  | { type: 'INIT'; payload: HVACState }
  | { type: 'ACKNOWLEDGE_ALERT'; alertId: string }
  | { type: 'SET_API_KEY'; key: string }
  | { type: 'SET_ANALYSIS_LOADING'; unitId: string }
  | { type: 'SET_ANALYSIS'; analysis: AIAnalysis }
  | { type: 'REFRESH'; units: HVACUnit[]; alerts: Alert[]; lastRefresh: number };

function determineUnitStatus(alerts: Alert[]): UnitStatus {
  if (alerts.some((a) => a.severity === 'critical')) return 'critical';
  if (alerts.some((a) => a.severity === 'high')) return 'warning';
  if (alerts.some((a) => a.severity === 'medium')) return 'warning';
  return 'normal';
}

function buildUnits(
  dataset: Record<string, Record<SensorType, SensorReading[]>>,
  alerts: Alert[],
): HVACUnit[] {
  return HVAC_UNITS_META.map((meta) => {
    const unitAlerts = alerts.filter((a) => a.unitId === meta.id);
    const sensors = dataset[meta.id] ?? {
      temperature: [],
      airflow: [],
      vibration: [],
      pressure: [],
    };

    return {
      id: meta.id,
      name: meta.name,
      location: meta.location,
      floor: meta.floor,
      status: determineUnitStatus(unitAlerts),
      lastUpdated: Date.now(),
      sensors,
      activeAlerts: unitAlerts,
    };
  });
}

function hvacReducer(state: HVACState, action: HVACAction): HVACState {
  switch (action.type) {
    case 'INIT':
      return action.payload;

    case 'ACKNOWLEDGE_ALERT': {
      const newAcked = new Set(state.acknowledgedIds);
      newAcked.add(action.alertId);
      const newAlerts = state.alerts.filter((a) => a.id !== action.alertId);
      const newUnits = state.units.map((u) => ({
        ...u,
        activeAlerts: u.activeAlerts.filter((a) => a.id !== action.alertId),
        status: determineUnitStatus(u.activeAlerts.filter((a) => a.id !== action.alertId)),
      }));
      return {
        ...state,
        acknowledgedIds: newAcked,
        alerts: newAlerts,
        units: newUnits,
      };
    }

    case 'SET_API_KEY':
      return { ...state, apiKey: action.key };

    case 'SET_ANALYSIS_LOADING':
      return {
        ...state,
        analyses: {
          ...state.analyses,
          [action.unitId]: {
            unitId: action.unitId,
            summary: '',
            rootCause: '',
            recommendation: '',
            urgency: 'monitor',
            loading: true,
          },
        },
      };

    case 'SET_ANALYSIS':
      return {
        ...state,
        analyses: {
          ...state.analyses,
          [action.analysis.unitId]: action.analysis,
        },
      };

    case 'REFRESH':
      return {
        ...state,
        units: action.units,
        alerts: action.alerts,
        lastRefresh: action.lastRefresh,
      };

    default:
      return state;
  }
}

export interface HVACStore {
  units: HVACUnit[];
  alerts: Alert[];
  acknowledgedIds: Set<string>;
  apiKey: string;
  analyses: Record<string, AIAnalysis>;
  lastRefresh: number;
  actions: {
    acknowledgeAlert: (alertId: string) => void;
    setApiKey: (key: string) => Promise<void>;
    requestAnalysis: (unitId: string) => Promise<void>;
    refresh: () => void;
  };
}

const HVACContext = createContext<HVACStore | null>(null);

const initialState: HVACState = {
  units: [],
  alerts: [],
  acknowledgedIds: new Set(),
  apiKey: '',
  analyses: {},
  lastRefresh: 0,
  dataset: {},
};

export function HVACStoreProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(hvacReducer, initialState);

  // Initialize on mount
  useEffect(() => {
    async function init() {
      const [storedKey, storedAck] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEY_API),
        AsyncStorage.getItem(STORAGE_KEY_ACK),
      ]);

      const apiKey = storedKey ?? '';
      const ackedArray: string[] = storedAck ? (JSON.parse(storedAck) as string[]) : [];
      const acknowledgedIds = new Set(ackedArray);

      const dataset = generateSensorDataset();

      // Build placeholder units first to pass to generateAlerts
      const placeholderUnits: HVACUnit[] = HVAC_UNITS_META.map((meta) => ({
        id: meta.id,
        name: meta.name,
        location: meta.location,
        floor: meta.floor,
        status: 'normal' as UnitStatus,
        lastUpdated: Date.now(),
        sensors: dataset[meta.id] ?? {
          temperature: [],
          airflow: [],
          vibration: [],
          pressure: [],
        },
        activeAlerts: [],
      }));

      const alerts = generateAlerts(placeholderUnits, dataset, acknowledgedIds);
      const units = buildUnits(dataset, alerts);

      dispatch({
        type: 'INIT',
        payload: {
          units,
          alerts,
          acknowledgedIds,
          apiKey,
          analyses: {},
          lastRefresh: Date.now(),
          dataset,
        },
      });
    }

    void init();
  }, []);

  // Persist acknowledgedIds when they change
  useEffect(() => {
    if (state.lastRefresh === 0) return; // not yet initialized
    const arr = Array.from(state.acknowledgedIds);
    void AsyncStorage.setItem(STORAGE_KEY_ACK, JSON.stringify(arr));
  }, [state.acknowledgedIds, state.lastRefresh]);

  const acknowledgeAlert = useCallback((alertId: string) => {
    dispatch({ type: 'ACKNOWLEDGE_ALERT', alertId });
  }, []);

  const setApiKey = useCallback(async (key: string) => {
    dispatch({ type: 'SET_API_KEY', key });
    await AsyncStorage.setItem(STORAGE_KEY_API, key);
  }, []);

  const requestAnalysis = useCallback(
    async (unitId: string) => {
      const unit = state.units.find((u) => u.id === unitId);
      if (!unit) return;

      dispatch({ type: 'SET_ANALYSIS_LOADING', unitId });

      const analysis = await analyzeUnit(
        {
          unit,
          recentReadings: state.dataset[unitId] ?? {
            temperature: [],
            airflow: [],
            vibration: [],
            pressure: [],
          },
          activeAlerts: state.alerts.filter((a) => a.unitId === unitId),
          normalRanges: SENSOR_NORMAL_RANGES,
        },
        state.apiKey,
      );

      dispatch({ type: 'SET_ANALYSIS', analysis });
    },
    [state.units, state.dataset, state.alerts, state.apiKey],
  );

  const refresh = useCallback(() => {
    const { dataset, acknowledgedIds } = state;
    if (Object.keys(dataset).length === 0) return;

    const placeholderUnits: HVACUnit[] = HVAC_UNITS_META.map((meta) => ({
      id: meta.id,
      name: meta.name,
      location: meta.location,
      floor: meta.floor,
      status: 'normal' as UnitStatus,
      lastUpdated: Date.now(),
      sensors: dataset[meta.id] ?? {
        temperature: [],
        airflow: [],
        vibration: [],
        pressure: [],
      },
      activeAlerts: [],
    }));

    const alerts = generateAlerts(placeholderUnits, dataset, acknowledgedIds);
    const units = buildUnits(dataset, alerts);

    dispatch({ type: 'REFRESH', units, alerts, lastRefresh: Date.now() });
  }, [state]);

  const store = useMemo<HVACStore>(
    () => ({
      units: state.units,
      alerts: state.alerts,
      acknowledgedIds: state.acknowledgedIds,
      apiKey: state.apiKey,
      analyses: state.analyses,
      lastRefresh: state.lastRefresh,
      actions: {
        acknowledgeAlert,
        setApiKey,
        requestAnalysis,
        refresh,
      },
    }),
    [state, acknowledgeAlert, setApiKey, requestAnalysis, refresh],
  );

  return React.createElement(HVACContext.Provider, { value: store }, children);
}

export function useHVACStore(): HVACStore {
  const ctx = useContext(HVACContext);
  if (!ctx) throw new Error('useHVACStore must be used within HVACStoreProvider');
  return ctx;
}
