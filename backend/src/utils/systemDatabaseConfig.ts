export function shouldUseSeparateSystemDatabase(
  applicationUrl: string | undefined,
  systemUrl: string | undefined,
  rlsEnforced: boolean,
): boolean {
  if (!applicationUrl) {
    throw new Error("DATABASE_URL is required to initialize Prisma");
  }

  const hasSeparateSystemUrl = Boolean(systemUrl && systemUrl !== applicationUrl);
  if (rlsEnforced && !hasSeparateSystemUrl) {
    throw new Error("RLS_ENFORCED requires a distinct SYSTEM_DATABASE_URL for privileged system operations");
  }

  return hasSeparateSystemUrl;
}
