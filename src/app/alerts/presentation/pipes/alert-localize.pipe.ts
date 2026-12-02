import { ChangeDetectorRef, DestroyRef, Pipe, PipeTransform, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { Alert } from '../../domain/model/alert.entity';
import {
  AlertLang,
  formatAlertTimestamp,
  localizeAlertField,
  localizeAlertMessage,
  localizeAlertTitle,
  localizeRelativeTime,
  resolveAlertLang
} from '../../domain/model/alert-localizer.util';

export type AlertTextPart =
  | 'title'
  | 'message'
  | 'description'
  | 'location'
  | 'device'
  | 'category'
  | 'severity'
  | 'status'
  | 'timeAgo';

/**
 * Reactive bilingual pipe that translates alert titles, descriptions, status badges,
 * and metadata fields cleanly into Spanish (ES) or English (EN) on language switch.
 */
@Pipe({
  name: 'alertText',
  standalone: true,
  pure: false
})
export class AlertTextPipe implements PipeTransform {
  private readonly translate = inject(TranslateService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    const sub = this.translate.onLangChange.subscribe(() => {
      this.cdr.markForCheck();
    });
    this.destroyRef.onDestroy(() => sub.unsubscribe());
  }

  transform(value: Alert | string | null | undefined, part: AlertTextPart = 'title'): string {
    const lang: AlertLang = resolveAlertLang(this.translate.getCurrentLang());

    if (!value) return '';

    if (typeof value === 'string') {
      switch (part) {
        case 'title':
          return localizeAlertTitle(value, lang);
        case 'message':
        case 'description':
          return localizeAlertMessage(value, lang);
        case 'timeAgo':
          return localizeRelativeTime(value, lang);
        case 'location':
        case 'device':
        case 'category':
        case 'severity':
        case 'status':
          return localizeAlertField(part, value, lang);
        default:
          return value;
      }
    }

    switch (part) {
      case 'title':
        return localizeAlertTitle(value.title, lang, value);
      case 'message':
        return localizeAlertMessage(value.dynamicMessage, lang, value);
      case 'description':
        return localizeAlertMessage(value.description || value.dynamicMessage, lang, value);
      case 'timeAgo':
        return localizeRelativeTime(value.timeAgo, lang, value.timestamp);
      case 'location':
        return localizeAlertField('location', value.location, lang);
      case 'device':
        return localizeAlertField('device', value.deviceName, lang);
      case 'category':
        return localizeAlertField('category', value.category, lang);
      case 'severity':
        return localizeAlertField('severity', value.severity, lang);
      case 'status':
        return localizeAlertField('status', value.status, lang);
      default:
        return '';
    }
  }
}

/**
 * Reactive bilingual pipe that formats alert detection timestamps cleanly
 * using Angular DatePipe (e.g. "01/12/2026, 21:10" in ES, "Dec 1, 2026, 21:10" in EN)
 * instead of raw ISO strings.
 */
@Pipe({
  name: 'alertDate',
  standalone: true,
  pure: false
})
export class AlertDatePipe implements PipeTransform {
  private readonly translate = inject(TranslateService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    const sub = this.translate.onLangChange.subscribe(() => {
      this.cdr.markForCheck();
    });
    this.destroyRef.onDestroy(() => sub.unsubscribe());
  }

  transform(value: string | null | undefined, fallback?: string): string {
    const lang: AlertLang = resolveAlertLang(this.translate.getCurrentLang());
    const primary = value ? formatAlertTimestamp(value, lang) : '';
    if (primary) return primary;
    return fallback ? localizeRelativeTime(fallback, lang) : '';
  }
}
