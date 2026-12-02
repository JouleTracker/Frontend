import {
  formatAlertTimestamp,
  localizeAlertField,
  localizeAlertMessage,
  localizeAlertTitle,
  localizeRelativeTime
} from './alert-localizer.util';

describe('AlertLocalizerUtil', () => {
  it('translates English backend daily limit critical titles to Spanish and preserves English when EN is active', () => {
    const raw = 'Daily limit exceeded (critical): Aire Acondicionado Local';
    expect(localizeAlertTitle(raw, 'es')).toBe('Límite diario superado (crítico): Aire Acondicionado Local');
    expect(localizeAlertTitle(raw, 'en')).toBe('Daily limit exceeded (critical): Aire Acondicionado Local');
  });

  it('translates Spanish titles cleanly into English', () => {
    expect(localizeAlertTitle('Límite diario superado: Medidor Cocina', 'en')).toBe(
      'Daily limit exceeded: Medidor Cocina'
    );
    expect(localizeAlertTitle('Pico de consumo detectado', 'en')).toBe('Consumption spike detected');
  });

  it('translates English device consumption messages to Spanish and vice versa', () => {
    const enMsg = 'Device Aire Acondicionado Local consumed 11.20 kWh today, exceeding its daily limit of 8.00 kWh.';
    expect(localizeAlertMessage(enMsg, 'es')).toBe(
      'El dispositivo Aire Acondicionado Local consumió 11.20 kWh hoy, superando su límite diario de 8.00 kWh.'
    );
    expect(localizeAlertMessage(enMsg, 'en')).toBe(enMsg);

    const esMsg = 'El electrodoméstico Congeladora consumió 9.50 kWh hoy (límite sugerido: 6.00 kWh/día).';
    expect(localizeAlertMessage(esMsg, 'en')).toBe(
      'Device Congeladora consumed 9.50 kWh today (daily limit: 6.00 kWh).'
    );
  });

  it('formats microsecond ISO timestamps cleanly instead of raw ISO strings', () => {
    const rawIso = '2026-12-01T21:10:29.815155';
    expect(formatAlertTimestamp(rawIso, 'es')).toBe('01/12/2026, 21:10');
    expect(formatAlertTimestamp(rawIso, 'en')).toBe('Dec 1, 2026, 21:10');
  });

  it('translates relative time labels bidirectionally', () => {
    expect(localizeRelativeTime('15 min ago', 'es')).toBe('Hace 15 min');
    expect(localizeRelativeTime('Hace 2 horas', 'en')).toBe('2 h ago');
    expect(localizeRelativeTime('Just now', 'es')).toBe('Ahora mismo');
    expect(localizeRelativeTime('Ayer', 'en')).toBe('Yesterday');
    expect(localizeRelativeTime('2026-12-01T21:10:29.815155', 'es')).toBe('01/12/2026, 21:10');
  });

  it('translates standard alert fields like location and status', () => {
    expect(localizeAlertField('location', 'Hogar', 'en')).toBe('Home');
    expect(localizeAlertField('location', 'Home', 'es')).toBe('Hogar');
    expect(localizeAlertField('status', 'Activa', 'en')).toBe('Active');
  });
});
