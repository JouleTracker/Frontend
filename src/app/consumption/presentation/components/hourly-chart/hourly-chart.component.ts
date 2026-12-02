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
import { BaseChartDirective } from 'ng2-charts';
import { ChartConfiguration, ChartData, ChartType } from 'chart.js';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { EnergyReading } from '../../../domain/model/energy-reading.entity';

@Component({
  selector: 'app-hourly-chart',
  standalone: true,
  imports: [CommonModule, BaseChartDirective, TranslatePipe],
  templateUrl: './hourly-chart.component.html',
  styleUrl: './hourly-chart.component.css'
})
export class HourlyChartComponent implements OnChanges, AfterViewInit {
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() title: string = '';
  @Input() showRealtimeHeader: boolean = false;
  @Input() realtimeKw: number = 1.24;
  @Input() reading: EnergyReading | null = null;

  @ViewChild(BaseChartDirective) chartDirective?: BaseChartDirective;

  public lineChartType: ChartType = 'line';
  public hasChartData = false;
  public peakLabel: string | null = null;
  public peakValue: number | null = null;

  public lineChartOptions: ChartConfiguration['options'] = this.buildOptions(4);

  public lineChartData: ChartData<'line'> = {
    labels: [],
    datasets: [
      {
        data: [],
        fill: true,
        borderColor: '#16a34a',
        backgroundColor: 'rgba(34, 197, 94, 0.22)',
        borderWidth: 2.5,
        pointRadius: 3.5,
        pointHoverRadius: 6,
        pointBackgroundColor: '#16a34a',
        pointBorderColor: '#ffffff',
        pointBorderWidth: 1.5
      }
    ]
  };

  constructor() {
    const sub = this.translate.onLangChange.subscribe(() => {
      this.refreshChart();
    });
    this.destroyRef.onDestroy(() => sub.unsubscribe());
  }

  get unitLabel(): string {
    return this.showRealtimeHeader ? 'kW' : 'kWh';
  }

  ngAfterViewInit(): void {
    this.chartDirective?.update();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['reading'] || changes['showRealtimeHeader']) {
      this.refreshChart();
    }
  }

  private refreshChart(): void {
    const labels = this.reading?.labels ?? [];
    const values = (this.reading?.values ?? []).map(v => Number(v) || 0);
    this.hasChartData = labels.length > 0 && values.some(v => v > 0);

    if (this.hasChartData) {
      let maxIdx = 0;
      for (let i = 1; i < values.length; i++) {
        if (values[i] > values[maxIdx]) {
          maxIdx = i;
        }
      }
      this.peakLabel = labels[maxIdx] ?? null;
      this.peakValue = Number(values[maxIdx].toFixed(2));
    } else {
      this.peakLabel = null;
      this.peakValue = null;
    }

    const maxVal = values.length > 0 ? Math.max(...values) : 0;
    const suggestedMax = maxVal > 0 ? Math.max(1, Math.ceil(maxVal * 1.25 * 2) / 2) : 4;

    this.lineChartOptions = this.buildOptions(suggestedMax);
    this.lineChartData = {
      labels: this.hasChartData ? labels : [],
      datasets: [
        {
          data: this.hasChartData ? values : [],
          fill: true,
          borderColor: '#16a34a',
          backgroundColor: 'rgba(34, 197, 94, 0.22)',
          borderWidth: 2.5,
          pointRadius: 3.5,
          pointHoverRadius: 6,
          pointBackgroundColor: '#16a34a',
          pointBorderColor: '#ffffff',
          pointBorderWidth: 1.5
        }
      ]
    };

    this.chartDirective?.update();
  }

  private buildOptions(suggestedMax: number): ChartConfiguration['options'] {
    const unit = this.unitLabel;
    return {
      responsive: true,
      maintainAspectRatio: false,
      interaction: {
        mode: 'index',
        intersect: false
      },
      elements: {
        line: { tension: 0.38 }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#1e293b',
          padding: 9,
          cornerRadius: 8,
          callbacks: {
            label: (context) => ` ${Number(context.parsed.y ?? 0).toFixed(2)} ${unit}`
          }
        }
      },
      scales: {
        x: {
          grid: {
            color: '#f1f5f9'
          },
          ticks: {
            color: '#64748b',
            font: { size: 10 },
            maxRotation: 0,
            autoSkip: true
          }
        },
        y: {
          beginAtZero: true,
          suggestedMax,
          grid: {
            color: '#f1f5f9'
          },
          ticks: {
            color: '#64748b',
            font: { size: 10 },
            maxTicksLimit: 5,
            callback: (val) => `${val} ${unit}`
          }
        }
      }
    };
  }
}
