"use client";

import { useState } from "react";
import { Alert, Button, Stack, Typography } from "@mui/material";
import { PageContainer } from "@/components/layout/PageContainer";
import { useLanguage } from "@/components/i18n/LanguageContext";

/**
 * What an email/password sign-up sees until it confirms its address (GF-QA-016). The session
 * still carries the unconfirmed claim, so Continue is a fresh sign-in: Auth0's own session makes
 * it one click, and the new token says whether the address is confirmed now. Links to `/auth/*`
 * are plain anchors (CLAUDE.md, Auth).
 */
type Outcome =
  { kind: "sent" | "already" | "limited" | "unavailable" } | { kind: "limited"; seconds: number };

export function VerifyEmailPrompt({ email }: { email: string | null }) {
  const { t } = useLanguage();
  const text = t.verifyEmail;
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  async function resend() {
    if (busy) return;
    setBusy(true);
    setOutcome(null);
    try {
      // Same-origin route: the token stays on the server.
      const response = await fetch("/api/me/verification-email", {
        method: "POST",
        cache: "no-store",
      });
      const body: unknown = await response.json().catch(() => null);
      const { code, retryAfter } = (body ?? {}) as { code?: unknown; retryAfter?: unknown };
      if (response.ok) setOutcome({ kind: "sent" });
      else if (response.status === 409 && code === "EMAIL_ALREADY_VERIFIED")
        setOutcome({ kind: "already" });
      else if (response.status === 429)
        setOutcome(
          typeof retryAfter === "number" && retryAfter > 0
            ? { kind: "limited", seconds: retryAfter }
            : { kind: "limited" },
        );
      else setOutcome({ kind: "unavailable" });
    } catch {
      setOutcome({ kind: "unavailable" });
    }
    setBusy(false);
  }

  const message =
    outcome === null
      ? null
      : outcome.kind === "sent"
        ? { severity: "success" as const, text: text.resendSent }
        : outcome.kind === "already"
          ? { severity: "info" as const, text: text.resendAlreadyVerified }
          : outcome.kind === "limited"
            ? {
                severity: "warning" as const,
                text:
                  "seconds" in outcome
                    ? text.resendLimitedAfter.replace("{seconds}", String(outcome.seconds))
                    : text.resendLimited,
              }
            : { severity: "error" as const, text: text.resendUnavailable };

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
          <Button variant="outlined" onClick={() => void resend()} disabled={busy}>
            {busy ? text.resending : text.resend}
          </Button>
          <Button component="a" variant="text" href="/auth/logout">
            {text.signOut}
          </Button>
        </Stack>
        <div aria-live="polite">
          {message && <Alert severity={message.severity}>{message.text}</Alert>}
        </div>
      </Stack>
    </PageContainer>
  );
}
