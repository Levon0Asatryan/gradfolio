import type { Dictionary } from "../types";

/** Privacy policy and terms (NEW-2). `{email}` is replaced by a mailto link of the contact address. */
export const legalEn: Dictionary["legal"] = {
  privacyTitle: "Privacy policy",
  termsTitle: "Terms of use",
  footerLabel: "Legal",
  navPrivacy: "Privacy",
  navTerms: "Terms",
  privacyLink: "Privacy policy",
  termsLink: "Terms of use",
  legalLinksHelp: "How Gradfolio treats your data and the rules for using it.",
  privacy: {
    updated: "Last updated: 6 December 2026",
    intro:
      "Gradfolio is a student portfolio platform built as coursework at the National Polytechnic University of Armenia (NPUA). It is a small project in a test (QA) stage, run by students, not by a company. This page says plainly what it keeps about you and what you can do about it.",
    sections: [
      {
        heading: "What Gradfolio keeps",
        paragraphs: ["Only what you give it, or what you ask it to import:"],
        items: [
          "Your account: your name, your email address, how you sign in (email and password, Google, or a connected service), whether your email is confirmed, and your profile picture address.",
          "Your profile: headline, bio, education, experience, certifications, skills, links, and an optional contact email.",
          "Your projects: titles, descriptions, links, tags, team members and attachments.",
          "Your uploads: images and PDF files you add to your profile or projects, kept in cloud file storage.",
          "Imports: if you connect GitHub, the repositories you choose to import (name, description, links, languages). If you import a LinkedIn export, the file is read to propose entries and the uploaded ZIP is deleted right after it is read, and only what you tick is added to your profile.",
          "Activity: notifications, team invitations, your email preferences, and the choices you make in the app (language, theme).",
        ],
      },
      {
        heading: "Why",
        paragraphs: [
          "To let you sign in, to show your portfolio, to send the emails you ask for (for example a team invitation), and to import what you choose to import. Gradfolio does not sell your data and does not show advertising.",
        ],
      },
      {
        heading: "Who can see it",
        paragraphs: [
          "If your profile is public, anyone with the link can see it, and it can appear in search and on public pages. If it is private, only you can see it. Each project has its own visibility setting, and a private project can also be read by the team members of that project. Your sign-in email is never shown on your public profile; a contact email is shown only if you add one.",
        ],
      },
      {
        heading: "Services that handle data for us",
        items: [
          "Auth0 handles sign-in and passwords. Gradfolio never sees your password.",
          "Google Cloud runs the server, the database and the file storage (region: United States).",
          "Vercel hosts the website and collects anonymous page-view and speed statistics.",
          "SendGrid delivers the emails Gradfolio sends.",
          "GitHub, if you connect it, and only for the import you start.",
        ],
        paragraphs: [],
      },
      {
        heading: "Cookies and local storage",
        paragraphs: [
          "Gradfolio sets a session cookie so you stay signed in, and small cookies that remember your language, theme and menu layout. It uses no advertising or tracking cookies of its own.",
        ],
      },
      {
        heading: "How to delete your data",
        paragraphs: [
          "Open Account and choose Delete my account. This removes your profile, all its sections, your skills, your projects, your integrations, your notifications and your uploaded files, and signs you out. Your name stays as plain text on other people's projects you were a team member of, without a photo or a link. Deletion cannot be undone.",
          "Gradfolio also asks Auth0 to delete your sign-in. Database backups are kept for a short time (about a week), so deleted data can remain in a backup until it expires. If something is left that should not be, write to us at {email}.",
        ],
      },
      {
        heading: "Contact",
        paragraphs: [
          "Questions, requests to see or delete your data, or a problem with something here: {email}.",
          "This page may change while the project develops. The date at the top shows the latest version.",
        ],
      },
    ],
  },
  terms: {
    updated: "Last updated: 6 December 2026",
    intro:
      "Gradfolio is a university coursework project in a test (QA) stage. By using it you agree to these short terms.",
    sections: [
      {
        heading: "What this is",
        paragraphs: [
          "A student project built at NPUA, offered as is, free of charge. It can change, break, lose data or be switched off without notice. Do not rely on it as the only copy of anything important, and keep your own copy of your work.",
        ],
      },
      {
        heading: "Your account",
        paragraphs: [
          "Give true information about yourself and keep your sign-in private. You are responsible for what you do with your account. You can delete it at any time from Account.",
        ],
      },
      {
        heading: "Your content",
        paragraphs: [
          "What you add stays yours. You allow Gradfolio to store and show it as you set it up: to anyone with the link for public items, and only to you (and the team members of a project) for private ones. Add only what you have the right to share, and nothing unlawful, abusive or harmful, and no one else's private information.",
        ],
      },
      {
        heading: "What not to do",
        items: [
          "Do not try to break, overload or probe the service, or to reach other people's data.",
          "Do not upload malware or content that infringes someone's rights.",
          "Do not impersonate another person or claim achievements that are not yours.",
        ],
        paragraphs: [],
      },
      {
        heading: "Removing content and accounts",
        paragraphs: [
          "The maintainers may remove content or close an account that breaks these terms or puts the service or other people at risk.",
        ],
      },
      {
        heading: "No warranty",
        paragraphs: [
          "Because this is a student project in testing, Gradfolio comes without promises about availability, accuracy or fitness for any purpose. The maintainers are not liable for losses from using it, to the extent the law allows.",
        ],
      },
      {
        heading: "Contact",
        paragraphs: ["Questions about these terms: {email}."],
      },
    ],
  },
};
