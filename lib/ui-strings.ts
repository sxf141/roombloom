import { toolEnglish } from './tool-english';

export type UiStringKey = keyof typeof toolEnglish;
export type UiStrings = Record<UiStringKey, string>;

export function uiStringsFor(_language: string): UiStrings {
  return toolEnglish;
}

/** Fill a template's {name} placeholders. */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in values ? String(values[k]) : m));
}

export function formatNumber(value: number, language: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(language || "en", options).format(value);
}

export function formatPrice(amount: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language || "en", { style: "currency", currency }).format(amount);
}
