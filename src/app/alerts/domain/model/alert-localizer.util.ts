import { DatePipe } from '@angular/common';
import { Alert } from './alert.entity';

export type AlertLang = 'es' | 'en';

const datePipe = new DatePipe('en-US');

export function resolveAlertLang(rawLang?: string | null): AlertLang {
  const normalized = (rawLang || '').trim().toLowerCase();
  if (normalized.startsWith('en')) return 'en';
  if (normalized.startsWith('es')) return 'es';
  if (typeof localStorage !== 'undefined') {
    const saved = (localStorage.getItem('joule_lang') || '').toLowerCase();
    if (saved.startsWith('es')) return 'es';
    if (saved.startsWith('en')) return 'en';
  }
  return 'es';
}

/**
 * Safely parses ISO timestamps (including microsecond precision like 2026-12-01T21:10:29.815155)
 * as well as dd/MM/yyyy dates.
 */
export function parseAlertDate(raw?: string | null): Date | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Must look like a date/timestamp rather than a relative phrase like "2 h ago"
  const isoPattern = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?(Z|[+-]\d{2}:?\d{2})?)?$/;
  const isoMatch = trimmed.match(isoPattern);
  if (isoMatch) {
    const [, y, m, d, hh, mm, ss, frac, tz] = isoMatch;
    if (tz) {
      // Truncate fractional seconds to 3 digits for full JS Date compatibility
      const ms = frac ? `.${frac.slice(0, 3).padEnd(3, '0')}` : '';
      const normalizedIso = `${y}-${m}-${d}T${hh ?? '00'}:${mm ?? '00'}:${ss ?? '00'}${ms}${tz}`;
      const parsed = new Date(normalizedIso);
      return Number.isNaN(parsed.getTime()) ? null : parsed;
    }
    const localDate = new Date(
      Number(y),
      Number(m) - 1,
      Number(d),
      Number(hh ?? 0),
      Number(mm ?? 0),
      Number(ss ?? 0),
      frac ? Number(frac.slice(0, 3).padEnd(3, '0')) : 0
    );
    return Number.isNaN(localDate.getTime()) ? null : localDate;
  }

  const peruvianMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:,?\s+(\d{2}):(\d{2}))?$/);
  if (peruvianMatch) {
    const [, d, m, y, hh, mm] = peruvianMatch;
    const parsed = new Date(Number(y), Number(m) - 1, Number(d), Number(hh ?? 0), Number(mm ?? 0));
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  return null;
}

/**
 * Formats an alert timestamp using Angular DatePipe.
 * ES: "01/12/2026, 21:10" | EN: "Dec 1, 2026, 21:10"
 */
export function formatAlertTimestamp(raw: string | undefined | null, lang: AlertLang): string {
  if (!raw) return lang === 'es' ? 'Ahora mismo' : 'Just now';

  const parsed = parseAlertDate(raw);
  if (parsed) {
    const pattern = lang === 'es' ? 'dd/MM/yyyy, HH:mm' : 'MMM d, y, HH:mm';
    return datePipe.transform(parsed, pattern) ?? raw;
  }

  return localizeRelativeTime(raw, lang);
}

/**
 * Translates relative time expressions bidirectionally (EN <-> ES).
 * If an ISO timestamp is passed, formats it cleanly with formatAlertTimestamp.
 */
export function localizeRelativeTime(
  raw: string | undefined | null,
  lang: AlertLang,
  fallbackTimestamp?: string
): string {
  const candidate = (raw || '').trim();
  if (!candidate) {
    return fallbackTimestamp ? formatAlertTimestamp(fallbackTimestamp, lang) : (lang === 'es' ? 'Ahora mismo' : 'Just now');
  }

  if (parseAlertDate(candidate)) {
    return formatAlertTimestamp(candidate, lang);
  }

  const lower = candidate.toLowerCase();

  if (lower === 'just now' || lower === 'now' || lower === 'ahora' || lower === 'ahora mismo') {
    return lang === 'es' ? 'Ahora mismo' : 'Just now';
  }
  if (lower === 'recent' || lower === 'reciente') {
    return lang === 'es' ? 'Reciente' : 'Recent';
  }
  if (lower === 'yesterday' || lower === 'ayer') {
    return lang === 'es' ? 'Ayer' : 'Yesterday';
  }

  // English -> ES/EN: "15 min ago", "2 h ago", "3 hours ago", "4 d ago", "2 days ago"
  const enMatch = candidate.match(/^(\d+)\s*(min|mins|minute|minutes|h|hr|hrs|hour|hours|d|day|days)\s+ago$/i);
  if (enMatch) {
    const amount = Number(enMatch[1]);
    const unit = enMatch[2].toLowerCase();
    if (unit.startsWith('min')) {
      return lang === 'es' ? `Hace ${amount} min` : `${amount} min ago`;
    }
    if (unit.startsWith('h')) {
      return lang === 'es'
        ? `Hace ${amount} ${amount === 1 ? 'hora' : 'horas'}`
        : `${amount} h ago`;
    }
    return lang === 'es'
      ? `Hace ${amount} ${amount === 1 ? 'día' : 'días'}`
      : `${amount} d ago`;
  }

  // Spanish -> ES/EN: "Hace 15 min", "Hace 2 horas", "Hace 1 hora", "Hace 3 días"
  const esMatch = candidate.match(/^hace\s+(\d+)\s*(min|mins|minuto|minutos|h|hora|horas|d|día|días|dia|dias)$/i);
  if (esMatch) {
    const amount = Number(esMatch[1]);
    const unit = esMatch[2].toLowerCase();
    if (unit.startsWith('min')) {
      return lang === 'es' ? `Hace ${amount} min` : `${amount} min ago`;
    }
    if (unit.startsWith('h')) {
      return lang === 'es'
        ? `Hace ${amount} ${amount === 1 ? 'hora' : 'horas'}`
        : `${amount} h ago`;
    }
    return lang === 'es'
      ? `Hace ${amount} ${amount === 1 ? 'día' : 'días'}`
      : `${amount} d ago`;
  }

  return candidate;
}

function localizeSeverityTagInline(rawTag: string, lang: AlertLang): string {
  const lower = rawTag.trim().toLowerCase();
  if (lower === 'critical' || lower === 'crítico' || lower === 'critico' || lower === 'crítica' || lower === 'critica') {
    return lang === 'es' ? 'crítico' : 'critical';
  }
  if (lower === 'warning' || lower === 'advertencia') {
    return lang === 'es' ? 'advertencia' : 'warning';
  }
  if (lower === 'high' || lower === 'alto' || lower === 'alta') {
    return lang === 'es' ? 'alto' : 'high';
  }
  if (lower === 'info' || lower === 'informativa') {
    return lang === 'es' ? 'informativa' : 'info';
  }
  return rawTag;
}

/**
 * Translates backend or dynamically generated alert titles cleanly into ES or EN.
 */
export function localizeAlertTitle(rawTitle: string | undefined | null, lang: AlertLang, alert?: Alert): string {
  const title = (rawTitle || '').trim();
  if (!title) {
    return lang === 'es' ? 'Alerta de consumo' : 'Consumption alert';
  }

  // Pattern: "Daily limit exceeded (critical): Sensor X" / "Límite diario superado (crítico): Sensor X"
  const dailyLimitWithSev = title.match(
    /^(?:daily limit exceeded|l[ií]mite diario superado)\s*\(([^)]+)\)\s*:\s*(.+)$/i
  );
  if (dailyLimitWithSev) {
    const sev = localizeSeverityTagInline(dailyLimitWithSev[1], lang);
    const target = dailyLimitWithSev[2].trim();
    return lang === 'es'
      ? `Límite diario superado (${sev}): ${target}`
      : `Daily limit exceeded (${sev}): ${target}`;
  }

  // Pattern: "Daily limit exceeded: Sensor X" / "Límite diario superado: Sensor X"
  const dailyLimitMatch = title.match(
    /^(?:daily limit exceeded|l[ií]mite diario superado)\s*:\s*(.+)$/i
  );
  if (dailyLimitMatch) {
    const target = dailyLimitMatch[1].trim();
    return lang === 'es'
      ? `Límite diario superado: ${target}`
      : `Daily limit exceeded: ${target}`;
  }

  // Pattern: "Power overload detected: X" / "Overload detected: X" / "Sobrecarga eléctrica detectada: X"
  const overloadNamed = title.match(
    /^(?:(?:electrical|power)\s+)?(?:overload(?:\s+detected)?|sobrecarga(?:\s+el[eé]ctrica)?(?:\s+detectada)?)\s*:\s*(.+)$/i
  );
  if (overloadNamed) {
    const target = overloadNamed[1].trim();
    return lang === 'es'
      ? `Sobrecarga eléctrica detectada: ${target}`
      : `Power overload detected: ${target}`;
  }

  // Pattern: "Monthly consumption threshold exceeded" / "Monthly limit exceeded"
  if (/^(?:monthly(?:\s+consumption)?\s+(?:threshold|limit)\s+exceeded|umbral mensual(?:\s+de consumo)?\s+superado|l[ií]mite mensual superado)$/i.test(title)) {
    return lang === 'es'
      ? 'Umbral mensual de consumo superado'
      : 'Monthly consumption threshold exceeded';
  }

  // Pattern: "Device disconnected: X" / "Dispositivo desconectado: X"
  const disconnectedNamed = title.match(
    /^(?:device\s+(?:disconnected|offline)|dispositivo\s+desconectado)\s*:\s*(.+)$/i
  );
  if (disconnectedNamed) {
    const target = disconnectedNamed[1].trim();
    return lang === 'es'
      ? `Dispositivo desconectado: ${target}`
      : `Device disconnected: ${target}`;
  }

  // Pattern: "Sensor offline: X" / "Sensor disconnected: X" / "Sensor desconectado: X"
  const sensorOfflineNamed = title.match(
    /^(?:sensor\s+(?:disconnected|offline|desconectado))\s*:\s*(.+)$/i
  );
  if (sensorOfflineNamed) {
    const target = sensorOfflineNamed[1].trim();
    return lang === 'es'
      ? `Sensor desconectado: ${target}`
      : `Sensor offline: ${target}`;
  }

  // Pattern: "Maintenance required/overdue: X" / "Mantenimiento requerido/vencido: X"
  const maintenanceNamed = title.match(
    /^(?:maintenance\s+(?:required|overdue|due)|mantenimiento\s+(?:requerido|vencido|pendiente))\s*:\s*(.+)$/i
  );
  if (maintenanceNamed) {
    const target = maintenanceNamed[1].trim();
    return lang === 'es'
      ? `Mantenimiento requerido: ${target}`
      : `Maintenance required: ${target}`;
  }

  // Exact known titles (bidirectional)
  const exactMap: Array<{ en: RegExp; es: RegExp; outEn: string; outEs: string }> = [
    {
      en: /^(?:electrical|power)\s+overload(?:\s+detected)?$/i,
      es: /^sobrecarga\s+el[eé]ctrica(?:\s+detectada)?$/i,
      outEn: 'Electrical overload',
      outEs: 'Sobrecarga eléctrica'
    },
    {
      en: /^(?:consumption\s+spike\s+detected|high\s+consumption\s+(?:alert|detected))$/i,
      es: /^(?:pico\s+de\s+consumo\s+detectado|alerta\s+de\s+consumo\s+alto)$/i,
      outEn: 'Consumption spike detected',
      outEs: 'Pico de consumo detectado'
    },
    {
      en: /^daily\s+consumption\s+exceeded$/i,
      es: /^consumo\s+diario\s+excedido$/i,
      outEn: 'Daily consumption exceeded',
      outEs: 'Consumo diario excedido'
    },
    {
      en: /^weekly\s+goal\s+reached$/i,
      es: /^meta\s+semanal\s+alcanzada$/i,
      outEn: 'Weekly goal reached',
      outEs: 'Meta semanal alcanzada'
    },
    {
      en: /^efficient\s+office\s+usage$/i,
      es: /^uso\s+eficiente\s+en\s+oficina$/i,
      outEn: 'Efficient office usage',
      outEs: 'Uso eficiente en oficina'
    }
  ];

  for (const entry of exactMap) {
    if (entry.en.test(title) || entry.es.test(title)) {
      return lang === 'es' ? entry.outEs : entry.outEn;
    }
  }

  // Pattern: "Alert: <category>" / "Alerta: <category>"
  const genericAlert = title.match(/^(?:alert|alerta)\s*:\s*(.+)$/i);
  if (genericAlert) {
    const cat = localizeAlertField('category', genericAlert[1].trim(), lang);
    return lang === 'es' ? `Alerta: ${cat}` : `Alert: ${cat}`;
  }

  // Fallback for unrecognized title containing parenthesized severity tag
  if (alert && /\((critical|warning|high|cr[ií]tic[oa]|advertencia)\)/i.test(title)) {
    return title.replace(/\((critical|warning|high|cr[ií]tic[oa]|advertencia)\)/gi, (_, tag) =>
      `(${localizeSeverityTagInline(tag, lang)})`
    );
  }

  return title;
}

/**
 * Translates backend or dynamically generated alert descriptions/messages cleanly into ES or EN.
 */
export function localizeAlertMessage(rawText: string | undefined | null, lang: AlertLang, alert?: Alert): string {
  const text = (rawText || '').trim();
  if (!text) {
    return lang === 'es'
      ? 'Sin descripción detallada disponible.'
      : 'No detailed description available.';
  }

  // 1. "Device X consumed 11.20 kWh today, exceeding the daily limit of 8.00 kWh."
  //    or "Device X consumed 11.20 kWh today (limit: 8.00 kWh)"
  //    or "Device X consumed 11.20 kWh today (suggested limit: 8.00 kWh/day)."
  //    or "Device X consumed 11.20 kWh today (recommended limit: 8.00 kWh/day)."
  const enConsumedLimit = text.match(
    /^(?:device|appliance|sensor)\s+(.+?)\s+consumed\s+([\d.,]+)\s*kWh\s+today(?:\s*,\s*exceeding\s+(?:its|the)?\s*(?:recommended\s+|suggested\s+)?daily\s+limit\s+of\s+([\d.,]+)\s*kWh(?:\/day)?|\s*\((?:suggested|recommended|daily)?\s*limit:\s*([\d.,]+)\s*kWh(?:\/day)?\))?\.?$/i
  );
  if (enConsumedLimit) {
    const device = enConsumedLimit[1].trim();
    const today = enConsumedLimit[2];
    const limit = enConsumedLimit[3] || enConsumedLimit[4];
    if (limit) {
      return lang === 'es'
        ? `El dispositivo ${device} consumió ${today} kWh hoy, superando su límite diario de ${limit} kWh.`
        : `Device ${device} consumed ${today} kWh today, exceeding its daily limit of ${limit} kWh.`;
    }
    return lang === 'es'
      ? `El dispositivo ${device} consumió ${today} kWh hoy.`
      : `Device ${device} consumed ${today} kWh today.`;
  }

  // 1b. More flexible match: "Device X consumed Y kWh today ... limit ... Z kWh ..."
  const enConsumedFlexible = text.match(
    /^(?:device|appliance|sensor)\s+(.+?)\s+consumed\s+([\d.,]+)\s*kWh\s+today.*?([\d.,]+)\s*kWh(?:\/day)?\.?$/i
  );
  if (enConsumedFlexible) {
    const device = enConsumedFlexible[1].trim();
    const today = enConsumedFlexible[2];
    const limit = enConsumedFlexible[3];
    return lang === 'es'
      ? `El dispositivo ${device} consumió ${today} kWh hoy (límite diario: ${limit} kWh).`
      : `Device ${device} consumed ${today} kWh today (daily limit: ${limit} kWh).`;
  }

  // 2. Spanish counterpart:
  //    "El electrodoméstico/dispositivo X consumió Y kWh hoy (límite sugerido: Z kWh/día)."
  //    "El dispositivo X consumió Y kWh hoy, superando su límite diario de Z kWh."
  const esConsumedLimit = text.match(
    /^(?:el\s+)?(?:electrodom[eé]stico|dispositivo|sensor)\s+(.+?)\s+consumi[oó]\s+([\d.,]+)\s*kWh\s+hoy(?:(?:,\s*superando\s+(?:su|el)\s+l[ií]mite\s+diario\s+de\s+([\d.,]+)\s*kWh(?:\/d[ií]a)?|\s*\(l[ií]mite\s+(?:sugerido|recomendado|diario):\s*([\d.,]+)\s*kWh(?:\/d[ií]a)?\)))?\.?$/i
  );
  if (esConsumedLimit) {
    const device = esConsumedLimit[1].trim();
    const today = esConsumedLimit[2];
    const limit = esConsumedLimit[3] || esConsumedLimit[4];
    if (limit) {
      return lang === 'es'
        ? `El dispositivo ${device} consumió ${today} kWh hoy (límite diario: ${limit} kWh).`
        : `Device ${device} consumed ${today} kWh today (daily limit: ${limit} kWh).`;
    }
    return lang === 'es'
      ? `El dispositivo ${device} consumió ${today} kWh hoy.`
      : `Device ${device} consumed ${today} kWh today.`;
  }

  // 3. "El <device> registró <X> kWh superando el límite diario de <Y> kWh."
  const esRecordedLimit = text.match(
    /^(?:el\s+|la\s+)?(.+?)\s+registr[oó]\s+([\d.,]+)\s*kWh\s+superando\s+el\s+l[ií]mite\s+diario\s+de\s+([\d.,]+)\s*kWh\.?$/i
  );
  if (esRecordedLimit) {
    const [, device, today, limit] = esRecordedLimit;
    return lang === 'es'
      ? `${device.trim()} registró ${today} kWh superando el límite diario de ${limit} kWh.`
      : `${device.trim()} recorded ${today} kWh, exceeding the daily limit of ${limit} kWh.`;
  }

  // 4. "El <device> superó <X> kW entre <t1> y <t2>." / "<device> exceeded <X> kW between <t1> and <t2>."
  const spikeBetween = text.match(
    /^(?:el\s+|la\s+)?(.+?)\s+(?:super[oó]|exceeded)\s+([\d.,]+)\s*kW\s+(?:entre|between)\s+([0-9:]+)\s+(?:y|and)\s+([0-9:]+)\.?$/i
  );
  if (spikeBetween) {
    const [, device, kw, t1, t2] = spikeBetween;
    return lang === 'es'
      ? `${device.trim()} superó ${kw} kW entre ${t1} y ${t2}.`
      : `${device.trim()} exceeded ${kw} kW between ${t1} and ${t2}.`;
  }

  // 5. "Sensor #2 superó el límite de 2.50 kW" / "Sensor #2 exceeded the limit of 2.50 kW"
  const powerLimitMatch = text.match(
    /^(?:el\s+)?(.+?)\s+(?:super[oó]\s+(?:el|su)\s+l[ií]mite(?:\s+de\s+consumo)?(?:\s+de)?|exceeded\s+(?:the|its)\s+(?:consumption\s+)?limit(?:\s+of)?)\s*\(?([\d.,]+\s*kW|su\s+l[ií]mite|its\s+limit)\)?\.?$/i
  );
  if (powerLimitMatch) {
    const device = powerLimitMatch[1].trim();
    const rawLim = powerLimitMatch[2].trim();
    const limitText = /su l[ií]mite|its limit/i.test(rawLim)
      ? (lang === 'es' ? 'su límite' : 'its limit')
      : rawLim;
    return lang === 'es'
      ? `${device} superó el límite de ${limitText}.`
      : `${device} exceeded the limit of ${limitText}.`;
  }

  // 6. "Current power of <device> reached <X> kW (threshold: <Y> kW)."
  const currentPowerMatch = text.match(
    /^(?:current power of|la potencia actual de)\s+(.+?)\s+(?:reached|alcanz[oó])\s+([\d.,]+)\s*kW\s*\((?:threshold|umbral|limit|l[ií]mite):\s*([\d.,]+)\s*kW\)\.?$/i
  );
  if (currentPowerMatch) {
    const [, device, kw, threshold] = currentPowerMatch;
    return lang === 'es'
      ? `La potencia actual de ${device.trim()} alcanzó ${kw} kW (umbral: ${threshold} kW).`
      : `Current power of ${device.trim()} reached ${kw} kW (threshold: ${threshold} kW).`;
  }

  // 7. "Your monthly consumption reached <X> kWh (limit: <Y> kWh)."
  const monthlyMatch = text.match(
    /^(?:your\s+monthly\s+consumption|tu\s+consumo\s+mensual)\s+(?:reached|exceeded|alcanz[oó]|super[oó])\s+([\d.,]+)\s*kWh\s*\((?:limit|l[ií]mite|threshold|umbral):\s*([\d.,]+)\s*kWh\)\.?$/i
  );
  if (monthlyMatch) {
    const [, current, limit] = monthlyMatch;
    return lang === 'es'
      ? `Tu consumo mensual alcanzó ${current} kWh (límite: ${limit} kWh).`
      : `Your monthly consumption reached ${current} kWh (limit: ${limit} kWh).`;
  }

  // 8. "El sensor <name> superó su cuota recomendada." / "Sensor <name> exceeded its recommended quota."
  const quotaMatch = text.match(
    /^(?:el\s+)?sensor\s+(.+?)\s+(?:super[oó]\s+su\s+cuota\s+recomendada|exceeded\s+its\s+recommended\s+quota)\.?$/i
  );
  if (quotaMatch) {
    const name = quotaMatch[1].trim();
    return lang === 'es'
      ? `El sensor ${name} superó su cuota recomendada.`
      : `Sensor ${name} exceeded its recommended quota.`;
  }

  // 9. "Ahorraste X kWh en comparación con tu semana base." / "You saved X kWh compared to your baseline week."
  const savedMatch = text.match(
    /^(?:ahorraste|you\s+saved)\s+([\d.,]+)\s*kWh\s+(?:en\s+comparaci[oó]n\s+con\s+tu\s+semana\s+base|compared\s+to\s+your\s+baseline\s+week)\.?$/i
  );
  if (savedMatch) {
    const kwh = savedMatch[1];
    return lang === 'es'
      ? `Ahorraste ${kwh} kWh en comparación con tu semana base.`
      : `You saved ${kwh} kWh compared to your baseline week.`;
  }

  // 10. "El consumo general de la oficina se mantiene X% por debajo del baseline."
  const officeBelowMatch = text.match(
    /^(?:el\s+consumo\s+general\s+de\s+la\s+oficina\s+se\s+mantiene|overall\s+office\s+consumption\s+remains)\s+([\d.,]+)%\s+(?:por\s+debajo\s+del\s+baseline|below\s+baseline)\.?$/i
  );
  if (officeBelowMatch) {
    const pct = officeBelowMatch[1];
    return lang === 'es'
      ? `El consumo general de la oficina se mantiene ${pct}% por debajo del baseline.`
      : `Overall office consumption remains ${pct}% below baseline.`;
  }

  // 11. Exact known messages
  const exactMessages: Array<{ en: RegExp; es: RegExp; outEn: string; outEs: string }> = [
    {
      en: /^consumption\s+exceeded\s+configured\s+limit\.?$/i,
      es: /^el\s+consumo\s+super[oó]\s+el\s+l[ií]mite\s+configurado\.?$/i,
      outEn: 'Consumption exceeded configured limit.',
      outEs: 'El consumo superó el límite configurado.'
    },
    {
      en: /^no\s+detailed\s+description\s+available\.?$/i,
      es: /^sin\s+descripci[oó]n\s+detallada\s+disponible\.?$/i,
      outEn: 'No detailed description available.',
      outEs: 'Sin descripción detallada disponible.'
    },
    {
      en: /^efficient\s+energy\s+usage\s+maintained\s+in\s+(?:the\s+)?office\.?$/i,
      es: /^uso\s+eficiente\s+de\s+energ[ií]a\s+mantenido\s+en\s+oficina\.?$/i,
      outEn: 'Efficient energy usage maintained in the office.',
      outEs: 'Uso eficiente de energía mantenido en oficina.'
    }
  ];

  for (const entry of exactMessages) {
    if (entry.en.test(text) || entry.es.test(text)) {
      return lang === 'es' ? entry.outEs : entry.outEn;
    }
  }

  // 12. Disconnected / Maintenance dynamic messages
  const discMatch = text.match(/^(?:se\s+detect[oó]\s+(.+?)\s+desconectado|device\s+(.+?)\s+was\s+detected\s+disconnected)\.?$/i);
  if (discMatch) {
    const dev = (discMatch[1] || discMatch[2]).trim();
    return lang === 'es'
      ? `Se detectó ${dev} desconectado.`
      : `Device ${dev} was detected disconnected.`;
  }

  const maintDaysMatch = text.match(
    /^(?:fecha\s+de\s+mantenimiento|maintenance\s+date)\s*\(([^)]+)\)\s*(?:venci[oó]\s+hace\s+(\d+)\s+d[ií]as|expired\s+(\d+)\s+days\s+ago)\.?$/i
  );
  if (maintDaysMatch) {
    const date = maintDaysMatch[1];
    const days = maintDaysMatch[2] || maintDaysMatch[3];
    return lang === 'es'
      ? `Fecha de mantenimiento (${date}) venció hace ${days} días.`
      : `Maintenance date (${date}) expired ${days} days ago.`;
  }

  // Fallback: if the alert entity had no message and generated Spanish default, keep intact
  if (alert && /^notificaci[oó]n\s+de\s+(.+)$/i.test(text)) {
    const cat = localizeAlertField('category', text.replace(/^notificaci[oó]n\s+de\s+/i, ''), lang);
    return lang === 'es' ? `Notificación de ${cat}` : `${cat} notification`;
  }

  return text;
}

/**
 * Translates standard alert field values (location, default device name, category, severity, status).
 */
export function localizeAlertField(
  field: 'location' | 'device' | 'category' | 'severity' | 'status',
  value: string | undefined | null,
  lang: AlertLang
): string {
  const trimmed = (value || '').trim();
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();

  if (field === 'location') {
    if (lower === 'hogar' || lower === 'home') return lang === 'es' ? 'Hogar' : 'Home';
    if (lower === 'oficina' || lower === 'office') return lang === 'es' ? 'Oficina' : 'Office';
    if (lower === 'cocina' || lower === 'kitchen') return lang === 'es' ? 'Cocina' : 'Kitchen';
    return trimmed;
  }

  if (field === 'device') {
    if (lower === 'dispositivo' || lower === 'device') return lang === 'es' ? 'Dispositivo' : 'Device';
    return trimmed;
  }

  if (field === 'category') {
    if (lower === 'consumo alto' || lower === 'high consumption' || lower === 'consumo inusual') {
      return lang === 'es' ? 'Consumo alto' : 'High consumption';
    }
    if (lower === 'dispositivo desconectado' || lower === 'device disconnected') {
      return lang === 'es' ? 'Dispositivo desconectado' : 'Device disconnected';
    }
    if (lower === 'mantenimiento' || lower === 'maintenance') {
      return lang === 'es' ? 'Mantenimiento' : 'Maintenance';
    }
    return trimmed;
  }

  if (field === 'severity') {
    if (lower === 'critical' || lower === 'crítica' || lower === 'critica') {
      return lang === 'es' ? 'Crítica' : 'Critical';
    }
    if (lower === 'error') return lang === 'es' ? 'Alta' : 'High';
    if (lower === 'warning' || lower === 'advertencia') return lang === 'es' ? 'Advertencia' : 'Warning';
    if (lower === 'info' || lower === 'informativa') return lang === 'es' ? 'Informativa' : 'Info';
    return trimmed;
  }

  if (field === 'status') {
    if (lower === 'activa' || lower === 'active') return lang === 'es' ? 'Activa' : 'Active';
    if (lower === 'leída' || lower === 'leida' || lower === 'read') return lang === 'es' ? 'Leída' : 'Read';
    if (lower === 'resuelta' || lower === 'resolved') return lang === 'es' ? 'Resuelta' : 'Resolved';
    return trimmed;
  }

  return trimmed;
}
