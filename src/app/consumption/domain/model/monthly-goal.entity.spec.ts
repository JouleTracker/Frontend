import { MonthlyGoal } from './monthly-goal.entity';

describe('MonthlyGoal Entity', () => {
  it('should compute normal and warning status levels properly', () => {
    const normalGoal = new MonthlyGoal({
      id: 1,
      userId: 1,
      targetKwh: 200,
      year: 2026,
      month: 11,
      currentKwh: 100,
      progressPercentage: 50,
      remainingKwh: 100,
      exceeded: false
    });

    expect(normalGoal.statusLevel).toBe('normal');
    expect(normalGoal.clampedProgress).toBe(50);
    expect(normalGoal.formattedPeriod).toBe('Noviembre 2026');
  });

  it('should clamp progress bar to 100% and report exceeded status when over target', () => {
    const exceededGoal = new MonthlyGoal({
      id: 2,
      userId: 1,
      targetKwh: 150,
      year: 2026,
      month: 11,
      currentKwh: 185,
      progressPercentage: 123.3,
      remainingKwh: 0,
      exceeded: true
    });

    expect(exceededGoal.statusLevel).toBe('exceeded');
    expect(exceededGoal.clampedProgress).toBe(100);
    expect(exceededGoal.exceededByKwh).toBe(35);
  });
});