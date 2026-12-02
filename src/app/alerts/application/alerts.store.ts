import { Injectable, OnDestroy, computed, effect, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { TranslateService } from '@ngx-translate/core';
import { AlertsApi } from '../infrastructure/alerts-api';
import { Alert } from '../domain/model/alert.entity';
import { IamStore } from '../../iam/application/iam.store';
import { environment } from '../../../environments/environment';

interface SensorItem {
  id: number;
  userId: number;
  name: string;
  todayKwh: number;
  recommendedDailyKwh: number | null;
  assignedDeviceName?: string;
}

@Injectable({
  providedIn: 'root'
})
export class AlertsStore implements OnDestroy {
  private readonly alertsSignal = signal<Alert[]>([]);
  readonly alerts = this.alertsSignal.asReadonly();

  private readonly criticalAlertsSignal = signal<Alert[]>([]);

  private readonly selectedCategorySignal = signal<string>('Todos');
  readonly selectedCategory = this.selectedCategorySignal.asReadonly();

  private readonly selectedSortSignal = signal<string>('recent');
  readonly selectedSort = this.selectedSortSignal.asReadonly();

  private readonly loadingSignal = signal<boolean>(false);
  readonly loading = this.loadingSignal.asReadonly();

  private readonly updatingIdSignal = signal<number | null>(null);
  readonly updatingId = this.updatingIdSignal.asReadonly();

  private readonly errorSignal = signal<string | null>(null);
  readonly error = this.errorSignal.asReadonly();

  private readonly shownOverloadModalIds = new Set<number>();

  hasShownOverloadModal(alertId: number): boolean {
    return this.shownOverloadModalIds.has(alertId);
  }

  markOverloadModalShown(alertId: number): void {
    this.shownOverloadModalIds.add(alertId);
  }

  private pollingHandle: ReturnType<typeof setInterval> | null = null;

  readonly criticalOverloadAlerts = computed(() => {
    const merged = new Map<number, Alert>();
    for (const alert of this.criticalAlertsSignal()) {
      if (!alert.read && alert.status === 'Activa') {
        merged.set(alert.id, alert);
      }
    }
    for (const alert of this.alertsSignal()) {
      if (alert.isCritical) {
        merged.set(alert.id, alert);
      } else if (merged.has(alert.id) && (alert.read || alert.status !== 'Activa')) {
        merged.delete(alert.id);
      }
    }
    return Array.from(merged.values());
  });

  readonly hasCriticalOverload = computed(() => this.criticalOverloadAlerts().length > 0);
  readonly primaryOverloadAlert = computed(() => this.criticalOverloadAlerts()[0] ?? null);

  readonly filteredAlerts = computed(() => {
    let result = [...this.alertsSignal()];
    const category = this.selectedCategorySignal();
    const sort = this.selectedSortSignal();

    if (category !== 'Todos') {
      result = result.filter(
        a => a.category.toLowerCase() === category.toLowerCase()
      );
    }

    if (sort === 'severity') {
      const weight: Record<string, number> = { critical: 0, error: 1, warning: 2, info: 3 };
      result.sort((a, b) => (weight[a.severity] ?? 9) - (weight[b.severity] ?? 9));
    } else if (sort === 'status') {
      const weight: Record<string, number> = { Activa: 0, 'Leída': 1, Resuelta: 2 };
      result.sort((a, b) => (weight[a.status] ?? 9) - (weight[b.status] ?? 9));
    } else {
      result.sort((a, b) => b.id - a.id);
    }

    return result;
  });

  readonly totalCount = computed(() => this.alertsSignal().length);
  readonly activeCount = computed(() => this.alertsSignal().filter(a => a.status === 'Activa').length);
  readonly resolvedCount = computed(() =>
    this.alertsSignal().filter(a => a.status === 'Leída' || a.status === 'Resuelta').length
  );

  private readonly http = inject(HttpClient);
  private readonly translate = inject(TranslateService);

  constructor(private api: AlertsApi, private iamStore: IamStore) {
    effect(() => {
      const userId = this.iamStore.currentUserId();
      if (userId) {
        this.loadAll();
      }
    });
  }

  ngOnDestroy(): void {
    this.stopAutoRefresh();
  }

  startAutoRefresh(intervalMs: number = 30000): void {
    this.stopAutoRefresh();
    this.pollingHandle = setInterval(() => {
      this.refreshSilent();
    }, intervalMs);
  }

  stopAutoRefresh(): void {
    if (this.pollingHandle !== null) {
      clearInterval(this.pollingHandle);
      this.pollingHandle = null;
    }
  }

  loadAll(): void {
    const userId = this.iamStore.currentUserId();
    this.loadingSignal.set(true);
    this.errorSignal.set(null);

    // 1. Cargar las alertas guardadas en la API
    this.api.getAlerts().subscribe({
      next: dbAlerts => {
        // 2. Consultar los sensores del usuario para evaluar excesos en tiempo real si el backend no los emitió aún
        const sensorsEndpoint = `${environment.apiBaseUrl}${environment.sensorsEndpointPath}?userId=${userId}`;
        this.http.get<SensorItem[]>(sensorsEndpoint).subscribe({
          next: sensors => {
            const dynamicSensorAlerts: Alert[] = [];

            // Detectar cualquier sensor que supere su límite recomendado sin duplicar alertas ya generadas por el backend
            sensors.forEach(sensor => {
              const alreadyInBackend = dbAlerts.some(
                a =>
                  a.sensorId === sensor.id ||
                  (a.status === 'Activa' && a.title.toLowerCase().includes(sensor.name.toLowerCase()))
              );
              if (!alreadyInBackend && sensor.recommendedDailyKwh && sensor.todayKwh > sensor.recommendedDailyKwh) {
                dynamicSensorAlerts.push(
                  new Alert({
                    id: 9000 + sensor.id,
                    sensorId: sensor.id,
                    title: this.translate.instant('ALERTS.DYNAMIC_LIMIT_TITLE', { name: sensor.name }),
                    description: this.translate.instant('ALERTS.DYNAMIC_LIMIT_DESC', {
                      device: sensor.assignedDeviceName ?? sensor.name,
                      today: sensor.todayKwh.toFixed(2),
                      limit: sensor.recommendedDailyKwh.toFixed(2)
                    }),
                    timeAgo: this.translate.instant('ALERTS.TIME_NOW'),
                    severity: 'warning',
                    actionUrl: '/dispositivos',
                    status: 'Activa'
                  })
                );
              }
            });

            // Combinar alertas dinámicas al inicio de la lista
            this.alertsSignal.set([...dynamicSensorAlerts, ...dbAlerts]);
            this.loadingSignal.set(false);
          },
          error: () => {
            // Si falla la consulta de sensores, al menos mostrar las alertas de la API
            this.alertsSignal.set(dbAlerts);
            this.loadingSignal.set(false);
          }
        });
      },
      error: err => {
        this.errorSignal.set(err.message);
        this.loadingSignal.set(false);
      }
    });

    this.loadCriticalAlerts();
  }

  refreshSilent(): void {
    this.api.getAlerts().subscribe({
      next: data => this.alertsSignal.set(data),
      error: () => {}
    });
    this.loadCriticalAlerts();
  }

  loadCriticalAlerts(): void {
    this.api.getCriticalAlerts().subscribe({
      next: data => this.criticalAlertsSignal.set(data),
      error: () => {}
    });
  }

  selectCategory(category: string): void {
    this.selectedCategorySignal.set(category);
  }

  setSort(sort: string): void {
    this.selectedSortSignal.set(sort);
  }

  /**
   * Marca una alerta como leída / resuelta en el backend y en la sesión actual.
   */
  markAsRead(id: number): void {
    this.updatingIdSignal.set(id);
    this.alertsSignal.update(list =>
      list.map(a =>
        a.id === id
          ? new Alert({
              id: a.id,
              userId: a.userId,
              sensorId: a.sensorId,
              category: a.category,
              deviceId: a.deviceId,
              deviceName: a.deviceName,
              location: a.location,
              currentPowerKw: a.currentPowerKw,
              timestamp: a.timestamp,
              title: a.title,
              description: a.description,
              message: a.message,
              timeAgo: a.timeAgo,
              severity: 'info',
              actionUrl: a.actionUrl,
              read: true,
              status: 'Leída'
            })
          : a
      )
    );
    this.criticalAlertsSignal.update(list => list.filter(item => item.id !== id));

    if (id < 9000) {
      this.api.markAsRead(id).subscribe({
        next: updated => {
          this.alertsSignal.update(list => list.map(item => (item.id === id ? updated : item)));
          this.updatingIdSignal.set(null);
        },
        error: () => {
          this.updatingIdSignal.set(null);
        }
      });
    } else {
      this.updatingIdSignal.set(null);
    }
  }

  /**
   * Marca todas las alertas activas como leídas.
   */
  markAllAsRead(): void {
    const activePersisted = this.alertsSignal().filter(
      a => a.status === 'Activa' && a.id < 9000
    );

    this.alertsSignal.update(list =>
      list.map(a =>
        new Alert({
          id: a.id,
          userId: a.userId,
          sensorId: a.sensorId,
          category: a.category,
          deviceId: a.deviceId,
          deviceName: a.deviceName,
          location: a.location,
          currentPowerKw: a.currentPowerKw,
          timestamp: a.timestamp,
          title: a.title,
          description: a.description,
          message: a.message,
          timeAgo: a.timeAgo,
          severity: 'info',
          actionUrl: a.actionUrl,
          read: true,
          status: 'Leída'
        })
      )
    );
    this.criticalAlertsSignal.set([]);

    activePersisted.forEach(alert => {
      this.api.markAsRead(alert.id).subscribe({
        error: () => {
          // Ignore individual failures during bulk read
        }
      });
    });
  }
}
