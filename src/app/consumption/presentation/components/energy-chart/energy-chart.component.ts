import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BaseChartDirective } from 'ng2-charts';
import { ChartConfiguration, ChartData, ChartType } from 'chart.js';
import { TranslatePipe } from '@ngx-translate/core';
import { EnergyReading } from '../../../domain/model/energy-reading.entity';
import { ELECTRICITY_TARIFF_PER_KWH } from '../../../../shared/domain/model/energy-calculation.constants';

@Component({
  selector: 'app-energy-chart',
  standalone: true,
  imports: [CommonModule, BaseChartDirective, TranslatePipe],
  templateUrl: './energy-chart.component.html',
  styleUrl: './energy-chart.component.css'
})
export class EnergyChartComponent implements OnChanges {
  @Input() reading: EnergyReading | null = null;
  @Input() selectedPeriod: 'dia' | 'semana' | 'mes' | 'ano' = 'semana';
  @Output() periodChange = new EventEmitter<'dia' | 'semana' | 'mes' | 'ano'>();

  @ViewChild(BaseChartDirective) chartDirective?: BaseChartDirective;

  public barChartType: ChartType = 'bar';

  public barChartOptions: ChartConfiguration['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#1e293b',
        titleFont: { size: 12, weight: 'bold' },
        bodyFont: { size: 12 },
        padding: 10,
        cornerRadius: 8,
        callbacks: {
          label: (context) => {
            const kwh = Number(context.parsed.y ?? 0);
            const cost = kwh * ELECTRICITY_TARIFF_PER_KWH;
            return ` ${kwh.toFixed(2)} kWh · S/ ${cost.toFixed(2)}`;
          }
        }
      }
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: {
          color: '#64748b',
          font: { size: 11, weight: 'normal' },
          autoSkip: true,
          maxTicksLimit: 12,
          maxRotation: 0
        }
      },
      y: {
        beginAtZero: true,
        grid: {
          color: '#f1f5f9'
        },
        ticks: {
          color: '#64748b',
          font: { size: 11 },
          callback: (value) => `${value} kWh`
        }
      }
    }
  };

  public barChartData: ChartData<'bar'> = {
    labels: [],
    datasets: [
      {
        data: [],
        backgroundColor: [],
        borderRadius: 8,
        borderSkipped: false,
        barPercentage: 0.55,
        maxBarThickness: 44
      }
    ]
  };

  get hasData(): boolean {
    return Boolean(this.reading && this.reading.values && this.reading.values.length > 0);
  }

  get granularityKey(): string {
    switch (this.selectedPeriod) {
      case 'dia':
        return 'CONSUMPTION.GRANULARITY_DAY';
      case 'mes':
        return 'CONSUMPTION.GRANULARITY_MONTH';
      case 'ano':
        return 'CONSUMPTION.GRANULARITY_YEAR';
      case 'semana':
      default:
        return 'CONSUMPTION.GRANULARITY_WEEK';
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['reading']) {
      this.updateChartData();
    }
  }

  selectPeriod(period: 'dia' | 'semana' | 'mes' | 'ano'): void {
    this.selectedPeriod = period;
    this.periodChange.emit(period);
  }

  private updateChartData(): void {
    if (!this.hasData || !this.reading) {
      this.barChartData = {
        labels: [],
        datasets: [
          {
            data: [],
            backgroundColor: [],
            borderRadius: 8,
            borderSkipped: false,
            barPercentage: 0.55,
            maxBarThickness: 44
          }
        ]
      };
      this.chartDirective?.update();
      return;
    }

    const maxVal = Math.max(...this.reading.values, 0);
    const colors = this.reading.values.map(val =>
      val > 0 && val === maxVal ? '#1d4ed8' : '#60a5fa'
    );

    this.barChartData = {
      labels: this.reading.labels,
      datasets: [
        {
          data: this.reading.values,
          backgroundColor: colors,
          hoverBackgroundColor: '#1e40af',
          borderRadius: 8,
          borderSkipped: false,
          barPercentage: 0.55,
          maxBarThickness: 44
        }
      ]
    };

    this.chartDirective?.update();
  }
}
