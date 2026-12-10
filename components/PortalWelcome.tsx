import type { Profile } from "@/lib/auth";

function formatDisplayName(fullName: string | null, email: string): string {
  const name = fullName?.trim();
  if (!name) return email;
  return name.replace(
    /(^|[\s'-])(\p{L})/gu,
    (_, sep: string, ch: string) => `${sep}${ch.toUpperCase()}`
  );
}

export default function PortalWelcome({ profile, blurb }: { profile: Profile; blurb: string }) {
  return (
    <>
      <h1 className="font-heading text-[28px] font-bold text-ink">
        Welcome, {formatDisplayName(profile.full_name, profile.email)}
      </h1>
      <p className="mt-2 text-copy">{blurb}</p>
      <p className="mt-6 text-sm text-muted">
        Organisation: {profile.organization_name}
        {profile.department ? ` · Department: ${profile.department}` : ""}
      </p>
    </>
  );
}
