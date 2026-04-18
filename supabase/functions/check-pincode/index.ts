/// <reference lib="deno.ns" />

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  })
}

function normalizePincode(raw: string) {
  return String(raw ?? "").replace(/[^0-9]/g, "").slice(0, 6)
}

function extractDeliveryRecords(payload: any) {
  return (
    payload?.delivery_codes ??
    payload?.delivery_codes?.data ??
    payload?.data?.delivery_codes ??
    payload?.records ??
    []
  )
}

function pickFirstText(record: any, keys: string[]) {
  for (const key of keys) {
    const value = String(record?.[key] ?? "").trim()
    if (value) return value
  }
  return ""
}

function resolveStateName(codeOrName: string) {
  const value = String(codeOrName ?? "").trim()
  const stateMap: Record<string, string> = {
    AP: "Andhra Pradesh",
    AR: "Arunachal Pradesh",
    AS: "Assam",
    BR: "Bihar",
    CT: "Chhattisgarh",
    GA: "Goa",
    GJ: "Gujarat",
    HR: "Haryana",
    HP: "Himachal Pradesh",
    JH: "Jharkhand",
    KA: "Karnataka",
    KL: "Kerala",
    MP: "Madhya Pradesh",
    MH: "Maharashtra",
    MN: "Manipur",
    ML: "Meghalaya",
    MZ: "Mizoram",
    NL: "Nagaland",
    OD: "Odisha",
    OR: "Odisha",
    PB: "Punjab",
    RJ: "Rajasthan",
    SK: "Sikkim",
    TN: "Tamil Nadu",
    TG: "Telangana",
    TS: "Telangana",
    TR: "Tripura",
    UP: "Uttar Pradesh",
    UT: "Uttarakhand",
    UK: "Uttarakhand",
    WB: "West Bengal",
    AN: "Andaman and Nicobar Islands",
    CH: "Chandigarh",
    DH: "Dadra and Nagar Haveli and Daman and Diu",
    DL: "Delhi",
    JK: "Jammu and Kashmir",
    LA: "Ladakh",
    LD: "Lakshadweep",
    PY: "Puducherry",
  }

  return stateMap[value.toUpperCase()] ?? value
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders })
  }

  try {
    const token = Deno.env.get("DELHIVERY_API_TOKEN") ?? ""
    if (!token) {
      return json({ error: "Missing DELHIVERY_API_TOKEN" }, 500)
    }

    let rawPincode = ""

    if (req.method === "GET") {
      const url = new URL(req.url)
      rawPincode = url.searchParams.get("pincode") ?? ""
    } else if (req.method === "POST") {
      const body = await req.json().catch(() => ({} as any))
      rawPincode = String(body?.pincode ?? "")
    } else {
      return json({ error: "Method not allowed" }, 405)
    }

    const pincode = normalizePincode(rawPincode)

    if (!/^[0-9]{6}$/.test(pincode)) {
      return json({ error: "Valid 6-digit pincode is required" }, 400)
    }

    const url = `https://track.delhivery.com/c/api/pin-codes/json/?filter_codes=${encodeURIComponent(pincode)}`
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Token ${token}`,
        Accept: "application/json",
      },
    })

    const payload = await response.json().catch(() => ({}))
    const records = extractDeliveryRecords(payload)
    const serviceable = Array.isArray(records)
      ? records.some((record: any) => {
          if (!record) return false
          if (record.serviceable === true) return true
          if (record.delivery !== undefined) return Boolean(record.delivery)
          if (record.cod !== undefined) return Boolean(record.cod)
          if (record.prepaid !== undefined) return Boolean(record.prepaid)
          return true
        })
      : false

    const firstRecord = Array.isArray(records) ? records[0] : null
    const postalCode = firstRecord?.postal_code ?? firstRecord
    const city = pickFirstText(postalCode, ["city", "district", "district_name", "taluk", "office_name", "name"])
    const state = resolveStateName(
      pickFirstText(postalCode, ["state", "state_name", "state_name_en", "state_code"]),
    )

    if (!response.ok && !serviceable) {
      return json({ serviceable: false, city, state, error: payload?.error ?? payload?.message ?? "Pincode not serviceable" }, 200)
    }

    return json({ serviceable, city, state, pincode })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error ?? "Server error")
    return json({ serviceable: false, error: message }, 500)
  }
})
