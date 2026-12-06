import { htmlLang } from "@/components/i18n/language";
import type { Language } from "@/data/locales/types";

export interface MomentOptions {
  /** Add the time of day ("Dec 6, 2025, 12:34 AM"); the default is the day only. */
  withTime?: boolean;
  /** An IANA zone; the default is the machine's. Pass the viewer's zone, see `useMoment`. */
  timeZone?: string;
}

/**
 * A moment in time (an invitation, a notification, a sync) in the UI language and one
 * time zone. Calendar dates with no time of day (a project's start, a degree year) are not
 * moments: they use `formatDay` / `formatMonth`, which stay in UTC.
 */
export const formatMoment = (iso: string, language: Language, options?: MomentOptions): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat(htmlLang(language), {
    year: "numeric",
    month: "short",
    day: "numeric",
    ...(options?.withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
    timeZone: options?.timeZone,
  }).format(d);
};
