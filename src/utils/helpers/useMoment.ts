"use client";

import { useCallback, useSyncExternalStore } from "react";
import { useLanguage } from "@/components/i18n/LanguageContext";
import { formatMoment } from "./formatMoment";

const noSubscription = () => () => {};
const browserZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
// The server does not know the viewer's zone. It prints UTC, and so does the browser's
// hydration render; the browser then re-renders once with its own zone.
const serverZone = () => "UTC";

/**
 * Formats a moment in time in the viewer's time zone, in the UI language: the one rule
 * for every date a person reads (UI-18). The first render, on the server and while hydrating,
 * uses UTC so both print the same text; the next render switches to the viewer's zone.
 */
export const useMoment = (): ((iso: string, withTime?: boolean) => string) => {
  const { language } = useLanguage();
  const timeZone = useSyncExternalStore(noSubscription, browserZone, serverZone);
  return useCallback(
    (iso, withTime = false) => formatMoment(iso, language, { timeZone, withTime }),
    [language, timeZone],
  );
};
