import { Component, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { AlertsStore } from '../../../application/alerts.store';
import { Alert } from '../../../domain/model/alert.entity';
import { AlertDatePipe, AlertTextPipe } from '../../pipes/alert-localize.pipe';

@Component({
  selector: 'app-overload-alert-banner',
  standalone: true,
  imports: [CommonModule, MatIconModule, TranslatePipe, AlertTextPipe, AlertDatePipe],
  templateUrl: './overload-alert-banner.component.html',
  styleUrl: './overload-alert-banner.component.css'
})
export class OverloadAlertBannerComponent {
  readonly store = inject(AlertsStore);
  private readonly router = inject(Router);

  readonly modalOpen = signal<boolean>(false);
  readonly selectedAlert = signal<Alert | null>(null);
  private readonly localShownModalAlertIds = new Set<number>();

  constructor() {
    effect(() => {
      const primary = this.store.primaryOverloadAlert();
      const alreadyShown = primary
        ? (this.store.hasShownOverloadModal
            ? this.store.hasShownOverloadModal(primary.id)
            : this.localShownModalAlertIds.has(primary.id))
        : false;
      if (primary && primary.severity === 'critical' && !alreadyShown) {
        if (this.store.markOverloadModalShown) {
          this.store.markOverloadModalShown(primary.id);
        } else {
          this.localShownModalAlertIds.add(primary.id);
        }
        this.selectedAlert.set(primary);
        this.modalOpen.set(true);
      }
    });
  }

  openModal(alert: Alert): void {
    this.selectedAlert.set(alert);
    this.modalOpen.set(true);
  }

  closeModal(): void {
    this.modalOpen.set(false);
  }

  acknowledgeAlert(alert: Alert): void {
    this.store.markAsRead(alert.id);
    this.modalOpen.set(false);
  }

  goToDevices(): void {
    this.modalOpen.set(false);
    this.router.navigate(['/dispositivos']);
  }

  goToAlerts(): void {
    this.modalOpen.set(false);
    this.router.navigate(['/alertas']);
  }
}