"use client";

import { FC, memo } from "react";
import { Stack } from "@mui/material";
import TagLink from "@/components/shared/TagLink";
import { Panel } from "@/components/layout/Panel";
import { useLanguage } from "@/components/i18n/LanguageContext";

export interface TechTagsProps {
  items: string[];
  /** Panel title; the technologies heading when omitted. */
  title?: string;
}

/** The project's technologies (or tags); each leads to its tag page. */
const TechTags: FC<TechTagsProps> = ({ items, title }) => {
  const { t } = useLanguage();

  if (!items || items.length === 0) return null;
  return (
    <Panel title={title ?? t.common.technologies}>
      <Stack direction="row" gap={1} flexWrap="wrap" useFlexGap>
        {items.map((name) => (
          <TagLink key={name} name={name} />
        ))}
      </Stack>
    </Panel>
  );
};

export default memo(TechTags);
