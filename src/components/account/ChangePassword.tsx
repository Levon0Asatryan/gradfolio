"use client";

import { type FC, useState } from "react";
import { Alert, Button } from "@mui/material";
import { useLanguage } from "@/components/i18n/LanguageContext";
import { requestPasswordChangeAction } from "@/lib/account/passwordActions";
import { AccountCard } from "./AccountCard";

type State = "idle" | "sending" | "sent" | "rateLimited" | "failed" | "signInAgain";

/**
 * "Change password" for an email/password account: asks the server to have Auth0 email a reset
 * link. The page shows this card only for such accounts; the action checks again, from the
 * session. The same words follow every success, and nothing about the account is shown.
 */
export const ChangePassword: FC = () => {
  const { t } = useLanguage();
  const text = t.changePassword;
  const [state, setState] = useState<State>("idle");

  async function send() {
    if (state === "sending") return;
    setState("sending");
    try {
      const result = await requestPasswordChangeAction();
      if (result.ok) return setState("sent");
      setState(
        result.code === "RATE_LIMITED"
          ? "rateLimited"
          : result.code === "UNAUTHENTICATED"
            ? "signInAgain"
            : "failed",
      );
    } catch {
      setState("failed");
    }
  }

  return (
    <AccountCard title={text.title} help={text.help}>
      <div>
        <Button variant="outlined" onClick={() => void send()} disabled={state === "sending"}>
          {state === "sending" ? text.sending : text.button}
        </Button>
      </div>
      {state === "sent" && <Alert severity="success">{text.sent}</Alert>}
      {(state === "rateLimited" || state === "failed" || state === "signInAgain") && (
        <Alert severity={state === "rateLimited" ? "warning" : "error"}>{text[state]}</Alert>
      )}
    </AccountCard>
  );
};
