"use client";

import { FC, memo } from "react";
import NextLink from "next/link";
import { Link, Stack, Typography } from "@mui/material";
import { Panel } from "@/components/layout/Panel";
import type { ProjectDetail } from "@/lib/api/types";
import { formatDay } from "@/utils/helpers/formatDay";
import { useLanguage } from "@/components/i18n/LanguageContext";

export interface ProjectMetadataCardProps {
  metadata: ProjectDetail["metadata"];
  /** Top-level on the API's project; shown with the rest of the facts. */
  category: string;
  /** Top-level on the API's project. */
  status?: ProjectDetail["status"];
  /** The project's author; leads to their profile. */
  owner?: ProjectDetail["owner"];
}

const ProjectMetadataCard: FC<ProjectMetadataCardProps> = ({
  metadata,
  category,
  status,
  owner,
}) => {
  const { t, language } = useLanguage();

  const start = metadata.startDate ? formatDay(metadata.startDate, language) : undefined;
  const end = metadata.endDate ? formatDay(metadata.endDate, language) : undefined;

  return (
    <Panel title={t.common.projectInfo}>
      <Stack spacing={1}>
        {owner && (
          <Typography variant="body2">
            <strong>{t.common.owner}</strong>{" "}
            <Link component={NextLink} href={`/profile/${owner.id}`} underline="hover">
              {owner.name}
            </Link>
          </Typography>
        )}
        {(start || end) && (
          <Typography variant="body2" suppressHydrationWarning>
            <strong>{t.common.timeline}</strong> {start || "—"} {"–"} {end || t.common.present}
          </Typography>
        )}
        <Typography variant="body2">
          <strong>{t.common.category}</strong>{" "}
          {t.projects.categories[category as keyof typeof t.projects.categories] ?? category}
        </Typography>
        {status && (
          <Typography variant="body2">
            <strong>{t.common.status}</strong> {t.projects.status[status] ?? status}
          </Typography>
        )}
        {metadata.course && (
          <Typography variant="body2">
            <strong>{t.common.course}</strong> {metadata.course}
          </Typography>
        )}
        {metadata.professor && (
          <Typography variant="body2">
            <strong>{t.common.professor}</strong> {metadata.professor}
          </Typography>
        )}
      </Stack>
    </Panel>
  );
};

export default memo(ProjectMetadataCard);
