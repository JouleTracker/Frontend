import { Component, computed, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { RecommendationsStore } from '../../../application/recommendations.store';
import { RecommendationImpact } from '../../../domain/model/recommendation.entity';
import { IamStore } from '../../../../iam/application/iam.store';
import { EnergyCalculationService } from '../../../../shared/domain/model/energy-calculation.constants';
import {
  PlanUpgradeRequiredComponent
} from '../../../../shared/presentation/components/plan-upgrade-required/plan-upgrade-required';

interface CategoryOption {
  label: string;
  value: string;
}

interface ImpactOption {
  label: string;
  value: 'all' | RecommendationImpact;
}

@Component({
  selector: 'app-recommendations-view',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatIconModule,
    PlanUpgradeRequiredComponent,
    TranslatePipe
  ],
  templateUrl: './recommendations-view.html',
  styleUrl: './recommendations-view.css',
})
export class RecommendationsViewComponent implements OnInit {
  readonly store = inject(RecommendationsStore);
  readonly iamStore = inject(IamStore);

  private readonly categoryKeyMap: Record<string, string> = {
    'Todas': 'RECOMMENDATIONS.CAT_ALL',
    'SAVING': 'RECOMMENDATIONS.CAT_SAVING',
    'EFFICIENCY': 'RECOMMENDATIONS.CAT_EFFICIENCY',
    'MAINTENANCE': 'RECOMMENDATIONS.CAT_MAINTENANCE',
    'GENERAL': 'RECOMMENDATIONS.CAT_GENERAL',
    'Eficiencia': 'RECOMMENDATIONS.CAT_EFFICIENCY',
    'Hogar': 'DEVICES.CAT_HOME',
    'Maquinaria': 'DEVICES.CAT_MACHINERY',
    'Refrigeración': 'DEVICES.CAT_REFRIGERATION',
    'Climatización': 'DEVICES.CAT_HVAC',
    'Iluminación': 'DEVICES.CAT_LIGHTING',
    'Oficina': 'DEVICES.CAT_OFFICE',
    'Cocina': 'DEVICES.CAT_KITCHEN',
    'Entretenimiento': 'DEVICES.CAT_ENTERTAINMENT',
    'Otros': 'DEVICES.CAT_OTHER',
  };

  readonly impactOptions: ImpactOption[] = [
    { label: 'RECOMMENDATIONS.IMPACT_ALL', value: 'all' },
    { label: 'RECOMMENDATIONS.IMPACT_HIGH', value: 'high' },
    { label: 'RECOMMENDATIONS.IMPACT_MEDIUM', value: 'medium' },
    { label: 'RECOMMENDATIONS.IMPACT_LOW', value: 'low' },
  ];

  getCategoryKey(cat: string): string {
    return this.categoryKeyMap[cat] ?? cat;
  }

  getImpactKey(impact?: RecommendationImpact | string): string {
    if (impact === 'high') return 'RECOMMENDATIONS.IMPACT_HIGH';
    if (impact === 'medium') return 'RECOMMENDATIONS.IMPACT_MEDIUM';
    return 'RECOMMENDATIONS.IMPACT_LOW';
  }

  getCo2Avoided(kwh: number): number {
    return EnergyCalculationService.calculateAvoidedEmissions(kwh);
  }

  /** Opciones de categoría derivadas dinámicamente con tipado explícito */
  readonly categories = computed<CategoryOption[]>(() => {
    return this.store.availableCategories().map((cat: string) => ({
      label: this.getCategoryKey(cat),
      value: cat
    }));
  });

  selectedSort = 'impact';

  ngOnInit(): void {
    if (this.iamStore.hasPlusAccess()) {
      this.store.loadAll();
    }
  }

  onSelectCategory(value: string): void {
    this.store.setCategory(value);
  }

  onSelectImpact(value: 'all' | RecommendationImpact): void {
    this.store.setImpact?.(value);
  }

  onToggleCompleted(id: number): void {
    this.store.toggleCompleted?.(id);
  }

  onSortChange(event: Event): void {
    const target = event.target as HTMLSelectElement;
    if (target) {
      const val = target.value as 'impact' | 'name';
      this.store.setSort(val);
    }
  }
}
