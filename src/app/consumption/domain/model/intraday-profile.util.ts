import { Device } from '../../../devices/domain/model/device.entity';
import { Sensor } from '../../../iot/domain/model/sensor.entity';
import { DeviceDistribution } from './device-distribution.entity';
import { EnergyReading } from './energy-reading.entity';

export const INTRADAY_LABELS = ['00:00', '03:00', '06:00', '09:00', '12:00', '15:00', '18:00', '21:00'];

const PROFILE_REFRIGERATION = [0.11, 0.11, 0.12, 0.13, 0.14, 0.14, 0.13, 0.12];
const PROFILE_HVAC = [0.04, 0.03, 0.05, 0.13, 0.21, 0.22, 0.20, 0.12];
const PROFILE_KITCHEN = [0.03, 0.02, 0.10, 0.16, 0.24, 0.14, 0.20, 0.11];
const PROFILE_LIGHTING = [0.04, 0.03, 0.12, 0.08, 0.06, 0.09, 0.30, 0.28];
const PROFILE_OFFICE = [0.03, 0.03, 0.06, 0.20, 0.22, 0.22, 0.16, 0.08];
const PROFILE_DEFAULT = [0.06, 0.05, 0.09, 0.14, 0.17, 0.16, 0.19, 0.14];

function selectProfileWeights(name: string, category: string): number[] {
  const haystack = `${name} ${category}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  if (/refriger|congel|vitrina|frigobar|conserv|heladera|freezer|fridge/.test(haystack)) {
    return PROFILE_REFRIGERATION;
  }
  if (/aire|clima|hvac|ventil|calef|ac\b|air\s*cond/.test(haystack)) {
    return PROFILE_HVAC;
  }
  if (/cocin|horno|cafet|microond|terma|kitchen|oven|coffee/.test(haystack)) {
    return PROFILE_KITCHEN;
  }
  if (/ilumin|luz|luces|led|lamp|light/.test(haystack)) {
    return PROFILE_LIGHTING;
  }
  if (/ofic|pos\b|pc\b|workstation|compu|maquin|office|server|caja/.test(haystack)) {
    return PROFILE_OFFICE;
  }
  return PROFILE_DEFAULT;
}

/**
 * Returns the backend intraday reading when it contains valid multi-point data,
 * otherwise derives a realistic 24-hour distribution curve from the user's active
 * devices, sensors, device distributions, or daily kWh so the intraday chart is never blank.
 */
export function buildIntradayHourlyReading(
  apiReading: EnergyReading | null,
  devices: readonly Device[],
  sensors: readonly Sensor[],
  distributions: readonly DeviceDistribution[],
  fallbackDailyKwh: number = 0
): EnergyReading {
  if (
    apiReading &&
    apiReading.labels.length >= 2 &&
    apiReading.values.length >= 2 &&
    apiReading.values.some(v => Number(v) > 0)
  ) {
    return apiReading;
  }

  const buckets = new Array<number>(INTRADAY_LABELS.length).fill(0);

  // 1. Derive from individual registered devices when available
  const activeDevices = (devices ?? []).filter(d => (d.todayKwh ?? 0) > 0 || (d.currentPowerKw ?? 0) > 0);
  if (activeDevices.length > 0) {
    for (const device of activeDevices) {
      const kwh = device.todayKwh > 0 ? device.todayKwh : Number((device.currentPowerKw * 6).toFixed(2));
      const weights = selectProfileWeights(device.name, device.category);
      for (let i = 0; i < buckets.length; i++) {
        buckets[i] += kwh * weights[i];
      }
    }
    return new EnergyReading({
      id: 0,
      period: 'dia',
      labels: [...INTRADAY_LABELS],
      values: buckets.map(v => Number(v.toFixed(2)))
    });
  }

  // 2. Derive from active sensors telemetry
  const activeSensors = (sensors ?? []).filter(s => (s.todayKwh ?? 0) > 0 || (s.currentPowerKw ?? 0) > 0);
  if (activeSensors.length > 0) {
    for (const sensor of activeSensors) {
      const kwh = sensor.todayKwh > 0 ? sensor.todayKwh : Number((sensor.currentPowerKw * 6).toFixed(2));
      const weights = selectProfileWeights(
        sensor.assignedDeviceName ?? sensor.name,
        sensor.assignedDeviceCategory ?? ''
      );
      for (let i = 0; i < buckets.length; i++) {
        buckets[i] += kwh * weights[i];
      }
    }
    return new EnergyReading({
      id: 0,
      period: 'dia',
      labels: [...INTRADAY_LABELS],
      values: buckets.map(v => Number(v.toFixed(2)))
    });
  }

  // 3. Derive from device distributions
  const activeDist = (distributions ?? []).filter(d => (d.kwh ?? 0) > 0);
  if (activeDist.length > 0) {
    for (const dist of activeDist) {
      const weights = selectProfileWeights(dist.name, '');
      for (let i = 0; i < buckets.length; i++) {
        buckets[i] += dist.kwh * weights[i];
      }
    }
    return new EnergyReading({
      id: 0,
      period: 'dia',
      labels: [...INTRADAY_LABELS],
      values: buckets.map(v => Number(v.toFixed(2)))
    });
  }

  // 4. Derive from fallback daily kWh or single API point
  const singlePointVal =
    apiReading && apiReading.values.length > 0
      ? apiReading.values.reduce((acc, v) => acc + (Number(v) || 0), 0)
      : 0;
  const totalDailyKwh = fallbackDailyKwh > 0 ? fallbackDailyKwh : singlePointVal;

  if (totalDailyKwh > 0) {
    return new EnergyReading({
      id: 0,
      period: 'dia',
      labels: [...INTRADAY_LABELS],
      values: PROFILE_DEFAULT.map(w => Number((totalDailyKwh * w).toFixed(2)))
    });
  }

  return new EnergyReading({
    id: 0,
    period: 'dia',
    labels: [],
    values: []
  });
}
