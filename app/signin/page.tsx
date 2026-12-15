import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import ExpiredNotice from "@/components/ExpiredNotice";
import LogoPlaceholder from "@/components/LogoPlaceholder";
import SignInForm from "@/components/SignInForm";
import UtilityBar from "@/components/UtilityBar";
import { signInContent, utilityLabel } from "@/lib/content";

export const metadata: Metadata = {
  title: "Sign in | MNS",
  robots: { index: false, follow: false },
};

export default function SignInPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <UtilityBar label={utilityLabel} />
      <header className="flex h-16 items-center border-b border-border bg-white px-6">
        <Link href="/" aria-label="MNS home">
          <LogoPlaceholder />
        </Link>
        <div className="flex-1" />
        <Link
          href="/"
          className="font-sans text-sm text-copy transition-colors hover:text-ink"
        >
          {signInContent.backToHomepage}
        </Link>
      </header>
      <main className="flex flex-1 flex-col">
        <SignInForm
          notice={
            <Suspense fallback={null}>
              <ExpiredNotice />
            </Suspense>
          }
        />
      </main>
    </div>
  );
}
