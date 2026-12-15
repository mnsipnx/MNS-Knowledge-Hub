"use client";

import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type CSSProperties,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { unstable_rethrow } from "next/navigation";
import { requestCode, verifyCode } from "@/app/signin/actions";
import { signInContent } from "@/lib/content";
import { btnPrimary } from "@/lib/ui";

type SignInStep = "email" | "code" | "success";

const CODE_LENGTH = 8;
const RESEND_SECONDS = 30;

const NETWORK_NODES: ReadonlyArray<{ x: number; y: number; delayMs: number }> = [
  { x: 46, y: 54, delayMs: 0 },
  { x: 132, y: 34, delayMs: 450 },
  { x: 236, y: 48, delayMs: 900 },
  { x: 314, y: 78, delayMs: 1350 },
  { x: 72, y: 148, delayMs: 650 },
  { x: 164, y: 114, delayMs: 1100 },
  { x: 256, y: 152, delayMs: 1550 },
  { x: 148, y: 188, delayMs: 250 },
];

const NETWORK_EDGES: ReadonlyArray<[number, number]> = [
  [0, 1],
  [1, 2],
  [2, 3],
  [0, 4],
  [0, 5],
  [1, 5],
  [2, 5],
  [2, 6],
  [3, 6],
  [4, 5],
  [4, 7],
  [5, 6],
  [5, 7],
  [6, 7],
];

const inputClass =
  "w-full rounded-lg border border-border-strong bg-white px-4 py-[10px] font-sans text-sm text-ink placeholder:text-muted focus:border-ink focus:outline-none";

function isNextRedirectError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "digest" in err &&
    typeof (err as { digest?: unknown }).digest === "string" &&
    (err as { digest: string }).digest.startsWith("NEXT_REDIRECT")
  );
}

function BrandNetworkDiagram({ active }: { active: boolean }) {
  return (
    <svg
      viewBox="0 0 360 220"
      role="img"
      aria-label={signInContent.networkAriaLabel}
      className="h-auto w-full max-w-[360px] select-none"
    >
      <g>
        {NETWORK_EDGES.map(([fromIdx, toIdx]) => {
          const from = NETWORK_NODES[fromIdx];
          const to = NETWORK_NODES[toIdx];
          return (
            <line
              key={`${fromIdx}-${toIdx}`}
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
              stroke={active ? "#e60000" : "rgba(255, 255, 255, 0.16)"}
              strokeWidth={active ? 1.8 : 1.3}
              strokeLinecap="round"
              strokeDasharray={active ? "6 8" : undefined}
              className={active ? "signin-link-active" : undefined}
            />
          );
        })}
      </g>

      <g>
        {NETWORK_NODES.map((node, idx) => (
          <g key={idx} transform={`translate(${node.x} ${node.y})`}>
            <circle
              r={active ? 10 : 9}
              fill="none"
              stroke={
                active
                  ? "rgba(230, 0, 0, 0.35)"
                  : "rgba(255, 255, 255, 0.14)"
              }
              strokeWidth="1.2"
            />
            <circle
              r={active ? 5 : 4.5}
              fill={active ? "#e60000" : "rgba(255, 255, 255, 0.85)"}
              className={active ? undefined : "signin-node-idle"}
              style={
                active
                  ? undefined
                  : ({ "--node-delay": `${node.delayMs}ms` } as CSSProperties)
              }
            />
          </g>
        ))}
      </g>
    </svg>
  );
}

export default function SignInForm({ notice }: { notice?: ReactNode }) {
  const [step, setStep] = useState<SignInStep>("email");
  const [email, setEmail] = useState("");
  const [digits, setDigits] = useState<string[]>(() =>
    Array(CODE_LENGTH).fill("")
  );
  const [resendCooldown, setResendCooldown] = useState(0);
  const [error, setError] = useState(false);
  const [pending, start] = useTransition();

  const boxRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setTimeout(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [resendCooldown]);

  useEffect(() => {
    if (step === "code") {
      boxRefs.current[0]?.focus();
    }
  }, [step]);

  function sendCode(e: FormEvent) {
    e.preventDefault();
    setError(false);
    start(async () => {
      try {
        const res = await requestCode(email);
        if (res.ok) {
          setDigits(Array(CODE_LENGTH).fill(""));
          setResendCooldown(RESEND_SECONDS);
          setStep("code");
        } else {
          setError(true);
        }
      } catch (err) {
        unstable_rethrow(err);
        console.error("requestCode failed:", err);
        setError(true);
      }
    });
  }

  function handleResend() {
    if (pending || resendCooldown > 0) return;
    setError(false);
    start(async () => {
      try {
        const res = await requestCode(email);
        if (res.ok) {
          setResendCooldown(RESEND_SECONDS);
        } else {
          setError(true);
        }
      } catch (err) {
        unstable_rethrow(err);
        console.error("requestCode failed:", err);
        setError(true);
      }
    });
  }

  function checkCode(e: FormEvent) {
    e.preventDefault();
    setError(false);
    const joinedCode = digits.join("");
    start(async () => {
      try {
        const res = await verifyCode(email, joinedCode);
        // On success the server redirects; we only get here on failure.
        if (res && !res.ok) setError(true);
      } catch (err) {
        if (isNextRedirectError(err)) {
          setStep("success");
        }
        unstable_rethrow(err);
        console.error("verifyCode failed:", err);
        setError(true);
      }
    });
  }

  function handleDigitChange(idx: number, rawValue: string) {
    const cleaned = rawValue.replace(/\D/g, "");
    setError(false);

    if (cleaned.length === 0) {
      setDigits((prev) => {
        const next = [...prev];
        next[idx] = "";
        return next;
      });
      return;
    }

    // Typing a new digit into a box that already held one
    if (cleaned.length === 2 && digits[idx] !== "") {
      const incoming = cleaned.slice(-1);
      setDigits((prev) => {
        const next = [...prev];
        next[idx] = incoming;
        return next;
      });
      if (idx < CODE_LENGTH - 1) {
        boxRefs.current[idx + 1]?.focus();
      }
      return;
    }

    // Single digit entry
    if (cleaned.length === 1) {
      setDigits((prev) => {
        const next = [...prev];
        next[idx] = cleaned;
        return next;
      });
      if (idx < CODE_LENGTH - 1) {
        boxRefs.current[idx + 1]?.focus();
      }
      return;
    }

    // Multi-digit autofill (e.g. one-time-code) or paste via onChange
    const startIdx = cleaned.length >= CODE_LENGTH ? 0 : idx;
    const chars = cleaned.slice(0, CODE_LENGTH - startIdx).split("");
    setDigits((prev) => {
      const next = [...prev];
      chars.forEach((ch, offset) => {
        next[startIdx + offset] = ch;
      });
      return next;
    });
    const nextFocus = Math.min(startIdx + chars.length, CODE_LENGTH - 1);
    boxRefs.current[nextFocus]?.focus();
  }

  function handleDigitKeyDown(idx: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace") {
      if (digits[idx]) {
        e.preventDefault();
        setDigits((prev) => {
          const next = [...prev];
          next[idx] = "";
          return next;
        });
      } else if (idx > 0) {
        e.preventDefault();
        setDigits((prev) => {
          const next = [...prev];
          next[idx - 1] = "";
          return next;
        });
        boxRefs.current[idx - 1]?.focus();
      }
    } else if (e.key === "ArrowLeft" && idx > 0) {
      e.preventDefault();
      boxRefs.current[idx - 1]?.focus();
    } else if (e.key === "ArrowRight" && idx < CODE_LENGTH - 1) {
      e.preventDefault();
      boxRefs.current[idx + 1]?.focus();
    }
  }

  function handleDigitPaste(idx: number, e: ClipboardEvent<HTMLInputElement>) {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "");
    if (!pasted) return;
    e.preventDefault();
    setError(false);

    const startIdx = pasted.length >= CODE_LENGTH ? 0 : idx;
    const chars = pasted.slice(0, CODE_LENGTH - startIdx).split("");
    setDigits((prev) => {
      const next = [...prev];
      chars.forEach((ch, offset) => {
        next[startIdx + offset] = ch;
      });
      return next;
    });
    const nextFocus = Math.min(startIdx + chars.length, CODE_LENGTH - 1);
    boxRefs.current[nextFocus]?.focus();
  }

  const isSuccess = step === "success";
  const statusText =
    step === "success"
      ? signInContent.status.established
      : step === "code"
        ? signInContent.status.codeSent
        : signInContent.status.waiting;

  const isCodeComplete = digits.every((d) => d.length === 1);

  return (
    <div className="flex flex-1 flex-col md:grid md:grid-cols-[46%_54%]">
      {/* Left 46% charcoal brand panel (short top band below 768px) */}
      <section
        aria-label={signInContent.brandEyebrow}
        className="flex flex-col justify-between gap-5 bg-ink px-6 py-6 md:gap-8 md:px-10 md:py-10 lg:px-12 lg:py-12"
      >
        <p className="font-heading text-[11px] font-semibold uppercase tracking-[0.12em] text-white/75">
          {signInContent.brandEyebrow}
        </p>

        <div className="hidden flex-1 items-center justify-center py-4 md:flex">
          <BrandNetworkDiagram active={isSuccess} />
        </div>

        <div>
          <p className="max-w-[340px] font-heading text-[20px] font-medium leading-snug text-white md:text-[24px]">
            {signInContent.tagline}
          </p>
          <p
            aria-live="polite"
            className="mt-3 flex items-center gap-2 font-sans text-xs font-semibold text-white/70"
          >
            <span
              aria-hidden="true"
              className={`h-2 w-2 shrink-0 rounded-full ${
                isSuccess
                  ? "bg-brand-red"
                  : step === "code"
                    ? "bg-white/85"
                    : "bg-white/40"
              }`}
            />
            <span>{statusText}</span>
          </p>
        </div>
      </section>

      {/* Right side: centred sign-in card */}
      <section className="flex flex-1 flex-col items-center justify-center bg-white px-4 py-10 sm:px-6">
        {notice && (
          <div className="mb-4 w-full max-w-[440px] [&>p]:mt-0 [&>p]:max-w-none">
            {notice}
          </div>
        )}

        <div className="w-full max-w-[440px] rounded-[14px] border border-border bg-white p-6 shadow-[0_1px_1.5px_rgba(0,0,0,0.06)] sm:p-8">
          <h1 className="font-heading text-[28px] font-bold text-ink">
            {signInContent.heading}
          </h1>

          {step === "success" ? (
            <div role="status" className="mt-5 flex items-start gap-3">
              <span
                aria-hidden="true"
                className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-brand-red"
              />
              <p className="font-sans text-sm font-semibold text-ink">
                {signInContent.successMessage}
              </p>
            </div>
          ) : step === "email" ? (
            <form onSubmit={sendCode} className="mt-5 space-y-4">
              <p className="font-sans text-sm text-copy">
                {signInContent.emailIntro}
              </p>
              <input
                type="email"
                required
                autoComplete="email"
                aria-label={signInContent.emailLabel}
                placeholder={signInContent.emailPlaceholder}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClass}
              />
              <button disabled={pending} className={`${btnPrimary} w-full`}>
                {pending
                  ? signInContent.pendingButton
                  : signInContent.continueButton}
              </button>
              <p className="font-sans text-xs text-muted">
                {signInContent.emailHint}
              </p>
            </form>
          ) : (
            <form onSubmit={checkCode} className="mt-5 space-y-4">
              <p className="font-sans text-sm text-copy">
                {signInContent.codeIntro}
              </p>

              <div
                role="group"
                aria-label={signInContent.codeGroupLabel}
                className="flex items-center justify-center gap-1.5 sm:gap-2"
              >
                {digits.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={(el) => {
                      boxRefs.current[idx] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete={idx === 0 ? "one-time-code" : "off"}
                    aria-label={signInContent.codeDigitLabel.replace(
                      "{n}",
                      String(idx + 1)
                    )}
                    value={digit}
                    disabled={pending}
                    onChange={(e) => handleDigitChange(idx, e.target.value)}
                    onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                    onPaste={(e) => handleDigitPaste(idx, e)}
                    onFocus={(e) => e.currentTarget.select()}
                    className="h-[44px] w-[34px] rounded-lg border border-border-strong bg-white text-center font-heading text-lg font-bold text-ink focus:border-ink focus:outline-none focus:ring-2 focus:ring-brand-red/20 disabled:opacity-60 sm:w-[38px]"
                  />
                ))}
              </div>

              <button
                disabled={pending || !isCodeComplete}
                className={`${btnPrimary} w-full`}
              >
                {pending
                  ? signInContent.pendingButton
                  : signInContent.signInButton}
              </button>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  disabled={pending || resendCooldown > 0}
                  onClick={handleResend}
                  className="cursor-pointer font-sans text-xs font-semibold text-brand-red underline disabled:cursor-not-allowed disabled:text-muted disabled:no-underline"
                >
                  {resendCooldown > 0
                    ? signInContent.resendCountdown.replace(
                        "{s}",
                        String(resendCooldown)
                      )
                    : signInContent.resendCode}
                </button>

                <button
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    setStep("email");
                    setDigits(Array(CODE_LENGTH).fill(""));
                    setResendCooldown(0);
                    setError(false);
                  }}
                  className="cursor-pointer font-sans text-xs text-muted underline hover:text-ink disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {signInContent.differentEmail}
                </button>
              </div>
            </form>
          )}

          {error && (
            <p
              role="alert"
              className="mt-4 font-sans text-sm font-semibold text-brand-red"
            >
              {signInContent.errorMessage}
            </p>
          )}

          <p className="mt-6 font-sans text-xs text-muted">
            {signInContent.needAccess}
          </p>
        </div>
      </section>
    </div>
  );
}
