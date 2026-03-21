import { supabase } from "@/lib/supabase"

const PRODUCT_IMAGE_BUCKET = "product-images"

function isAbsoluteUrl(value: string) {
  return /^https?:\/\//i.test(value) || /^data:/i.test(value) || /^blob:/i.test(value)
}

function appendVersion(url: string, version?: string | null) {
  if (!version) return url

  const trimmed = version.trim()
  if (!trimmed) return url

  try {
    const parsed = new URL(url)
    if (!parsed.searchParams.has("v")) {
      parsed.searchParams.set("v", trimmed)
    }
    return parsed.toString()
  } catch {
    // Keep original URL if browser URL parsing fails on malformed value.
    return url
  }
}

function normalizeBucketPath(rawPath: string) {
  let path = rawPath.trim().replace(/^\/+/, "")

  if (path.toLowerCase().startsWith(`${PRODUCT_IMAGE_BUCKET.toLowerCase()}/`)) {
    path = path.slice(PRODUCT_IMAGE_BUCKET.length + 1)
  }

  return path
}

export function resolveProductImageUrl(rawValue?: string | null, updatedAt?: string | null) {
  const input = rawValue?.trim() ?? ""
  if (!input) return ""

  const version = updatedAt?.trim() ?? ""

  if (isAbsoluteUrl(input)) {
    return appendVersion(input, version)
  }

  const path = normalizeBucketPath(input)
  if (!path) return ""

  const url = supabase.storage.from(PRODUCT_IMAGE_BUCKET).getPublicUrl(path).data.publicUrl
  return appendVersion(url, version)
}

export function normalizeProductImageInput(rawValue?: string | null) {
  const input = rawValue?.trim() ?? ""
  if (!input) return ""

  if (isAbsoluteUrl(input)) return input

  const path = normalizeBucketPath(input)
  if (!path) return ""

  return supabase.storage.from(PRODUCT_IMAGE_BUCKET).getPublicUrl(path).data.publicUrl
}
