import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MonthlyConsumptionThresholdComponent } from '../../../../settings/presentation/components/monthly-consumption-threshold/monthly-consumption-threshold.component';
import { Router, RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { Alert, AlertSeverity, AlertStatus } from '../../../domain/model/alert.entity';
import { AlertsStore } from '../../../application/alerts.store';
import { TranslatePipe } from '@ngx-translate/core';
import { AlertDatePipe, AlertTextPipe } from '../../pipes/alert-localize.pipe';

@Component({
  selector: 'app-alerts-view',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    MatIconModule,
    TranslatePipe,
    AlertTextPipe,
    AlertDatePipe,
    MonthlyConsumptionThresholdComponent
  ],
  templateUrl: './alerts-view.component.html',
  styleUrl: './alerts-view.component.css'
})
export class AlertsViewComponent implements OnInit {
  readonly store = inject(AlertsStore);
  private readonly router = inject(Router);

  readonly categories: string[] = [
    'Todos',
    'Consumo alto',
    'Dispositivo desconectado',
    'Mantenimiento',
  ];

  ngOnInit(): void {
    this.store.loadAll();
  }

  selectCategory(category: string): void {
    this.store.selectCategory(category);
  }

  onSortChange(sort: string): void {
    this.store.setSort(sort);
  }

  getSeverityIcon(severity: AlertSeverity): string {
    switch (severity) {
      case 'critical':
      case 'error':
        return 'error_outline';
      case 'warning':
        return 'warning_amber';
      case 'info':
      default:
        return 'info_outline';
    }
  }

  getPillClass(status: AlertStatus): string {
    return status === 'Activa' ? 'pill-active' : 'pill-resolved';
  }

  markAsRead(id: number, event?: Event): void {
    if (event) event.stopPropagation();
    this.store.markAsRead(id);
  }

  markAllAsRead(): void {
    this.store.markAllAsRead();
  }

  refreshAlerts(): void {
    this.store.loadAll();
  }

  markAlertAsRead(alert: Alert): void {
    if (alert.read && alert.status !== 'Activa') return;
    this.store.markAsRead(alert.id);
  }

  goToSettings(): void {
    this.router.navigate(['/configuracion']);
  }

  goToRecommendations(): void {
    this.router.navigate(['/recomendaciones']);
  }
}
