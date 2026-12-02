import { Device } from '../../../devices/domain/model/device.entity';
import { Sensor } from '../../../iot/domain/model/sensor.entity';
import { DeviceDistribution } from '../../../consumption/domain/model/device-distribution.entity';
import { EnergyCalculationService } from '../../../shared/domain/model/energy-calculation.constants';
import { RecommendationImpact, RecommendationItem } from './recommendation.entity';

export type RecommendationLang = 'es' | 'en';

type ApplianceArchetype =
  | 'hvac'
  | 'freezer'
  | 'display_cooler'
  | 'fridge'
  | 'lighting'
  | 'office'
  | 'kitchen'
  | 'entertainment'
  | 'machinery'
  | 'generic';

interface ApplianceTelemetryInput {
  id: number;
  name: string;
  category: string;
  todayKwh: number;
  currentPowerKw: number;
  sharePct?: number;
  recommendedDailyKwh?: number | null;
}

function normalize(text: string): string {
  return (text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function detectArchetype(name: string, category: string): ApplianceArchetype {
  const haystack = `${normalize(name)} ${normalize(category)}`;

  if (/aire\s*acond|climatiz|hvac|split|air\s*cond|calefacc|ventilad/.test(haystack)) {
    return 'hvac';
  }
  if (/congelador|freezer/.test(haystack)) {
    return 'freezer';
  }
  if (/vitrina|exhibidor|conservador|display\s*cool/.test(haystack)) {
    return 'display_cooler';
  }
  if (/refrigerad|frigobar|heladera|fridge|refrigerac/.test(haystack)) {
    return 'fridge';
  }
  if (/iluminac|luces|luz\b|led\b|luminaria|lighting|lamp/.test(haystack)) {
    return 'lighting';
  }
  if (/oficina|pos\b|punto\s*de\s*venta|caja|workstation|computad|\bpc\b|impresora|servidor|office/.test(haystack)) {
    return 'office';
  }
  if (/horno|cocina|cafetera|microondas|freidora|terma|hervidor|kitchen|oven|coffee/.test(haystack)) {
    return 'kitchen';
  }
  if (/\btv\b|televisor|consola|entretenim|audio|media/.test(haystack)) {
    return 'entertainment';
  }
  if (/maquinaria|compresor|motor|bomba|lavadora|secadora|machinery/.test(haystack)) {
    return 'machinery';
  }
  return 'generic';
}

interface ArchetypeTemplate {
  category: string;
  icon: string;
  savingRate: number;
  defaultMonthlyKwh: number;
  buildTitle: (name: string, lang: RecommendationLang) => string;
  buildDesc: (
    name: string,
    lang: RecommendationLang,
    sharePrefix: string,
    overLimitNote: string
  ) => string;
}

const ARCHETYPE_TEMPLATES: Record<ApplianceArchetype, ArchetypeTemplate> = {
  hvac: {
    category: 'Climatización',
    icon: 'ac_unit',
    savingRate: 0.16,
    defaultMonthlyKwh: 260,
    buildTitle: (name, lang) =>
      lang === 'es'
        ? `Optimizar temperatura en ${name}`
        : `Optimize thermostat on ${name}`,
    buildDesc: (_name, lang, sharePrefix, overLimitNote) =>
      lang === 'es'
        ? `${sharePrefix}${overLimitNote}Mantener el termostato en 24 °C, limpiar los filtros cada mes y apagar el equipo 30 min antes del cierre reduce hasta 16% el esfuerzo del compresor.`
        : `${sharePrefix}${overLimitNote}Keeping the thermostat at 24°C, cleaning filters monthly, and turning off 30 min before closing reduces compressor load by up to 16%.`
  },
  freezer: {
    category: 'Refrigeración',
    icon: 'severe_cold',
    savingRate: 0.13,
    defaultMonthlyKwh: 190,
    buildTitle: (name, lang) =>
      lang === 'es'
        ? `Descongelado y sellos en ${name}`
        : `Defrost & door seal check on ${name}`,
    buildDesc: (_name, lang, sharePrefix, overLimitNote) =>
      lang === 'es'
        ? `${sharePrefix}${overLimitNote}Ajustar a -18 °C, revisar los empaques magnéticos y retirar la escarcha acumulada evita sobreesfuerzos del compresor las 24 h.`
        : `${sharePrefix}${overLimitNote}Setting to -18°C, inspecting magnetic door gaskets, and clearing frost buildup prevents continuous compressor overload.`
  },
  display_cooler: {
    category: 'Refrigeración',
    icon: 'storefront',
    savingRate: 0.15,
    defaultMonthlyKwh: 175,
    buildTitle: (name, lang) =>
      lang === 'es'
        ? `Modo nocturno en ${name}`
        : `Night curtain & schedule for ${name}`,
    buildDesc: (_name, lang, sharePrefix, overLimitNote) =>
      lang === 'es'
        ? `${sharePrefix}${overLimitNote}Apagar la iluminación interior fuera de horario comercial, calibrar entre 4 °C y 6 °C y usar cortina térmica nocturna ahorra energía diaria.`
        : `${sharePrefix}${overLimitNote}Switching off interior display lighting after hours, calibrating to 4°C–6°C, and using a night thermal curtain lowers daily kWh.`
  },
  fridge: {
    category: 'Refrigeración',
    icon: 'kitchen',
    savingRate: 0.11,
    defaultMonthlyKwh: 110,
    buildTitle: (name, lang) =>
      lang === 'es'
        ? `Eficiencia térmica en ${name}`
        : `Thermal efficiency on ${name}`,
    buildDesc: (_name, lang, sharePrefix, overLimitNote) =>
      lang === 'es'
        ? `${sharePrefix}${overLimitNote}Mantener el compartimento a 4 °C, dejar 10 cm de ventilación trasera y limpiar el condensador cada 6 meses optimiza el ciclo de frío.`
        : `${sharePrefix}${overLimitNote}Keeping the fridge at 4°C, leaving 10 cm rear clearance, and cleaning condenser coils twice a year improves cooling efficiency.`
  },
  lighting: {
    category: 'Iluminación',
    icon: 'lightbulb',
    savingRate: 0.20,
    defaultMonthlyKwh: 95,
    buildTitle: (name, lang) =>
      lang === 'es'
        ? `Control horario y zonas en ${name}`
        : `Schedule & zone control for ${name}`,
    buildDesc: (_name, lang, sharePrefix, overLimitNote) =>
      lang === 'es'
        ? `${sharePrefix}${overLimitNote}Sectorizar circuitos, aprovechar luz natural en horario diurno e instalar sensores de presencia en áreas de paso reduce el gasto eléctrico.`
        : `${sharePrefix}${overLimitNote}Zoning lighting circuits, maximizing daylight during peak sun hours, and adding occupancy sensors cuts wasted energy.`
  },
  office: {
    category: 'Oficina',
    icon: 'computer',
    savingRate: 0.18,
    defaultMonthlyKwh: 85,
    buildTitle: (name, lang) =>
      lang === 'es'
        ? `Eliminar consumo en espera en ${name}`
        : `Eliminate standby draw on ${name}`,
    buildDesc: (_name, lang, sharePrefix, overLimitNote) =>
      lang === 'es'
        ? `${sharePrefix}${overLimitNote}Activar suspensión automática tras 15 min de inactividad y usar regleta inteligente al cierre elimina el consumo fantasma nocturno.`
        : `${sharePrefix}${overLimitNote}Enabling automatic sleep after 15 min idle and cutting power via smart strip after closing eliminates overnight phantom loads.`
  },
  kitchen: {
    category: 'Cocina',
    icon: 'microwave',
    savingRate: 0.14,
    defaultMonthlyKwh: 140,
    buildTitle: (name, lang) =>
      lang === 'es'
        ? `Optimizar ciclos de uso en ${name}`
        : `Optimize operating cycles on ${name}`,
    buildDesc: (_name, lang, sharePrefix, overLimitNote) =>
      lang === 'es'
        ? `${sharePrefix}${overLimitNote}Agrupar preparaciones por lotes, evitar precalentamientos mayores a 10 min y apagar resistencias en horas valle reduce picos de demanda.`
        : `${sharePrefix}${overLimitNote}Batching preparation cycles, avoiding preheating beyond 10 min, and shutting off idle heaters trims peak demand.`
  },
  entertainment: {
    category: 'Entretenimiento',
    icon: 'tv',
    savingRate: 0.15,
    defaultMonthlyKwh: 55,
    buildTitle: (name, lang) =>
      lang === 'es'
        ? `Modo eco y apagado total en ${name}`
        : `Eco mode & full shutoff on ${name}`,
    buildDesc: (_name, lang, sharePrefix, overLimitNote) =>
      lang === 'es'
        ? `${sharePrefix}${overLimitNote}Activar el modo de ahorro de brillo y desconectar el standby nocturno evita consumo residual continuo.`
        : `${sharePrefix}${overLimitNote}Enabling eco brightness and disconnecting overnight standby eliminates continuous residual power draw.`
  },
  machinery: {
    category: 'Maquinaria',
    icon: 'precision_manufacturing',
    savingRate: 0.14,
    defaultMonthlyKwh: 210,
    buildTitle: (name, lang) =>
      lang === 'es'
        ? `Mantenimiento y horario valle en ${name}`
        : `Maintenance & off-peak scheduling for ${name}`,
    buildDesc: (_name, lang, sharePrefix, overLimitNote) =>
      lang === 'es'
        ? `${sharePrefix}${overLimitNote}Programar cargas intensivas fuera de hora punta (18:00–22:00) y realizar mantenimiento preventivo mejora el rendimiento eléctrico.`
        : `${sharePrefix}${overLimitNote}Shifting heavy runs outside peak tariff hours (18:00–22:00) and performing preventive servicing improves motor efficiency.`
  },
  generic: {
    category: 'Eficiencia',
    icon: 'bolt',
    savingRate: 0.12,
    defaultMonthlyKwh: 90,
    buildTitle: (name, lang) =>
      lang === 'es'
        ? `Optimizar horario operativo de ${name}`
        : `Optimize operating schedule for ${name}`,
    buildDesc: (_name, lang, sharePrefix, overLimitNote) =>
      lang === 'es'
        ? `${sharePrefix}${overLimitNote}Establecer horarios de encendido y verificar el consumo en espera evita sobrecostos mensuales en tu recibo eléctrico.`
        : `${sharePrefix}${overLimitNote}Setting automated on/off schedules and auditing standby power avoids recurring monthly energy waste.`
  }
};

export function inferImpact(savingKwh: number, sharePct?: number, overLimit?: boolean): RecommendationImpact {
  if (overLimit || (sharePct !== undefined && sharePct >= 25) || savingKwh >= 30) {
    return 'high';
  }
  if ((sharePct !== undefined && sharePct >= 12) || savingKwh >= 14) {
    return 'medium';
  }
  return 'low';
}

export function inferRecommendationIcon(title: string, category: string): string {
  const archetype = detectArchetype(title, category);
  return ARCHETYPE_TEMPLATES[archetype].icon;
}

/**
 * Generates bilingual, appliance-specific recommendations derived directly from
 * the user's devices, IoT sensors, and device consumption distribution percentages.
 */
export function generateApplianceRecommendations(params: {
  userId: number;
  lang: RecommendationLang;
  devices: readonly Device[];
  sensors: readonly Sensor[];
  distributions: readonly DeviceDistribution[];
  existingBackendItems?: readonly RecommendationItem[];
  completedIds?: ReadonlySet<number>;
}): RecommendationItem[] {
  const { userId, lang, devices, sensors, distributions, existingBackendItems = [], completedIds = new Set() } = params;

  const distByName = new Map<string, DeviceDistribution>();
  for (const dist of distributions) {
    distByName.set(normalize(dist.name), dist);
  }

  const sensorByDeviceId = new Map<number, Sensor>();
  const sensorByName = new Map<string, Sensor>();
  for (const sensor of sensors) {
    if (sensor.assignedDeviceId !== null) {
      sensorByDeviceId.set(sensor.assignedDeviceId, sensor);
    }
    if (sensor.assignedDeviceName) {
      sensorByName.set(normalize(sensor.assignedDeviceName), sensor);
    }
  }

  const totalDevicesKwh = devices.reduce((sum, d) => sum + (d.todayKwh || 0), 0);

  // Build unified appliance inputs from registered devices + any extra distribution entries
  const applianceMap = new Map<string, ApplianceTelemetryInput>();

  for (const device of devices) {
    const key = normalize(device.name);
    const dist = distByName.get(key);
    const sensor = sensorByDeviceId.get(device.id) ?? sensorByName.get(key);
    const todayKwh = Math.max(device.todayKwh || 0, sensor?.todayKwh || 0);
    const sharePct =
      dist && dist.percentage > 0
        ? Number(dist.percentage.toFixed(1))
        : totalDevicesKwh > 0 && todayKwh > 0
          ? Number(((todayKwh / totalDevicesKwh) * 100).toFixed(1))
          : undefined;

    applianceMap.set(key, {
      id: device.id,
      name: device.name,
      category: device.category || 'Otros',
      todayKwh,
      currentPowerKw: Math.max(device.currentPowerKw || 0, sensor?.currentPowerKw || 0),
      sharePct,
      recommendedDailyKwh: sensor?.recommendedDailyKwh ?? null
    });
  }

  // Include devices present in consumption distributions even if DevicesStore hasn't loaded them
  for (const dist of distributions) {
    const key = normalize(dist.name);
    if (!applianceMap.has(key) && (dist.kwh > 0 || dist.percentage > 0)) {
      applianceMap.set(key, {
        id: 5000 + dist.id,
        name: dist.name,
        category: '',
        todayKwh: dist.kwh,
        currentPowerKw: 0,
        sharePct: dist.percentage > 0 ? Number(dist.percentage.toFixed(1)) : undefined,
        recommendedDailyKwh: null
      });
    }
  }

  // Fallback baseline appliances only if user has neither backend recommendations nor registered telemetry yet
  if (applianceMap.size === 0 && existingBackendItems.length === 0) {
    const starterAppliances: ApplianceTelemetryInput[] = [
      { id: 8001, name: lang === 'es' ? 'Aire Acondicionado' : 'Air Conditioner', category: 'Climatización', todayKwh: 8.4, currentPowerKw: 1.4, sharePct: 36.0 },
      { id: 8002, name: lang === 'es' ? 'Congeladora Comercial' : 'Commercial Freezer', category: 'Refrigeración', todayKwh: 5.8, currentPowerKw: 0.45, sharePct: 24.8 },
      { id: 8003, name: lang === 'es' ? 'Vitrina Exhibidora' : 'Display Cooler', category: 'Refrigeración', todayKwh: 4.2, currentPowerKw: 0.32, sharePct: 18.0 },
      { id: 8004, name: lang === 'es' ? 'Iluminación LED' : 'LED Lighting', category: 'Iluminación', todayKwh: 2.8, currentPowerKw: 0.25, sharePct: 12.0 },
      { id: 8005, name: lang === 'es' ? 'Equipos de Oficina / POS' : 'Office / POS Equipment', category: 'Oficina', todayKwh: 2.1, currentPowerKw: 0.18, sharePct: 9.2 }
    ];
    for (const item of starterAppliances) {
      applianceMap.set(normalize(item.name), item);
    }
  }

  const existingNormalizedTitles = existingBackendItems.map(item => normalize(item.title));
  const sortedAppliances = Array.from(applianceMap.values()).sort(
    (a, b) => (b.sharePct ?? 0) - (a.sharePct ?? 0) || b.todayKwh - a.todayKwh || b.currentPowerKw - a.currentPowerKw
  );

  const generated: RecommendationItem[] = [];

  for (const app of sortedAppliances) {
    const appKey = normalize(app.name);
    // Avoid duplicating a recommendation already returned by backend for the same appliance
    if (existingNormalizedTitles.some(t => t.includes(appKey))) {
      continue;
    }

    const archetype = detectArchetype(app.name, app.category);
    const tpl = ARCHETYPE_TEMPLATES[archetype];
    const overLimit = Boolean(app.recommendedDailyKwh && app.todayKwh > app.recommendedDailyKwh);

    const projectedMonthlyKwh =
      app.todayKwh > 0
        ? app.todayKwh * 30
        : app.currentPowerKw > 0
          ? app.currentPowerKw * 6 * 30
          : tpl.defaultMonthlyKwh;

    const effectiveRate = overLimit ? Math.min(0.25, tpl.savingRate + 0.06) : tpl.savingRate;
    const estimatedSavingKwh = Number(Math.max(4.5, projectedMonthlyKwh * effectiveRate).toFixed(1));
    const estimatedSavingAmount = EnergyCalculationService.calculateCost(estimatedSavingKwh);

    const sharePrefix =
      app.sharePct !== undefined && app.sharePct >= 5
        ? lang === 'es'
          ? `${app.name} representa el ${app.sharePct.toFixed(1)}% de tu consumo total. `
          : `${app.name} accounts for ${app.sharePct.toFixed(1)}% of your total consumption. `
        : '';

    const overLimitNote =
      overLimit && app.recommendedDailyKwh
        ? lang === 'es'
          ? `Hoy registra ${app.todayKwh.toFixed(1)} kWh (límite: ${app.recommendedDailyKwh.toFixed(1)} kWh/día). `
          : `Recorded ${app.todayKwh.toFixed(1)} kWh today (limit: ${app.recommendedDailyKwh.toFixed(1)} kWh/day). `
        : '';

    const recId = 10000 + app.id;
    generated.push({
      id: recId,
      userId,
      title: tpl.buildTitle(app.name, lang),
      description: tpl.buildDesc(app.name, lang, sharePrefix, overLimitNote),
      estimatedSavingKwh,
      estimatedSavingAmount,
      category: tpl.category,
      completed: completedIds.has(recId),
      createdAt: new Date().toISOString(),
      deviceName: app.name,
      consumptionSharePct: app.sharePct,
      impact: inferImpact(estimatedSavingKwh, app.sharePct, overLimit),
      icon: tpl.icon,
      isGenerated: true
    });
  }

  return generated;
}
