import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { DevicesStore } from '../../../application/devices.store';
import { SensorsStore } from '../../../../iot/application/sensors.store';
import { Sensor } from '../../../../iot/domain/model/sensor.entity';
import { Device } from '../../../domain/model/device.entity';
import { DeviceIconOption, resolveDeviceIconOption } from '../../../domain/model/device-icon.util';
import { Sidebar } from '../../../../shared/presentation/components/sidebar/sidebar';
import { IamStore } from '../../../../iam/application/iam.store';
import { OverloadAlertBannerComponent } from '../../../../alerts/presentation/components/overload-alert-banner/overload-alert-banner.component';

import { TranslatePipe, TranslateService } from '@ngx-translate/core';

/**
 * Devices view component.
 * Displays real-time device monitoring, calculated energy metrics, category filters and actions.
 */
@Component({
  selector: 'app-devices-view',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, TranslatePipe, OverloadAlertBannerComponent],
  templateUrl: './devices-view.component.html',
  styleUrls: ['./devices-view.component.css'],
})
export class DevicesViewComponent {
  private readonly router = inject(Router);
  readonly store = inject(DevicesStore);
  readonly sensorsStore = inject(SensorsStore);
  readonly iamStore = inject(IamStore);
  private readonly translate = inject(TranslateService);

  /** Límite de dispositivos del plan actual (Starter 5, Plus 15, Pro ilimitado) */
  readonly deviceLimit = this.store.deviceLimit;
  readonly deviceCount = this.store.deviceCount;
  readonly canAddDevice = this.store.canAddDevice;

  /** Texto legible del límite alcanzado (ej. "5 of 15" o "3 of unlimited") */
  get deviceLimitLabel(): string {
    const limit = this.deviceLimit();
    const count = this.deviceCount();
    return Number.isFinite(limit)
      ? this.translate.instant('COMMON.LIMITED_COUNT', { count, limit })
      : this.translate.instant('COMMON.UNLIMITED_COUNT', { count });
  }

  private readonly categoryKeyMap: Record<string, string> = {
    'Todos': 'DEVICES.CAT_ALL',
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

  getCategoryKey(cat: string): string {
    return this.categoryKeyMap[cat] ?? cat;
  }

  getStatusKey(status: string): string {
    switch (status) {
      case 'En línea':
        return 'DEVICES.STATUS_ONLINE';
      case 'En espera':
        return 'DEVICES.STATUS_STANDBY';
      case 'Apagado':
        return 'DEVICES.STATUS_OFF';
      default:
        return status;
    }
  }

  get categories(): string[] {
    if (this.iamStore.isBusiness()) {
      return [
        'Todos',
        'Maquinaria',
        'Refrigeración',
        'Climatización',
        'Iluminación',
        'Oficina',
        'Cocina',
        'Otros'
      ];
    }
    return [
      'Todos',
      'Hogar',
      'Cocina',
      'Climatización',
      'Iluminación',
      'Entretenimiento',
      'Oficina',
      'Otros'
    ];
  }

  readonly selectedDevice = signal<Device | null>(null);
  readonly showDeleteModal = signal<boolean>(false);
  readonly isProcessing = signal<boolean>(false);

  addDevice(): void {
    this.router.navigate(['/dispositivos/nuevo']);
  }

  getSensorForDevice(deviceId: number): Sensor | undefined {
    return this.sensorsStore.sensors().find((s) => s.assignedDeviceId === deviceId);
  }

  getDeviceIcon(device: Device): DeviceIconOption {
    return resolveDeviceIconOption(device.id, device.category);
  }

  /** True si el dispositivo tiene un sensor vinculado que está desconectado (sin telemetría). */
  hasNoReading(deviceId: number): boolean {
    return this.getSensorForDevice(deviceId)?.status === 'Desconectado';
  }

  openDeleteModal(device: Device): void {
    this.selectedDevice.set(device);
    this.showDeleteModal.set(true);
  }

  closeDeleteModal(): void {
    this.selectedDevice.set(null);
    this.showDeleteModal.set(false);
    this.isProcessing.set(false);
  }

  confirmDeleteDevice(): void {
    const dev = this.selectedDevice();
    if (!dev) return;

    this.isProcessing.set(true);

    // 1. Si tenía un sensor asignado, desvincularlo para que quede libre
    const linkedSensor = this.getSensorForDevice(dev.id);
    if (linkedSensor) {
      this.sensorsStore.unlinkSensor(linkedSensor.id).subscribe();
    }

    // 2. Eliminar dispositivo
    this.store.deleteDevice(dev.id).subscribe({
      next: () => {
        this.closeDeleteModal();
      },
      error: (err) => {
        console.error('Error eliminando dispositivo:', err);
        this.isProcessing.set(false);
      },
    });
  }

  onSearch(term: string): void {
    this.store.setSearchTerm(term);
  }

  selectCategory(category: string): void {
    this.store.selectCategory(category);
  }

  onSortChange(sort: string): void {
    this.store.setSort(sort);
  }

  goToSettings(): void {
    this.router.navigate(['/configuracion']);
  }

  goToRecommendations(): void {
    this.router.navigate(['/recomendaciones']);
  }

  editDevice(id: number): void {
    this.router.navigate(['/dispositivos', id]);
  }

  getStatusClass(status: string): string {
    switch (status) {
      case 'En línea':
        return 'status-online';
      case 'Apagado':
        return 'status-offline';
      case 'En espera':
        return 'status-standby';
      default:
        return '';
    }
  }

  formatPower(powerKw: number): string {
    if (powerKw === 0) return '0.00 kW';
    if (powerKw < 0.05) return `${powerKw.toFixed(3)} kW`;
    return `${powerKw.toFixed(2)} kW`;
  }
}
