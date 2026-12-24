import {
  AfterViewInit,
  Component,
  ElementRef,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  ViewChild,
  input,
} from '@angular/core';
import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  LinearScale,
  Tooltip,
} from 'chart.js';
import { ScoreBreakdown } from '../../models/debugsim.models';

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip);

@Component({
  selector: 'app-ds-score-breakdown-chart',
  template: `
    <div class="ds-chart-wrap">
      <canvas #chartCanvas aria-label="Score breakdown bar chart"></canvas>
    </div>
  `,
  styles: `
    .ds-chart-wrap {
      position: relative;
      height: 250px;
      width: 100%;
    }
  `,
})
export class ScoreBreakdownChartComponent implements AfterViewInit, OnChanges, OnDestroy {
  readonly score = input.required<ScoreBreakdown>();

  @ViewChild('chartCanvas') private canvasRef?: ElementRef<HTMLCanvasElement>;
  private chart?: Chart;

  ngAfterViewInit(): void {
    this.renderChart();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['score'] && this.chart) {
      this.chart.data.datasets[0].data = this.extractData();
      this.chart.update();
    }
  }

  ngOnDestroy(): void {
    this.chart?.destroy();
  }

  private renderChart(): void {
    const canvas = this.canvasRef?.nativeElement;
    if (!canvas) return;
    this.chart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: [
          'Root Cause',
          'Hypothesis',
          'Evidence',
          'Edge Cases',
          'Resolution',
          'Methodology',
          'Summary',
        ],
        datasets: [
          {
            label: 'Marks Earned',
            data: this.extractData(),
            backgroundColor: '#b0cb1f',
            borderColor: '#0d549b',
            borderWidth: 2,
            borderRadius: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          tooltip: { enabled: true },
        },
        scales: {
          y: {
            beginAtZero: true,
            suggestedMax: 25,
          },
        },
      },
    });
  }

  private extractData(): number[] {
    const s = this.score();
    return [
      s.rootCauseScore,
      s.hypothesisScore,
      s.evidenceScore,
      s.edgeCaseScore,
      s.resolutionScore,
      s.methodologyScore,
      s.summaryScore,
    ];
  }
}
