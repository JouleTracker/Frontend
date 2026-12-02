import {
  AfterViewInit,
  Component,
  DestroyRef,
  Input,
  OnChanges,
  SimpleChanges,
  ViewChild,
  inject
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { BaseChartDirective } from 'ng2-charts';
import { ChartConfiguration, ChartData, ChartType } from 'chart.js';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { AreaMetrics } from '../../../application/areas.store';

export type AreaCompareMode = 'headToHead' | 'all';

@Component({
  selector: 'app-areas-comparison-chart',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, BaseChartDirective, TranslatePipe],
  templateUrl: './areas-comparison-chart.component.html',
  styleUrls: ['./areas-comparison-chart.component.css']
})
export class AreasComparisonChartComponent implements OnChanges, AfterViewInit {
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() items: AreaMetrics[] = [];

  @ViewChild(BaseChartDirective) chartDirective?: BaseChartDirective;

  public viewMode: AreaCompareMode = 'headToHead';
  public selectedAreaAId: number | null = null;
  public selectedAreaBId: number | null = null;

  public barChartType: ChartType = 'bar';
  public barChartOptions: ChartConfiguration['options'] = this.buildChartOptions(10, 'headToHead');
  public barChartData: ChartData<'bar'> = {
    labels: [],
    datasets: []
  };

  constructor() {
    const sub = this.translate.onLangChange.subscribe(() => {
      this.rebuildChart();
    });
    this.destroyRef.onDestroy(() => sub.unsubscribe());
  }

  get canCompareTwo(): boolean {
    return (this.items?.length ?? 0) >= 2;
  }

  get areaA(): AreaMetrics | null {
    if (!this.items?.length) return null;
    return this.items.find((i) => i.area.id === this.selectedAreaAId) ?? this.items[0] ?? null;
  }

  get areaB(): AreaMetrics | null {
    if ((this.items?.length ?? 0) < 2) return null;
    const found = this.items.find((i) => i.area.id === this.selectedAreaBId);
    if (found && found.area.id !== this.areaA?.area.id) return found;
    return this.items.find((i) => i.area.id !== this.areaA?.area.id) ?? this.items[1] ?? null;
  }

  get comparisonInsight(): {
    leaderName: string;
    otherName: string;
    diffKwh: number;
    diffCost: number;
    diffPct: number | null;
    isEqual: boolean;
  } | null {
    const a = this.areaA;
    const b = this.areaB;
    if (!a || !b) return null;

    if (Math.abs(a.todayKwh - b.todayKwh) < 0.01) {
      return {
        leaderName: a.area.name,
        otherName: b.area.name,
        diffKwh: 0,
        diffCost: 0,
        diffPct: 0,
        isEqual: true
      };
    }

    const leader = a.todayKwh >= b.todayKwh ? a : b;
    const other = leader === a ? b : a;
    const diffKwh = Number((leader.todayKwh - other.todayKwh).toFixed(2));
    const diffCost = Number((leader.todayCostSoles - other.todayCostSoles).toFixed(2));
    const diffPct =
      other.todayKwh > 0
        ? Number((((leader.todayKwh - other.todayKwh) / other.todayKwh) * 100).toFixed(1))
        : null;

    return {
      leaderName: leader.area.name,
      otherName: other.area.name,
      diffKwh,
      diffCost,
      diffPct,
      isEqual: false
    };
  }

  ngAfterViewInit(): void {
    this.rebuildChart();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['items']) {
      this.syncSelectedAreas();
      if (!this.canCompareTwo) {
        this.viewMode = 'all';
      }
      this.rebuildChart();
    }
  }

  setViewMode(mode: AreaCompareMode): void {
    if (mode === 'headToHead' && !this.canCompareTwo) return;
    this.viewMode = mode;
    this.rebuildChart();
  }

  onSelectAreaA(areaId: number | string): void {
    const id = Number(areaId);
    if (Number.isNaN(id)) return;
    if (id === this.selectedAreaBId && this.selectedAreaAId !== null) {
      this.selectedAreaBId = this.selectedAreaAId;
    }
    this.selectedAreaAId = id;
    this.rebuildChart();
  }

  onSelectAreaB(areaId: number | string): void {
    const id = Number(areaId);
    if (Number.isNaN(id)) return;
    if (id === this.selectedAreaAId && this.selectedAreaBId !== null) {
      this.selectedAreaAId = this.selectedAreaBId;
    }
    this.selectedAreaBId = id;
    this.rebuildChart();
  }

  swapAreas(): void {
    const prevA = this.selectedAreaAId;
    this.selectedAreaAId = this.selectedAreaBId;
    this.selectedAreaBId = prevA;
    this.rebuildChart();
  }

  quickPickChip(areaId: number): void {
    if (this.viewMode !== 'headToHead') {
      this.viewMode = 'headToHead';
    }
    if (areaId === this.selectedAreaAId || areaId === this.selectedAreaBId) {
      return;
    }
    this.selectedAreaBId = areaId;
    this.rebuildChart();
  }

  private syncSelectedAreas(): void {
    const list = this.items ?? [];
    if (list.length === 0) {
      this.selectedAreaAId = null;
      this.selectedAreaBId = null;
      return;
    }

    const sortedByUsage = [...list].sort((a, b) => b.todayKwh - a.todayKwh || a.area.id - b.area.id);
    const validIds = new Set(list.map((i) => i.area.id));

    if (this.selectedAreaAId === null || !validIds.has(this.selectedAreaAId)) {
      this.selectedAreaAId = sortedByUsage[0].area.id;
    }

    if (list.length >= 2) {
      if (
        this.selectedAreaBId === null ||
        !validIds.has(this.selectedAreaBId) ||
        this.selectedAreaBId === this.selectedAreaAId
      ) {
        const second = sortedByUsage.find((i) => i.area.id !== this.selectedAreaAId) ?? list[1];
        this.selectedAreaBId = second.area.id;
      }
    } else {
      this.selectedAreaBId = null;
    }
  }

  private translateFallback(key: string, fallback: string): string {
    const val = this.translate.instant(key);
    return val && val !== key ? val : fallback;
  }

  private rebuildChart(): void {
    const list = this.items ?? [];
    if (list.length === 0) {
      this.barChartData = { labels: [], datasets: [] };
      this.chartDirective?.update();
      return;
    }

    const kwhLabel = this.translateFallback('AREAS.METRIC_KWH', 'Consumo (kWh)');
    const costLabel = this.translateFallback('AREAS.METRIC_COST', 'Costo (S/)');
    const devicesLabel = this.translateFallback('AREAS.METRIC_DEVICES', 'Dispositivos activos');

    if (this.viewMode === 'headToHead' && this.areaA && this.areaB) {
      const a = this.areaA;
      const b = this.areaB;
      const aData = [a.todayKwh, a.todayCostSoles, a.onlineDeviceCount || a.deviceCount];
      const bData = [b.todayKwh, b.todayCostSoles, b.onlineDeviceCount || b.deviceCount];
      const maxVal = Math.max(...aData, ...bData, 1);

      this.barChartOptions = this.buildChartOptions(maxVal, 'headToHead');
      this.barChartData = {
        labels: [kwhLabel, costLabel, devicesLabel],
        datasets: [
          {
            label: a.area.name,
            data: aData,
            backgroundColor: '#10b981',
            hoverBackgroundColor: '#059669',
            borderRadius: 8,
            borderSkipped: false,
            barPercentage: 0.72,
            categoryPercentage: 0.68
          },
          {
            label: b.area.name,
            data: bData,
            backgroundColor: '#3b82f6',
            hoverBackgroundColor: '#2563eb',
            borderRadius: 8,
            borderSkipped: false,
            barPercentage: 0.72,
            categoryPercentage: 0.68
          }
        ]
      };
      this.chartDirective?.update();
      return;
    }

    const labels = list.map((i) => i.area.name);
    const kwhData = list.map((i) => i.todayKwh);
    const costData = list.map((i) => i.todayCostSoles);
    const maxVal = Math.max(...kwhData, ...costData, 1);

    this.barChartOptions = this.buildChartOptions(maxVal, 'all');
    this.barChartData = {
      labels,
      datasets: [
        {
          label: kwhLabel,
          data: kwhData,
          backgroundColor: '#10b981',
          hoverBackgroundColor: '#059669',
          borderRadius: 6,
          borderSkipped: false,
          barPercentage: 0.74
        },
        {
          label: costLabel,
          data: costData,
          backgroundColor: '#3b82f6',
          hoverBackgroundColor: '#2563eb',
          borderRadius: 6,
          borderSkipped: false,
          barPercentage: 0.74
        }
      ]
    };
    this.chartDirective?.update();
  }

  private buildChartOptions(maxValue: number, mode: AreaCompareMode): ChartConfiguration['options'] {
    const suggestedMax = Math.max(2, Math.ceil(maxValue * 1.25));
    const devicesUnit = this.translateFallback('AREAS.UNIT_DEVICES', 'equipos');

    return {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: true,
          position: 'top',
          align: 'end',
          labels: {
            usePointStyle: true,
            pointStyle: 'circle',
            boxWidth: 8,
            boxHeight: 8,
            padding: 16,
            color: '#334155',
            font: { size: 12, weight: 600 }
          }
        },
        tooltip: {
          backgroundColor: '#0f172a',
          padding: 10,
          cornerRadius: 8,
          callbacks: {
            label: (context) => {
              const val = Number(context.parsed.y ?? 0);
              const series = context.dataset.label ?? '';
              if (mode === 'headToHead') {
                if (context.dataIndex === 0) return ` ${series}: ${val.toFixed(2)} kWh`;
                if (context.dataIndex === 1) return ` ${series}: S/ ${val.toFixed(2)}`;
                return ` ${series}: ${Math.round(val)} ${devicesUnit}`;
              }
              return context.datasetIndex === 0
                ? ` ${series}: ${val.toFixed(2)} kWh`
                : ` ${series}: S/ ${val.toFixed(2)}`;
            }
          }
        }
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: {
            color: '#334155',
            font: { size: 12, weight: 600 }
          }
        },
        y: {
          beginAtZero: true,
          suggestedMax,
          grid: { color: '#f1f5f9' },
          ticks: {
            color: '#64748b',
            font: { size: 11 },
            maxTicksLimit: 6
          }
        }
      }
    };
  }
}
