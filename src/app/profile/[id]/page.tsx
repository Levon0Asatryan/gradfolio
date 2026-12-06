import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { ProfileError } from "@/components/profile/ProfileError";
import { ProfileView } from "@/components/profile/ProfileView";
import { ApiError, getProfile } from "@/lib/api/client";
import { pageOpenGraph } from "@/lib/discovery/seo";
import { requestDictionary } from "@/lib/requestDictionary";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

/** One API call per request, shared by the metadata and the page (React's per-request cache). */
const loadProfile = cache(async (id: string) => {
  try {
    return { profile: await getProfile(id) };
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    return { error };
  }
});

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const t = await requestDictionary();
  const { profile } = await loadProfile(id);
  // Missing or private: the API said nothing, so the page names no one.
  if (!profile) return { title: t.profile.pageTitle, robots: { index: false } };
  // The owner's own private profile: their name in their tab, nothing for a crawler.
  if (!profile.isPublic) return { title: profile.name, robots: { index: false } };
  const url = `/profile/${profile.id}`;
  const description = profile.headline || undefined;
  return {
    title: profile.name,
    description,
    alternates: { canonical: url },
    openGraph: pageOpenGraph({ title: profile.name, description, url }),
  };
}

/**
 * A profile from gradfolio-api (`GET /v1/users/{id}`). Public pages read
 * anonymously; a session's token makes the owner see their own private profile.
 * An unknown or private profile is a 404 (Q3); any other failure is an error
 * screen, never an empty profile.
 */
export default async function ProfilePage({ params }: PageProps) {
  const { id } = await params;
  const { profile, error } = await loadProfile(id);
  if (error) {
    if (error.code === "NOT_FOUND") notFound();
    return <ProfileError code={error.code} returnTo={`/profile/${id}`} />;
  }
  if (!profile) return notFound();
  return <ProfileView profile={profile} />;
}
