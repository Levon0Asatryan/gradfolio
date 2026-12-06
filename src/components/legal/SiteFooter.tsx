"use client";

import { type FC } from "react";
import Link from "next/link";
import Box from "@mui/material/Box";
import MuiLink from "@mui/material/Link";
import { useLanguage } from "@/components/i18n/LanguageContext";

/** The links to the privacy policy and the terms, at the foot of every page with the navigation. */
export const SiteFooter: FC = () => {
  const { t } = useLanguage();
  return (
    <Box
      component="footer"
      aria-label={t.legal.footerLabel}
      sx={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        columnGap: 2.5,
        rowGap: 0.5,
        px: { xs: 2, sm: 3, lg: 4 },
        py: 2,
        borderTop: 1,
        borderColor: "divider",
        color: "text.secondary",
        typography: "body2",
      }}
    >
      <span>{t.legal.footerNote}</span>
      <MuiLink component={Link} href="/privacy" underline="always" color="inherit">
        {t.legal.privacyLink}
      </MuiLink>
      <MuiLink component={Link} href="/terms" underline="always" color="inherit">
        {t.legal.termsLink}
      </MuiLink>
    </Box>
  );
};
