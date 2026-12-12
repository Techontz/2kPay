"use client";

import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Field, inputClass } from "@/components/ui";
import { ApiFailure, api, session, type User } from "@/lib/api";

export function LoginForm({ showDemo }: { showDemo: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ token: string; user: User }>("/dashboard/login", { method: "POST", body: { email, password, device_name: "web" } });
      session.set(res.token);
      // Staff accounts have no merchant workspace; send them to the admin panel.
      router.push(res.user.is_staff && res.user.organizations.length === 0 ? "/admin" : "/dashboard");
    } catch (err) {
      setError(err instanceof ApiFailure ? err.message : "Could not reach 2kPay. Check your connection.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Email">
        <input className={inputClass} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </Field>
      <Field label="Password">
        <input className={inputClass} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
      </Field>
      {error && <p className="rounded-[10px] bg-bad-soft px-3 py-2.5 text-[13px] text-bad" role="alert">{error}</p>}
      <Button type="submit" className="w-full" size="lg" disabled={busy}>
        {busy ? "Signing in…" : <>Sign in <ArrowRight size={16} /></>}
      </Button>
      {showDemo && (
        <button
          type="button"
          onClick={() => {
            setEmail("demo@2kpay.test");
            setPassword("demo-password-2k");
          }}
          className="w-full rounded-[10px] border border-dashed border-line px-3 py-2.5 text-left text-[13px] text-ink-3 hover:border-ink-4 hover:text-ink-2"
        >
          Local development: fill in the seeded demo account
        </button>
      )}
    </form>
  );
}
