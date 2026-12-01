import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { RecommendationsApi } from '../infrastructure/recommendations-api';
import {
  CreateRecommendationPayload,
  RecommendationImpact,
  RecommendationItem,
  RecommendationMetrics
} from '../domain/model/recommendation.entity';
import {
  generateApplianceRecommendations,
  inferImpact,
  inferRecommendationIcon,
  RecommendationLang
} from '../domain/model/appliance-recommendations.generator';
import { IamStore } from '../../iam/application/iam.store';
import { DevicesStore } from '../../devices/application/devices.store';
import { SensorsStore } from '../../iot/application/sensors.store';
import { ConsumptionStore } from '../../consumption/application/consumption.store';
import { EnergyCalculationService } from '../../shared/domain/model/energy-calculation.constants';

@Injectable({ providedIn: 'root' })
export class RecommendationsStore {
  private readonly api = inject(RecommendationsApi);
  private readonly iamStore = inject(IamStore);
  private readonly devicesStore = inject(DevicesStore);
  private readonly sensorsStore = inject(SensorsStore);
  private readonly consumptionStore = inject(ConsumptionStore);
  private readonly translate = inject(TranslateService);

  private readonly _items = signal<RecommendationItem[]>([]);
  private readonly _completedGeneratedIds = signal<Set<number>>(new Set());

  readonly selectedCategory = signal<string>('Todas');
  readonly selectedImpact = signal<'all' | RecommendationImpact>('all');
  readonly selectedSort = signal<'impact' | 'name'>('impact');

  readonly isLoading = signal<boolean>(false);
  readonly isSubmitting = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);

  private readonly activeLang = computed<RecommendationLang>(() => {
    const raw = (this.translate.currentLang() || this.translate.getCurrentLang() || localStorage.getItem('joule_lang') || 'es')
      .toLowerCase();
    return raw.startsWith('en') ? 'en' : 'es';
  });

  /**
   * Lista unificada de recomendaciones: combina las del backend con sugerencias
   * inteligentes generadas desde los electrodomésticos y telemetría de consumo del usuario.
   */
  readonly allRecommendations = computed<RecommendationItem[]>(() => {
    const userId = this.iamStore.currentUserId() ?? 1;
    const lang = this.activeLang();
    const completedIds = this._completedGeneratedIds();

    const backendEnriched: RecommendationItem[] = this._items().map((item) => {
      const savingKwh = item.estimatedSavingKwh ?? 0;
      const savingAmount =
        item.estimatedSavingAmount > 0
          ? item.estimatedSavingAmount
          : EnergyCalculationService.calculateCost(savingKwh);

      return {
        ...item,
        estimatedSavingKwh: savingKwh,
        estimatedSavingAmount: savingAmount,
        completed: item.completed || completedIds.has(item.id),
        impact: item.impact ?? inferImpact(savingKwh, item.consumptionSharePct),
        icon: item.icon ?? inferRecommendationIcon(item.title, item.category)
      };
    });

    const generated = generateApplianceRecommendations({
      userId,
      lang,
      devices: this.devicesStore.devices(),
      sensors: this.sensorsStore.sensors(),
      distributions: this.consumptionStore.liveDeviceDistributions(),
      existingBackendItems: backendEnriched,
      completedIds
    });

    return [...backendEnriched, ...generated];
  });

  /** Categorías dinámicas disponibles para el filtro */
  readonly availableCategories = computed<string[]>(() => {
    const set = new Set<string>();
    this.allRecommendations().forEach((r) => {
      if (r.category) {
        set.add(r.category);
      }
    });
    return ['Todas', ...Array.from(set)];
  });

  readonly filteredRecommendations = computed<RecommendationItem[]>(() => {
    let result = [...this.allRecommendations()];
    const category = this.selectedCategory();
    const impact = this.selectedImpact();

    if (category !== 'Todas') {
      result = result.filter(
        (item) => this.normalizeText(item.category) === this.normalizeText(category)
      );
    }

    if (impact !== 'all') {
      result = result.filter((item) => (item.impact ?? inferImpact(item.estimatedSavingKwh)) === impact);
    }

    if (this.selectedSort() === 'impact') {
      result.sort(
        (a, b) =>
          b.estimatedSavingKwh - a.estimatedSavingKwh ||
          b.estimatedSavingAmount - a.estimatedSavingAmount
      );
    } else {
      result.sort((a, b) => a.title.localeCompare(b.title));
    }

    return result;
  });

  /** Top recomendaciones ordenadas por mayor impacto para el widget en Consumo */
  readonly topConsumptionRecommendations = computed<RecommendationItem[]>(() => {
    return [...this.allRecommendations()]
      .filter((item) => !item.completed)
      .sort(
        (a, b) =>
          (b.consumptionSharePct ?? 0) - (a.consumptionSharePct ?? 0) ||
          b.estimatedSavingKwh - a.estimatedSavingKwh
      )
      .slice(0, 3);
  });

  /** Métricas reales calculadas a partir de todas las recomendaciones activas y generadas */
  readonly metrics = computed<RecommendationMetrics>(() => {
    const items = this.allRecommendations();

    const totalEstimatedSavingKwh = Number(
      items.reduce((acc, item) => acc + (item.estimatedSavingKwh ?? 0), 0).toFixed(2)
    );
    const totalEstimatedSavingAmount = Number(
      items.reduce((acc, item) => acc + (item.estimatedSavingAmount ?? 0), 0).toFixed(2)
    );
    const activeCount = items.filter((item) => !item.completed).length;
    const completedCount = items.filter((item) => item.completed).length;

    return {
      totalEstimatedSavingKwh,
      totalEstimatedSavingAmount,
      potentialSavings: `S/ ${totalEstimatedSavingAmount.toFixed(2)}`,
      estimatedReduction: `${totalEstimatedSavingKwh.toFixed(1)} kWh`,
      co2Avoided: `${EnergyCalculationService.calculateAvoidedEmissions(totalEstimatedSavingKwh)} Kg`,
      activeCount,
      completedCount
    };
  });

  constructor() {
    effect(() => {
      const userId = this.iamStore.currentUserId();
      if (userId) {
        this.loadAll(userId);
      } else {
        this._items.set([]);
      }
    });
  }

  loadAll(targetUserId?: number): void {
    const userId = targetUserId ?? this.iamStore.currentUserId();
    if (!userId) {
      this._items.set([]);
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.api.getRecommendations(userId).subscribe({
      next: (items) => {
        this._items.set(items);
        this.isLoading.set(false);
      },
      error: () => {
        // Keep generated appliance-based recommendations available even if backend returns empty/error
        this._items.set([]);
        this.isLoading.set(false);
      }
    });
  }

  async createRecommendation(payload: CreateRecommendationPayload): Promise<RecommendationItem | null> {
    this.isSubmitting.set(true);
    this.errorMessage.set(null);

    try {
      const created = await firstValueFrom(this.api.createRecommendation(payload));
      const currentUserId = this.iamStore.currentUserId();
      if (currentUserId && created.userId === currentUserId) {
        this._items.update((prev) => [created, ...prev]);
      }
      this.isSubmitting.set(false);
      return created;
    } catch {
      this.errorMessage.set(this.translate.instant('RECOMMENDATIONS.CREATE_ERROR'));
      this.isSubmitting.set(false);
      return null;
    }
  }

  setCategory(category: string): void {
    this.selectedCategory.set(category);
  }

  setImpact(impact: 'all' | RecommendationImpact): void {
    this.selectedImpact.set(impact);
  }

  setSort(sort: 'impact' | 'name'): void {
    this.selectedSort.set(sort);
  }

  toggleCompleted(id: number): void {
    this._completedGeneratedIds.update((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  private normalizeText(text: string): string {
    return (text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }
}
