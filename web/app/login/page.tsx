"use client";

import { Fingerprint, Link2, Lock } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Logo } from "@/components/shell";
import { Field } from "@/components/ui";
import { errorText } from "@/lib/format";
import { register, signIn } from "@/lib/store";

const points = [
  { icon: Fingerprint, title: "Fingerprinted", text: "Every file is hashed before it leaves your browser." },
  { icon: Link2, title: "Anchored", text: "The record is endorsed by two organisations on Hyperledger Fabric." },
  { icon: Lock, title: "Private", text: "Optional AES-256 encryption. Passwords are never stored." },
];

export default function LoginPage() {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const get = (name: string) => String(form.get(name) ?? "");
    setError("");
    setBusy(true);
    try {
      if (creating) {
        if (get("password") !== get("confirm")) throw new Error("Passwords don't match");
        await register(get("email"), get("password"));
        setCreating(false); // the account exists now; a retry should sign in
      }
      await signIn(get("email"), get("password"), get("pin"));
      router.replace("/");
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <section className="hidden flex-col justify-between bg-night p-12 text-white lg:flex">
        <Logo />
        <div>
          <h1 className="max-w-md text-4xl font-semibold leading-tight tracking-tight">
            Evidence that can prove it hasn&apos;t changed.
          </h1>
          <ul className="mt-10 space-y-6">
            {points.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <Icon className="mt-0.5 shrink-0 text-emerald-300" size={20} />
                <div>
                  <p className="font-medium">{title}</p>
                  <p className="text-sm text-white/60">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-white/40">Chain of custody for digital evidence</p>
      </section>

      <section className="flex items-center justify-center p-6">
        <form onSubmit={submit} className="w-full max-w-sm space-y-4">
          <div className="lg:hidden">
            <Logo />
          </div>
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">{creating ? "Create account" : "Sign in"}</h2>
            <p className="mt-1 text-sm text-muted">
              {creating ? "Accounts are stored in this browser." : "Use your case-management account."}
            </p>
          </div>

          <Field label="Email">
            <input name="email" type="email" required autoComplete="email" className="input" />
          </Field>
          <Field label="Password">
            <input
              name="password"
              type="password"
              required
              autoComplete={creating ? "new-password" : "current-password"}
              className="input"
            />
          </Field>
          {creating && (
            <Field label="Confirm password">
              <input name="confirm" type="password" required autoComplete="new-password" className="input" />
            </Field>
          )}
          <Field label="Admin PIN (optional)">
            <input name="pin" type="password" autoComplete="off" className="input" />
          </Field>

          {error && (
            <p role="alert" className="rounded-lg bg-bad-soft px-3 py-2 text-sm text-bad">
              {error}
            </p>
          )}

          <button disabled={busy} className="btn btn-primary w-full">
            {creating ? "Create account" : "Sign in"}
          </button>
          <button
            type="button"
            className="w-full text-sm text-muted hover:text-ink"
            onClick={() => {
              setCreating(!creating);
              setError("");
            }}
          >
            {creating ? "Already have an account? Sign in" : "New here? Create an account"}
          </button>
        </form>
      </section>
    </div>
  );
}
