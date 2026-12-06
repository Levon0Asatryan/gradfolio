"use client";

import { FC, memo } from "react";
import { Tooltip } from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import { useLanguage } from "@/components/i18n/LanguageContext";

export interface VerifiedBadgeProps {
  visible: boolean;
  /** Tooltip and accessible name; the dictionary's "Verified account" when omitted. */
  label?: string;
}

const VerifiedBadge: FC<VerifiedBadgeProps> = ({ visible, label }) => {
  const { t } = useLanguage();
  if (!visible) return null;
  const text = label ?? t.search.verified;
  return (
    <Tooltip title={text} aria-label={text} placement="top">
      <CheckCircleIcon color="success" fontSize="small" aria-hidden={false} />
    </Tooltip>
  );
};

export default memo(VerifiedBadge);
