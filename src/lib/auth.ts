// src/lib/auth.ts

export function getAdminEmails(): string[] {
  const raw = (import.meta.env.VITE_ADMIN_EMAILS ?? "").toString()

  return raw
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
}

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false
  return getAdminEmails().includes(email.trim().toLowerCase())
}
