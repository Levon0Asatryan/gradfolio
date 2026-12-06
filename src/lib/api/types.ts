import type { components, paths } from "./schema";

/**
 * The API's shapes, taken from the generated schema (Q5), so a contract change
 * is a type error here and not a wrong page. Importable from client components:
 * `client.ts` is server-only, this file is types.
 */
type Json<Op> = Op extends { responses: { 200: { content: { "application/json": infer B } } } }
  ? B
  : never;

/** The caller's account, `GET /v1/me` (openapi.yaml `getMe`). */
export type Me = Json<paths["/v1/me"]["get"]>;
/** A profile with its sections, `GET /v1/users/{id}` (`getProfile`). */
export type Profile = components["schemas"]["Profile"];
export type ProfileProject = components["schemas"]["ProfileProject"];
/** The editable header, `GET`/`PATCH /v1/me/profile`. */
export type ProfileHeader = components["schemas"]["ProfileHeader"];
export type ProfileHeaderPatch = NonNullable<
  paths["/v1/me/profile"]["patch"]["requestBody"]
>["content"]["application/json"];

export type Education = components["schemas"]["Education"];
export type Experience = components["schemas"]["Experience"];
export type Certification = components["schemas"]["Certification"];
export type ProfileLinks = components["schemas"]["ProfileLinks"];

/** A project in a list, `GET /v1/me/projects` (`listMyProjects`). */
export type ProjectSummary = components["schemas"]["ProjectSummary"];
/** A project with everything on its page, `GET /v1/projects/{id}` (`getProject`). */
export type ProjectDetail = components["schemas"]["ProjectDetail"];
export type ProjectPage = components["schemas"]["ProjectPage"];
export type ProjectAttachment = components["schemas"]["ProjectAttachment"];
export type ProjectTeamMember = components["schemas"]["ProjectTeamMember"];
/** The body of `POST /v1/projects`; `PATCH` takes any subset of it. */
export type ProjectWriteBody = NonNullable<
  paths["/v1/projects"]["post"]["requestBody"]
>["content"]["application/json"];
/** `POST /v1/projects/{id}/attachments`. */
export type AttachmentBody = NonNullable<
  paths["/v1/projects/{id}/attachments"]["post"]["requestBody"]
>["content"]["application/json"];
/** `PATCH /v1/projects/{id}/attachments/{attachmentId}`: `url` and/or `title`. */
export type AttachmentPatch = NonNullable<
  paths["/v1/projects/{id}/attachments/{attachmentId}"]["patch"]["requestBody"]
>["content"]["application/json"];
/** `POST /v1/me/uploads`. */
export type UploadRequest = NonNullable<
  paths["/v1/me/uploads"]["post"]["requestBody"]
>["content"]["application/json"];
export type UploadTicket = components["schemas"]["UploadTicket"];
/** The LinkedIn data-export import: a signed PUT, a proposal, and what was added. */
export type LinkedinUploadTicket = components["schemas"]["LinkedinUploadTicket"];
export type LinkedinPreview = components["schemas"]["LinkedinPreview"];
export type LinkedinImportResult = components["schemas"]["LinkedinImportResult"];
export type LinkedinConfirmBody = NonNullable<
  paths["/v1/me/imports/linkedin/confirm"]["post"]["requestBody"]
>["content"]["application/json"];
/** The query of `listMyProjects`: what the list page and "load more" send. */
export type ProjectListQuery = NonNullable<paths["/v1/me/projects"]["get"]["parameters"]["query"]>;

/** One notification, `GET /v1/me/notifications`. Render the text from `type` + `params`. */
export type Notification = components["schemas"]["Notification"];
export type NotificationPage = components["schemas"]["NotificationPage"];
export type UnreadCount = components["schemas"]["UnreadCount"];
/** One row of a project's team, `GET /v1/projects/{id}/team` (owner only; every status). */
export type TeamMember = components["schemas"]["TeamMember"];
/** A person to invite, `GET /v1/users/lookup`. */
export type LookupUser = components["schemas"]["UserLookupResult"]["items"][number];

/** The caller's teams in one call, `GET /v1/me/teams`: four lists, each on its own cursor. */
export type MyTeams = components["schemas"]["MyTeams"];
export type IncomingInvite = components["schemas"]["IncomingInvite"];
export type OutgoingInvite = components["schemas"]["OutgoingInvite"];

// Discovery (M6 6.1, 6.2): the API's `discovery` tag.
export type PersonSummary = components["schemas"]["PersonSummary"];
/** A published project in a result list; `ProjectCard` in the contract. */
export type DiscoveryProject = components["schemas"]["ProjectCard"];
export type SearchResults = components["schemas"]["SearchResults"];
export type PersonPage = components["schemas"]["PersonPage"];
export type DiscoveryProjectPage = components["schemas"]["DiscoveryProjectPage"];
export type TagSummary = components["schemas"]["TagSummary"];

// Browse, facets and the tag cloud (M6 6.3, 6.4): the API's `discovery` tag.
export type TagCloud = components["schemas"]["TagCloud"];
export type TagCloudItem = components["schemas"]["TagCloudItem"];
export type UserFacets = components["schemas"]["UserFacets"];

// Search suggestions (typeahead): `GET /v1/search/suggestions`.
export type Suggestions = components["schemas"]["Suggestions"];

// Dashboard (M6 6.5, 6.10).
export type Dashboard = components["schemas"]["Dashboard"];
export type DashboardProject = components["schemas"]["DashboardProject"];
export type DashboardStats = components["schemas"]["DashboardStats"];
export type Activity = components["schemas"]["Activity"];
export type ActivityPage = components["schemas"]["ActivityPage"];

// Integrations (M7 7.11): `GET /v1/me/integrations` and the GitHub connect flow.
export type Integrations = components["schemas"]["Integrations"];
export type GithubConnectResult = components["schemas"]["GithubConnectResult"];
export type GithubConnected = components["schemas"]["GithubConnected"];

// GitHub import and re-sync (M7 7.3, 7.4).
export type GithubRepo = components["schemas"]["GithubRepo"];
export type GithubRateLimit = components["schemas"]["GithubRateLimit"];
export type GithubDraft = components["schemas"]["GithubDraft"];
export type GithubPreviewOutcome = components["schemas"]["GithubPreviewResult"];
export type GithubPreviewResponse = Json<paths["/v1/me/github/import/preview"]["post"]>;
export type GithubImportOutcome = components["schemas"]["GithubImportResult"];
export type GithubSyncResult = components["schemas"]["GithubSyncResult"];
export type GithubRepoPage = Json<paths["/v1/me/github/repos"]["get"]>;
export type GithubImportResponse = Json<paths["/v1/me/github/import"]["post"]>;

// Suggestions (M7 7.13): profile data GitHub offers, accepted or dismissed by the student.
export type SuggestionItem = components["schemas"]["SuggestionItem"];
export type SuggestionAcceptOverrides = components["schemas"]["SuggestionAcceptOverrides"];
export type SuggestionPage = components["schemas"]["SuggestionPage"];
export type SuggestionRefresh = components["schemas"]["SuggestionRefresh"];
export type SuggestionResolved = components["schemas"]["SuggestionResolved"];
type ResumeSchema = components["schemas"]["ResumeRequest"];
/** openapi-typescript makes defaulted properties required; the API accepts them omitted. */
export type ResumeRequest = Omit<ResumeSchema, "language" | "includePrivateProjects"> &
  Partial<Pick<ResumeSchema, "language" | "includePrivateProjects">>;
export type EmailPreferences = components["schemas"]["EmailPreferences"];

/** The confirmation email was queued, `POST /v1/me/verification-email` (`resendVerificationEmail`). */
export type VerificationEmailQueued =
  paths["/v1/me/verification-email"]["post"]["responses"][202]["content"]["application/json"];
