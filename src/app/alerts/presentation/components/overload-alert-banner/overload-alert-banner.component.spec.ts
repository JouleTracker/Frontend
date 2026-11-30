import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { OverloadAlertBannerComponent } from './overload-alert-banner.component';
import { AlertsStore } from '../../../application/alerts.store';
import { Alert } from '../../../domain/model/alert.entity';

describe('OverloadAlertBannerComponent', () => {
  const sampleCritical = new Alert({
    id: 99,
    title: 'Sobrecarga eléctrica',
    message: 'Sensor #2 superó el límite de 2.50 kW',
    severity: 'CRITICAL',
    read: false,
    currentPowerKw: 3.1
  });

  let markedIds: number[] = [];

  const mockAlertsStore = {
    criticalOverloadAlerts: signal([sampleCritical]),
    primaryOverloadAlert: signal(sampleCritical),
    updatingId: signal<number | null>(null),
    markAsRead: (id: number) => {
      markedIds.push(id);
    }
  };

  beforeEach(async () => {
    markedIds = [];
    await TestBed.configureTestingModule({
      imports: [OverloadAlertBannerComponent],
      providers: [
        provideRouter([]),
        provideTranslateService(),
        { provide: AlertsStore, useValue: mockAlertsStore }
      ]
    }).compileComponents();
  });

  it('should render the prominent overload banner and open modal automatically for critical alerts', () => {
    const fixture = TestBed.createComponent(OverloadAlertBannerComponent);
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.overload-banner')).toBeTruthy();
    expect(compiled.querySelector('.critical-pill')?.textContent).toContain('ALERTS.OVERLOAD_PILL');
    expect(compiled.querySelector('.overload-modal-card')).toBeTruthy();
  });

  it('should call markAsRead when acknowledging the alert', () => {
    const fixture = TestBed.createComponent(OverloadAlertBannerComponent);
    fixture.detectChanges();

    fixture.componentInstance.acknowledgeAlert(sampleCritical);
    expect(markedIds).toEqual([99]);
    expect(fixture.componentInstance.modalOpen()).toBe(false);
  });
});