import { Device } from '../../../devices/domain/model/device.entity';
import { EnergyReading } from './energy-reading.entity';
import { INTRADAY_LABELS, buildIntradayHourlyReading } from './intraday-profile.util';

describe('buildIntradayHourlyReading', () => {
  it('returns backend hourly reading directly when it has multi-point positive data', () => {
    const backend = new EnergyReading({
      id: 1,
      period: 'dia',
      labels: ['08:00', '12:00', '16:00'],
      values: [1.2, 2.5, 1.8]
    });

    const result = buildIntradayHourlyReading(backend, [], [], []);
    expect(result).toBe(backend);
  });

  it('derives an intraday hourly curve from active devices when backend returns empty hourly readings', () => {
    const emptyApi = new EnergyReading({ id: 0, period: 'dia', labels: [], values: [] });
    const devices = [
      new Device({
        id: 1,
        name: 'Aire Acondicionado Local',
        location: 'Salón Principal',
        category: 'Climatización',
        status: 'En línea',
        currentPowerKw: 1.6,
        todayKwh: 12.0,
        lastActivity: 'Ahora'
      }),
      new Device({
        id: 2,
        name: 'Congeladora Comercial',
        location: 'Cocina Industrial',
        category: 'Refrigeración',
        status: 'En línea',
        currentPowerKw: 0.45,
        todayKwh: 8.0,
        lastActivity: 'Ahora'
      })
    ];

    const result = buildIntradayHourlyReading(emptyApi, devices, [], []);
    expect(result.labels).toEqual(INTRADAY_LABELS);
    expect(result.values.length).toBe(8);
    const total = result.values.reduce((acc, v) => acc + v, 0);
    expect(total).toBeCloseTo(20.0, 1);
    // Midday/afternoon HVAC peak should exceed early morning valley
    expect(result.values[5]).toBeGreaterThan(result.values[1]);
  });

  it('falls back to daily kWh estimate when devices and API readings are empty', () => {
    const result = buildIntradayHourlyReading(null, [], [], [], 10);
    expect(result.labels).toEqual(INTRADAY_LABELS);
    const total = result.values.reduce((acc, v) => acc + v, 0);
    expect(total).toBeCloseTo(10, 1);
  });
});
