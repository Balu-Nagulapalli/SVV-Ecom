import { createClient } from "@supabase/supabase-js"

const supabaseUrl = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

function getAdminEmails() {
  const raw = (process.env.ADMIN_EMAILS ?? process.env.VITE_ADMIN_EMAILS ?? "").toString()
  return raw
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean)
}

function readBearerToken(req) {
  const raw = req.headers.authorization
  const value = Array.isArray(raw) ? raw[0] : raw
  if (!value || !value.startsWith("Bearer ")) return null
  return value.slice(7).trim()
}

export function ensureApiEnv(res) {
  if (!supabaseUrl || !serviceRoleKey) {
    res.status(500).json({ error: "Server configuration missing" })
    return null
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}

export async function requireAdmin(req, res) {
  const adminClient = ensureApiEnv(res)
  if (!adminClient) return null

  const token = readBearerToken(req)
  if (!token) {
    res.status(401).json({ error: "Unauthorized" })
    return null
  }

  const { data, error } = await adminClient.auth.getUser(token)
  if (error || !data.user) {
    res.status(401).json({ error: "Unauthorized" })
    return null
  }

  const adminEmails = getAdminEmails()
  const email = data.user.email?.toLowerCase() ?? ""

  if (!adminEmails.includes(email)) {
    res.status(403).json({ error: "Forbidden" })
    return null
  }

  return { adminClient, user: data.user }
}
