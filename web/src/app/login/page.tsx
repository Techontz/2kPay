import type { Metadata } from "next";
import { AuthShell } from "@/components/auth-shell";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <AuthShell mode="login" title="Welcome back" subtitle="Sign in with the email you registered with.">
      <LoginForm showDemo={process.env.NODE_ENV !== "production"} />
    </AuthShell>
  );
}
