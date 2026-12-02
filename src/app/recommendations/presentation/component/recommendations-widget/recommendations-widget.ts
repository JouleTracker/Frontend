import { Component, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { RecommendationsStore } from '../../../application/recommendations.store';
import { RecommendationItem } from '../../../domain/model/recommendation.entity';

@Component({
  selector: 'app-recommendations-widget',
  standalone: true,
  imports: [CommonModule, RouterLink, MatIconModule, TranslatePipe],
  templateUrl: './recommendations-widget.html',
  styleUrl: './recommendations-widget.css'
})
export class RecommendationsWidgetComponent {
  readonly store = inject(RecommendationsStore);

  readonly displayedRecommendations = computed<RecommendationItem[]>(() => {
    const top = this.store.topConsumptionRecommendations?.();
    if (top && top.length > 0) {
      return top;
    }
    return this.store.filteredRecommendations().slice(0, 3);
  });
}
