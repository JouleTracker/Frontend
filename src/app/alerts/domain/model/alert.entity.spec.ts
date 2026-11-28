import { Alert } from './alert.entity';

describe('Alert Entity', () => {
  it('should normalize CRITICAL severity and mark active unread alerts as critical', () => {
    const alert = new Alert({
      id: 10,
      userId: 1,
      sensorId: 3,
      severity: 'CRITICAL',
      title: 'High consumption alert',
      message: 'Consumption exceeded configured limit.',
      read: false
    });

    expect(alert.severity).toBe('critical');
    expect(alert.status).toBe('Activa');
    expect(alert.isCritical).toBe(true);
    expect(alert.dynamicMessage).toBe('Consumption exceeded configured limit.');
  });

  it('should mark alert as not critical once read', () => {
    const alert = new Alert({
      id: 11,
      severity: 'CRITICAL',
      read: true
    });

    expect(alert.status).toBe('Leída');
    expect(alert.isCritical).toBe(false);
  });
});