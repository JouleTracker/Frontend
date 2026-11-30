import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { ConsumptionStore } from '../../../application/consumption.store';
import {
  MonthlyGoalFormSubmit,
  MonthlyGoalModalComponent
} from '../monthly-goal-modal/monthly-goal-modal.component';

@Component({
  selector: 'app-monthly-goal-widget',
  standalone: true,
  imports: [CommonModule, MatIconModule, TranslatePipe, MonthlyGoalModalComponent],
  templateUrl: './monthly-goal-widget.component.html',
  styleUrl: './monthly-goal-widget.component.css'
})
export class MonthlyGoalWidgetComponent {
  readonly store = inject(ConsumptionStore);
  readonly modalOpen = signal<boolean>(false);

  openModal(): void {
    this.modalOpen.set(true);
  }

  closeModal(): void {
    this.modalOpen.set(false);
  }

  handleSaveGoal(payload: MonthlyGoalFormSubmit): void {
    this.store.saveMonthlyGoal(payload.targetKwh, payload.year, payload.month, () => {
      this.modalOpen.set(false);
    });
  }

  handleDeleteGoal(): void {
    this.store.deleteMonthlyGoal(() => {
      this.modalOpen.set(false);
    });
  }
}