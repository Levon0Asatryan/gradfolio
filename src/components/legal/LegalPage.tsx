"use client";

import { Fragment, type FC } from "react";
import Link from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { PageContainer } from "@/components/layout/PageContainer";
import { useLanguage } from "@/components/i18n/LanguageContext";
import { CONTACT_EMAIL } from "@/lib/legal";

/** Text with `{email}` turned into a mailto link; the rest stays plain text. */
const WithEmail: FC<{ text: string }> = ({ text }) => {
  const parts = text.split("{email}");
  return (
    <>
      {parts.map((part, index) => (
        <Fragment key={index}>
          {index > 0 && (
            <Link href={`mailto:${CONTACT_EMAIL}`} underline="always">
              {CONTACT_EMAIL}
            </Link>
          )}
          {part}
        </Fragment>
      ))}
    </>
  );
};

/** The privacy policy or the terms, from the dictionary, in the reader's language. */
export const LegalPage: FC<{ doc: "privacy" | "terms" }> = ({ doc }) => {
  const { t } = useLanguage();
  const body = t.legal[doc];
  const title = doc === "privacy" ? t.legal.privacyTitle : t.legal.termsTitle;
  return (
    <PageContainer maxWidth={800}>
      <Stack spacing={1}>
        <Typography variant="h4" component="h1" sx={{ fontWeight: 700 }}>
          {title}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {body.updated}
        </Typography>
        <Typography>{body.intro}</Typography>
      </Stack>
      {body.sections.map((section) => (
        <Stack key={section.heading} component="section" spacing={1}>
          <Typography variant="h6" component="h2">
            {section.heading}
          </Typography>
          {section.paragraphs.map((paragraph) => (
            <Typography key={paragraph}>
              <WithEmail text={paragraph} />
            </Typography>
          ))}
          {section.items && (
            <Typography component="ul" sx={{ m: 0, pl: 3, display: "grid", gap: 0.75 }}>
              {section.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </Typography>
          )}
        </Stack>
      ))}
    </PageContainer>
  );
};
