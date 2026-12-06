"use client";

import { Button, Stack, Typography } from "@mui/material";
import { PageContainer } from "@/components/layout/PageContainer";
import { useLanguage } from "@/components/i18n/LanguageContext";

/**
 * What an email/password sign-up sees until it confirms its address (GF-QA-016). The session
 * still carries the unconfirmed claim, so Continue is a fresh sign-in: Auth0's own session makes
 * it one click, and the new token says whether the address is confirmed now. Links to `/auth/*`
 * are plain anchors (CLAUDE.md, Auth).
 */
export function VerifyEmailPrompt({ email }: { email: string | null }) {
  const { t } = useLanguage();
  const text = t.verifyEmail;
  return (
    <PageContainer>
      <Stack spacing={3} sx={{ maxWidth: 640, py: 6 }}>
        <Typography component="h1" variant="h4">
          {text.title}
        </Typography>
        <Typography>
          {email ? text.body.replace("{email}", () => email) : text.bodyNoAddress}
        </Typography>
        <Typography color="text.secondary">{text.steps}</Typography>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
          <Button
            component="a"
            variant="contained"
            href={`/auth/login?${new URLSearchParams({ returnTo: "/" })}`}
          >
            {text.continue}
          </Button>
          <Button component="a" variant="outlined" href="/auth/logout">
            {text.signOut}
          </Button>
        </Stack>
      </Stack>
    </PageContainer>
  );
}
