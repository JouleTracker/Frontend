import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { provideCharts, withDefaultRegisterables } from 'ng2-charts';
import { AreasComparisonChartComponent } from './areas-comparison-chart.component';
import { Area } from '../../../domain/model/area.entity';
import { AreaMetrics } from '../../../application/areas.store';

describe('AreasComparisonChartComponent', () => {
  let component: AreasComparisonChartComponent;
  let fixture: ComponentFixture<AreasComparisonChartComponent>;

  const mockItems: AreaMetrics[] = [
    {
      area: new Area({ id: 1, name: 'Salón Principal', floor: 'Piso 1', icon: 'storefront' }),
      deviceCount: 3,
      onlineDeviceCount: 3,
      currentPowerKw: 1.8,
      todayKwh: 14.5,
      todayCostSoles: 10.15,
      hasDevices: true
    },
    {
      area: new Area({ id: 2, name: 'Cocina Industrial', floor: 'Piso 1', icon: 'restaurant' }),
      deviceCount: 4,
      onlineDeviceCount: 3,
      currentPowerKw: 2.6,
      todayKwh: 21.0,
      todayCostSoles: 14.7,
      hasDevices: true
    }
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AreasComparisonChartComponent],
      providers: [
        provideTranslateService(),
        provideCharts(withDefaultRegisterables())
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(AreasComparisonChartComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('items', mockItems);
    fixture.detectChanges();
  });

  it('auto-selects top two areas for head-to-head comparison and builds grouped bar datasets', () => {
    expect(component.viewMode).toBe('headToHead');
    expect(component.areaA?.area.name).toBe('Cocina Industrial');
    expect(component.areaB?.area.name).toBe('Salón Principal');
    expect(component.barChartData.datasets.length).toBe(2);
    expect(component.barChartData.datasets[0].data).toEqual([21.0, 14.7, 3]);
    expect(component.barChartData.datasets[1].data).toEqual([14.5, 10.15, 3]);
  });

  it('computes accurate delta insight and supports swapping Area A and Area B', () => {
    expect(component.comparisonInsight?.leaderName).toBe('Cocina Industrial');
    expect(component.comparisonInsight?.diffKwh).toBe(6.5);

    component.swapAreas();
    expect(component.areaA?.area.name).toBe('Salón Principal');
    expect(component.areaB?.area.name).toBe('Cocina Industrial');
  });

  it('switches to All Areas mode showing kWh and Cost across all areas', () => {
    component.setViewMode('all');
    expect(component.barChartData.labels).toEqual(['Salón Principal', 'Cocina Industrial']);
    expect(component.barChartData.datasets.length).toBe(2);
  });
});
