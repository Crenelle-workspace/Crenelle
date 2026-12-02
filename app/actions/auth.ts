"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { signupSchema, loginSchema, formatAuthError } from "@/lib/validations/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { recordTermsAcceptance } from "@/lib/consent";
import { checkRateLimitAsync } from "@/lib/rate-limit";
import * as Sentry from "@sentry/nextjs";

// The trusted app origin used as the base for auth redirect URLs.
// Never derived from request headers (open-redirect / host-header poisoning).
const APP_ORIGIN = process.env.NEXT_PUBLIC_APP_URL ?? "https://crenelle.org";

export async function login(formData: FormData) {
  const supabase = await createClient();

  // Server-side validation
  const data = Object.fromEntries(formData.entries());
  const result = loginSchema.safeParse(data);

  if (!result.success) {
    const error = formatAuthError(result.error.issues[0]?.message || "VALIDATION_FAILED");
    return { error };
  }

  const loginLimit = await checkRateLimitAsync({
    key: `auth_login:${result.data.email.trim().toLowerCase()}`,
    limit: 10,
    windowMs: 15 * 60 * 1000,
  });
  if (!loginLimit.allowed) {
    return { error: "Too many sign-in attempts. Please wait a few minutes and try again." };
  }

  const { error } = await supabase.auth.signInWithPassword({
    email: result.data.email,
    password: result.data.password,
  });

  if (error) {
    if (error.message?.toLowerCase().includes("email not confirmed")) {
      return {
        error: "Please check your inbox and confirm your email before signing in.",
        unconfirmedEmail: result.data.email,
      };
    }
    // Generic message: never reveal whether it was the email or the password
    // that was wrong (that difference is an account-enumeration oracle).
    return { error: "Invalid email or password." };
  }

  revalidatePath("/", "layout");
  redirect("/home");
}

export async function signup(formData: FormData) {
  const supabase = await createClient();

  // Server-side validation
  const data = Object.fromEntries(formData.entries());
  const result = signupSchema.safeParse(data);

  if (!result.success) {
    const error = formatAuthError(result.error.issues[0]?.message || "VALIDATION_FAILED");
    return { error };
  }

  // Consent is enforced here as well as in the UI.
  if (formData.get("terms") !== "on") {
    return {
      error:
        "Please accept the Terms & Conditions and Privacy Policy to create an account.",
    };
  }

  const signupLimit = await checkRateLimitAsync({
    key: `auth_signup:${result.data.email.trim().toLowerCase()}`,
    limit: 5,
    windowMs: 15 * 60 * 1000,
  });
  if (!signupLimit.allowed) {
    return { error: "Too many sign-up attempts. Please wait a few minutes and try again." };
  }

  const { data: signUpData, error } = await supabase.auth.signUp({
    email: result.data.email,
    password: result.data.password,
    options: {
      emailRedirectTo: `${APP_ORIGIN}/auth/callback`,
    },
  });

  if (error) {
    return {
      error:
        "We couldn't complete your sign up. If you already have an account, please sign in instead.",
    };
  }

  if (!signUpData?.session) {
    const email = encodeURIComponent(result.data.email);
    redirect(`/signup/check-email?email=${email}`);
  }

  if (signUpData?.user?.id) {
    const consentResult = await recordTermsAcceptance(signUpData.user.id);
    if (!consentResult.success) {
      Sentry.captureMessage('[signup] Failed to record terms acceptance (confirmation-off path)', {
        level: 'error',
        extra: { userId: signUpData.user.id, error: consentResult.error },
      });
    }
  }

  revalidatePath("/", "layout");
  redirect("/home");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login");
}

export async function deleteAccountAction() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Not authenticated" };
  }

  const admin = createAdminClient();
  const { error } = await admin.auth.admin.deleteUser(user.id);

  if (error) {
    return { error: error.message };
  }

  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login");
}

export async function sendPasswordResetEmailAction() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user || !user.email) {
    return { error: "Not authenticated" };
  }

  // Build the reset link from the trusted, server-configured app URL — NEVER
  // from the request Host header, which an attacker can spoof.
  const origin = process.env.NEXT_PUBLIC_APP_URL ?? "https://crenelle.org";

  const { error } = await supabase.auth.resetPasswordForEmail(user.email, {
    redirectTo: `${origin}/auth/callback?next=/settings/account`,
  });

  if (error) {
    return { error: error.message };
  }

  return { success: true };
}

export async function requestPasswordReset(formData: FormData) {
  const rawEmail = String(formData.get("email") ?? "").trim();
  const parsed = z.string().email().safeParse(rawEmail);
  if (!parsed.success) {
    return { error: "Please enter a valid email address." };
  }

  const email = parsed.data.toLowerCase();
  const resetLimit = await checkRateLimitAsync({
    key: `auth_pw_reset:${email}`,
    limit: 3,
    windowMs: 15 * 60 * 1000,
  });
  if (!resetLimit.allowed) {
    return { error: "Too many reset requests. Please wait a few minutes and try again." };
  }

  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${APP_ORIGIN}/auth/callback?next=/reset-password`,
  });

  // Always return success to avoid leaking whether an email has an account.
  return { success: true };
}

export async function resendConfirmationEmail(email: string) {
  const resendLimit = await checkRateLimitAsync({
    key: `auth_resend:${(email ?? "").trim().toLowerCase()}`,
    limit: 3,
    windowMs: 15 * 60 * 1000,
  });
  if (!resendLimit.allowed) {
    return { error: "Too many confirmation email requests. Please wait before trying again." };
  }
  const supabase = await createClient();

  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: {
      emailRedirectTo: `${APP_ORIGIN}/auth/callback`,
    },
  });

  if (error) {
    return { error: error.message };
  }

  return { success: true };
}
