import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { RouterModule } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { AlertsStore } from '../../../application/alerts.store';
import { AlertTextPipe } from '../../pipes/alert-localize.pipe';

@Component({
  selector: 'app-recent-alerts-widget',
  standalone: true,
  imports: [CommonModule, MatIconModule, RouterModule, TranslatePipe, AlertTextPipe],
  templateUrl: './recent-alerts-widget.component.html',
  styleUrl: './recent-alerts-widget.component.css'
})
export class RecentAlertsWidgetComponent {
  readonly store = inject(AlertsStore);
}
