# NEXORA preview

The preview installs and runs the frontend only. The home route is an explicitly labeled interactive demonstration; demo edits are held in React memory and reset on reload. Existing authenticated role routes and API requests remain connected to the original backend implementation.

Live authentication, database, Stripe onboarding, uploads, and end-to-end permission checks have not been verified. The previously requested environment settings are still pending: DATABASE_URL, STRIPE_SECRET_KEY, CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET, VITE_API_URL. No credentials are stored here. Configure the hosted API to allow the frontend origin and configure FRONTEND_URL for working invitation and Stripe return links. Use a private JWT_SECRET before production: the existing backend has a development fallback.

The redesign does not add backend support for password recovery, new task statuses, milestones, subtasks, persistent appearance/notification preferences, or new authorization rules. Demo-only board states never reach the live API. Existing signed-in features remain in their original role routes with shared NEXORA styling.

## Verification notes

- Frontend-only bootstrap, static deployment, and static deploy-preview verification passed during implementation. These verify build artifacts, not live API credentials or authorization behavior.
- The frontend install reports 23 dependency advisories (17 high, 5 moderate, 1 low). No dependency upgrades were attempted as part of the redesign.
- Strict TypeScript checking reports numerous errors in pre-existing chart, profile, leave, and project components. Production uses the repository's existing `vite build` command, which does not run `tsc`. A standard Vite client declaration was added for CSS imports and `import.meta.env`.
- The live manager and employee task screens now provide board and calendar views backed by the existing APIs, using only TODO, IN_PROGRESS, and COMPLETED. Review remains a demo-only state. Calendar deadlines are read-only in connected workspaces because the current update API does not support rescheduling.
