import { getLocale, type Locale } from 'gtfs-zone-web-common/i18n/index';

/** Text that comes with data instead of the catalogs. */
export type Text = Partial<Record<Locale, string>> & { en: string };

/** `value` in the page's language, else in English. */
export function localized(value: Text): string {
  return value[getLocale()] ?? value.en;
}
