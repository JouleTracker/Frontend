import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { MonthlyGoalWidgetComponent } from './monthly-goal-widget.component';
import { ConsumptionStore } from '../../../application/consumption.store';
import { MonthlyGoal } from '../../../domain/model/monthly-goal.entity';

describe('MonthlyGoalWidgetComponent', () => {
  const sampleGoal = new MonthlyGoal({
    id: 1,
    userId: 1,
    targetKwh: 300,
    year: 2026,
    month: 11,
    currentKwh: 150,
    progressPercentage: 50,
    remainingKwh: 150,
    exceeded: false
  });

  const mockConsumptionStore = {
    monthlyGoal: signal<MonthlyGoal | null>(sampleGoal),
    monthlyGoalLoading: signal(false),
    monthlyGoalSaving: signal(false),
    monthlyGoalError: signal<string | null>(null),
    saveMonthlyGoal: (_target: number, _year?: number, _month?: number, cb?: () => void) => cb?.(),
    deleteMonthlyGoal: (cb?: () => void) => cb?.()
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MonthlyGoalWidgetComponent],
      providers: [provideTranslateService(), { provide: ConsumptionStore, useValue: mockConsumptionStore }]
    }).compileComponents();
  });

  it('should render progress bar and remaining kWh when monthly goal exists', () => {
    const fixture = TestBed.createComponent(MonthlyGoalWidgetComponent);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.goal-title')?.textContent).toContain('CONSUMPTION.GOAL_TITLE');
    expect(compiled.querySelector('.progress-fill')).toBeTruthy();
    expect(compiled.textContent).toContain('150.0 kWh');
  });

  it('should open and close edit modal', () => {
    const fixture = TestBed.createComponent(MonthlyGoalWidgetComponent);
    fixture.detectChanges();

    fixture.componentInstance.openModal();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.goal-modal-card')).toBeTruthy();

    fixture.componentInstance.handleSaveGoal({ targetKwh: 350, year: 2026, month: 11 });
    expect(fixture.componentInstance.modalOpen()).toBe(false);
  });
});