import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth-shell";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = { title: "Create account" };

export default function RegisterPage() {
  return (
    <AuthShell mode="register" title="Create your account" subtitle="Free sandbox access. No card or documents needed to start.">
      <Suspense>
        <RegisterForm />
      </Suspense>
    </AuthShell>
  );
}
