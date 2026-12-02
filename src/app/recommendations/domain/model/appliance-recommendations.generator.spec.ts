import { Device } from '../../../devices/domain/model/device.entity';
import { DeviceDistribution } from '../../../consumption/domain/model/device-distribution.entity';
import { generateApplianceRecommendations } from './appliance-recommendations.generator';

describe('generateApplianceRecommendations', () => {
  const sampleDevices = [
    new Device({
      id: 1,
      name: 'Aire Acondicionado Local',
      location: 'Salón Principal',
      category: 'Climatización',
      status: 'En línea',
      currentPowerKw: 1.8,
      todayKwh: 11.2,
      lastActivity: 'Ahora'
    }),
    new Device({
      id: 2,
      name: 'Congeladora Comercial',
      location: 'Cocina Industrial',
      category: 'Refrigeración',
      status: 'En línea',
      currentPowerKw: 0.55,
      todayKwh: 7.4,
      lastActivity: 'Ahora'
    }),
    new Device({
      id: 3,
      name: 'Equipos de Oficina / POS',
      location: 'Caja',
      category: 'Oficina',
      status: 'En línea',
      currentPowerKw: 0.25,
      todayKwh: 2.2,
      lastActivity: 'Ahora'
    })
  ];

  const distributions = [
    new DeviceDistribution({ id: 1, name: 'Aire Acondicionado Local', kwh: 11.2, percentage: 38.3, color: '#10b981' }),
    new DeviceDistribution({ id: 2, name: 'Congeladora Comercial', kwh: 7.4, percentage: 25.3, color: '#3b82f6' })
  ];

  it('generates Spanish appliance recommendations highlighting highest-consuming device share', () => {
    const items = generateApplianceRecommendations({
      userId: 2,
      lang: 'es',
      devices: sampleDevices,
      sensors: [],
      distributions
    });

    expect(items.length).toBe(3);
    expect(items[0].deviceName).toBe('Aire Acondicionado Local');
    expect(items[0].consumptionSharePct).toBe(38.3);
    expect(items[0].description).toContain('38.3%');
    expect(items[0].impact).toBe('high');
    expect(items[0].estimatedSavingKwh).toBeGreaterThan(0);
    expect(items[0].estimatedSavingAmount).toBeGreaterThan(0);
  });

  it('switches recommendation copy cleanly to English when lang is en', () => {
    const items = generateApplianceRecommendations({
      userId: 2,
      lang: 'en',
      devices: sampleDevices,
      sensors: [],
      distributions
    });

    expect(items[0].title).toBe('Optimize thermostat on Aire Acondicionado Local');
    expect(items[0].description).toContain('accounts for 38.3%');
    expect(items[1].title).toBe('Defrost & door seal check on Congeladora Comercial');
    expect(items[2].title).toBe('Eliminate standby draw on Equipos de Oficina / POS');
  });

  it('falls back to starter appliance recommendations when backend and devices are empty', () => {
    const items = generateApplianceRecommendations({
      userId: 2,
      lang: 'es',
      devices: [],
      sensors: [],
      distributions: []
    });

    expect(items.length).toBeGreaterThanOrEqual(4);
    expect(items.every(i => i.estimatedSavingKwh > 0 && i.estimatedSavingAmount > 0)).toBe(true);
  });
});
