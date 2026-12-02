import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { AreasApi } from '../infrastructure/areas-api';
import { Area } from '../domain/model/area.entity';
import { AreaResource } from '../infrastructure/area-response';
import { DevicesStore } from '../../devices/application/devices.store';
import { SensorsStore } from '../../iot/application/sensors.store';
import { IamStore } from '../../iam/application/iam.store';
import { ELECTRICITY_TARIFF_PER_KWH } from '../../shared/domain/model/energy-calculation.constants';

export interface AreaMetrics {
  area: Area;
  deviceCount: number;
  onlineDeviceCount: number;
  currentPowerKw: number;
  todayKwh: number;
  todayCostSoles: number;
  hasDevices: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class AreasStore {
  private readonly api = inject(AreasApi);
  private readonly devicesStore = inject(DevicesStore);
  private readonly sensorsStore = inject(SensorsStore);
  private readonly iamStore = inject(IamStore);

  private readonly _areas = signal<Area[]>([]);
  readonly areas = this._areas.asReadonly();

  readonly loading = signal<boolean>(false);
  readonly error = signal<string | null>(null);

  /**
   * Vincula reactivamente cada área con los dispositivos físicos ubicados en ella
   * para calcular telemetría en tiempo real y consumo acumulado diario por zona (US-33).
   */
  readonly areasWithMetrics = computed<AreaMetrics[]>(() => {
    const areasList = this._areas();
    const allDevices = this.devicesStore.devices();
    const allSensors = this.sensorsStore.sensors();

    const areaIdsByDevice = new Map<number, Set<number>>();
    const sensorsByAreaId = new Map<number, typeof allSensors>();

    for (const sensor of allSensors) {
      if (sensor.businessAreaId !== null) {
        const list = sensorsByAreaId.get(sensor.businessAreaId) ?? [];
        list.push(sensor);
        sensorsByAreaId.set(sensor.businessAreaId, list);
      }

      if (
        sensor.assignedDeviceId === null ||
        sensor.businessAreaId === null
      ) continue;

      const areaIds =
        areaIdsByDevice.get(sensor.assignedDeviceId) ??
        new Set<number>();

      areaIds.add(sensor.businessAreaId);
      areaIdsByDevice.set(sensor.assignedDeviceId, areaIds);
    }

    const normalize = (value: string): string =>
      (value || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();

    const normalizedAreaNames = new Map<number, string>(
      areasList.map((a) => [a.id, normalize(a.name)])
    );

    return areasList.map((area) => {
      const targetName = normalizedAreaNames.get(area.id) ?? '';

      // Priority 1 (US-32): Match devices using explicit sensor area identifiers.
      // Priority 2: If a device has no sensor with an explicit businessAreaId, match via device.location.
      const areaDevices = allDevices.filter((device) => {
        const areaIds = areaIdsByDevice.get(device.id);
        if (areaIds && areaIds.size > 0) {
          return areaIds.size === 1 && areaIds.has(area.id);
        }

        const deviceLoc = normalize(device.location);
        if (!deviceLoc || !targetName) return false;
        if (deviceLoc === targetName) return true;

        // Unambiguous partial match (e.g. "Cocina" <-> "Cocina Industrial") only if unique across areas
        const matchingAreas = areasList.filter((a) => {
          const aName = normalizedAreaNames.get(a.id) ?? '';
          return aName.length >= 3 && (deviceLoc.includes(aName) || aName.includes(deviceLoc));
        });
        return matchingAreas.length === 1 && matchingAreas[0].id === area.id;
      });

      const matchedDeviceIds = new Set(areaDevices.map((d) => d.id));
      const extraAreaSensors = (sensorsByAreaId.get(area.id) ?? []).filter(
        (s) => s.assignedDeviceId === null || !matchedDeviceIds.has(s.assignedDeviceId)
      );

      const deviceCount = areaDevices.length + extraAreaSensors.length;
      const onlineDeviceCount =
        areaDevices.filter((d) => d.status === 'En línea').length +
        extraAreaSensors.filter((s) => s.status === 'En línea').length;
      const currentPowerKw = Number(
        (
          areaDevices.reduce((sum, d) => sum + (d.currentPowerKw || 0), 0) +
          extraAreaSensors.reduce((sum, s) => sum + (s.currentPowerKw || 0), 0)
        ).toFixed(2)
      );
      const todayKwh = Number(
        (
          areaDevices.reduce((sum, d) => sum + (d.todayKwh || 0), 0) +
          extraAreaSensors.reduce((sum, s) => sum + (s.todayKwh || 0), 0)
        ).toFixed(2)
      );
      const todayCostSoles = Number((todayKwh * ELECTRICITY_TARIFF_PER_KWH).toFixed(2));

      return {
        area,
        deviceCount,
        onlineDeviceCount,
        currentPowerKw,
        todayKwh,
        todayCostSoles,
        hasDevices: deviceCount > 0
      };
    });
  });

  /** Total de áreas registradas */
  readonly totalAreas = computed(() => this._areas().length);

  /** Potencia total en tiempo real de todas las áreas */
  readonly totalPowerKw = computed(() => {
    return Number(
      this.areasWithMetrics()
        .reduce((sum, m) => sum + m.currentPowerKw, 0)
        .toFixed(2)
    );
  });

  /** Consumo acumulado hoy entre todas las áreas */
  readonly totalTodayKwh = computed(() => {
    return Number(
      this.areasWithMetrics()
        .reduce((sum, m) => sum + m.todayKwh, 0)
        .toFixed(2)
    );
  });

  /** Costo total estimado del día */
  readonly totalTodayCostSoles = computed(() => {
    return Number((this.totalTodayKwh() * ELECTRICITY_TARIFF_PER_KWH).toFixed(2));
  });

  /** Área con mayor consumo energético hoy */
  readonly topConsumingArea = computed<AreaMetrics | null>(() => {
    const list = this.areasWithMetrics();
    if (list.length === 0) return null;
    return [...list].sort((a, b) => b.todayKwh - a.todayKwh)[0] || null;
  });

  constructor() {
    effect(() => {
      const userId = this.iamStore.currentUserId();
      if (userId) {
        this.loadAreas();
      }
    });
  }

  loadAreas(): void {
    this.loading.set(true);
    this.error.set(null);

    this.api.getAreas().subscribe({
      next: (areas) => {
        this._areas.set(areas);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(err.message);
        this.loading.set(false);
      }
    });
  }

  createArea(payload: Partial<AreaResource>): Observable<Area> {
    return this.api.createArea(payload).pipe(
      tap((newArea) => {
        this._areas.update((prev) => [...prev, newArea]);
      })
    );
  }

  updateArea(id: number, changes: Partial<AreaResource>): Observable<Area> {
    return this.api.updateArea(id, changes).pipe(
      tap((updated) => {
        this._areas.update((prev) => prev.map((a) => (a.id === id ? updated : a)));
      })
    );
  }

  deleteArea(id: number): Observable<void> {
    return this.api.deleteArea(id).pipe(
      tap(() => {
        this._areas.update((prev) => prev.filter((a) => a.id !== id));
      })
    );
  }
}
