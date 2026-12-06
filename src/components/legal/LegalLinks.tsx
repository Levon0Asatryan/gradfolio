"use client";

import { type FC } from "react";
import Link from "next/link";
import Box from "@mui/material/Box";
import MuiLink from "@mui/material/Link";
import { useLanguage } from "@/components/i18n/LanguageContext";

/**
 * The privacy policy and the terms, as two small links at the foot of the navigation (the
 * sidebar, and the phone's More sheet). Not a page-end footer: the page's height changes when
 * its content streams in (skeletons, then results), and a footer after it jumps with it, which
 * the layout-shift gate in `e2e/discovery.spec.ts` rejects on a phone.
 */
export const LegalLinks: FC<{
  onNavigate?: () => void;
  align?: string | Record<string, string>;
}> = ({ onNavigate, align = "flex-start" }) => {
  const { t } = useLanguage();
  const link = {
    component: Link,
    underline: "always",
    color: "text.secondary",
    onClick: onNavigate,
    sx: { fontSize: "0.75rem", overflowWrap: "anywhere" },
  } as const;
  return (
    <Box
      component="ul"
      aria-label={t.legal.footerLabel}
      sx={{
        listStyle: "none",
        m: 0,
        p: 0,
        pt: 1,
        display: "flex",
        flexWrap: "wrap",
        justifyContent: align,
        columnGap: 1.5,
        rowGap: 0.25,
        px: 1.25,
      }}
    >
      <li>
        <MuiLink {...link} href="/privacy">
          {t.legal.navPrivacy}
        </MuiLink>
      </li>
      <li>
        <MuiLink {...link} href="/terms">
          {t.legal.navTerms}
        </MuiLink>
      </li>
    </Box>
  );
};
