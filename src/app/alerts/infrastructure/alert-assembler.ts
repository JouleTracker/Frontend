import { AlertResource } from './alert-response';
import { Alert, AlertSeverity, AlertStatus } from '../domain/model/alert.entity';

export class AlertAssembler {
  toEntity(resource: AlertResource): Alert {
    const isRead = resource.read === true || resource.status === 'Leída';
    const resolvedStatus: AlertStatus = isRead ? 'Leída' : 'Activa';
    const rawSeverity = String(resource.severity ?? '').toLowerCase();
    let severity: AlertSeverity = isRead ? 'info' : 'warning';
    if (rawSeverity === 'critical') {
      severity = 'critical';
    } else if (rawSeverity === 'error') {
      severity = 'error';
    } else if (rawSeverity === 'info') {
      severity = 'info';
    } else if (rawSeverity === 'warning') {
      severity = 'warning';
    }

    return new Alert({
      id: resource.id,
      userId: resource.userId,
      sensorId: resource.sensorId,
      category: resource.category,
      deviceId: resource.deviceId,
      deviceName: resource.deviceName ?? resource.device,
      location: resource.location,
      thresholdPowerKw: resource.thresholdPowerKw,
      currentPowerKw: resource.currentPowerKw ?? resource.powerKw,
      maintenanceDueDate: resource.maintenanceDueDate,
      timestamp: resource.timestamp,
      title: resource.title,
      description: resource.description || resource.message || 'No detailed description available.',
      message: resource.message,
      timeAgo: resource.timeAgo || this.formatTimeAgo(resource.timestamp),
      severity,
      actionUrl: resource.actionUrl || '/dispositivos',
      read: isRead,
      status: resolvedStatus
    });
  }

  toEntities(resources: AlertResource[]): Alert[] {
    return (resources ?? []).map(r => this.toEntity(r));
  }

  private formatTimeAgo(timestamp?: string): string {
    if (!timestamp) return 'Just now';
    const date = new Date(timestamp);
    if (isNaN(date.getTime())) return 'Just now';

    const diffMs = Date.now() - date.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMin / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMin < 60) return `${Math.max(1, diffMin)} min ago`;
    if (diffHours < 24) return `${diffHours} h ago`;
    return `${diffDays} d ago`;
  }
}