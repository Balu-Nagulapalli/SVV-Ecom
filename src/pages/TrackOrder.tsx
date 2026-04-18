import { FormEvent, useMemo, useState } from "react"
import { useLocation } from "react-router-dom"
import { useLanguage } from "@/contexts/LanguageContext"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

type TrackOrderItem = {
  id: string
  product_name: string | null
  quantity: number
  price: number
  selected_size: string | null
}

type TrackOrderResult = {
  id: string
  order_id?: string | null
  order_code: string | null
  customer_name: string | null
  customer_phone: string | null
  customer_email?: string | null
  status: string | null
  total: number | null
  payment_method: string | null
  payment_id: string | null
  payment_status?: string | null
  courier_name?: string | null
  tracking_id?: string | null
  shipping_status?: string | null
  created_at: string | null
  items: TrackOrderItem[]
}

function normalizePhone(v: string) {
  return v.replace(/[^0-9]/g, "")
}

function normalizeEmail(v: string) {
  return v.trim().toLowerCase()
}

function toTitleCase(v: string) {
  return v.charAt(0).toUpperCase() + v.slice(1).toLowerCase()
}

function getDeliveryStatus(status: string | null) {
  const s = String(status ?? "").toLowerCase()
  if (s === "delivered") return { label: "Delivered", className: "bg-emerald-100 text-emerald-700" }
  if (s === "shipped") return { label: "Shipped", className: "bg-blue-100 text-blue-700" }
  if (s === "cancelled") return { label: "Cancelled", className: "bg-rose-100 text-rose-700" }
  if (s === "paid") return { label: "Processing", className: "bg-amber-100 text-amber-700" }
  if (s === "pending") return { label: "Pending", className: "bg-slate-100 text-slate-700" }
  return { label: toTitleCase(s || "Unknown"), className: "bg-slate-100 text-slate-700" }
}

function getPaymentStatus(status: string | null, paymentMethod: string | null, paymentId: string | null) {
  const s = String(status ?? "").toLowerCase()
  const method = String(paymentMethod ?? "").toUpperCase()
  const pid = String(paymentId ?? "").toUpperCase()

  if (pid === "COD" || method === "COD") {
    if (s === "cancelled") return "Cancelled"
    if (s === "delivered") return "Paid on Delivery"
    return "Pay on Delivery"
  }

  if (s === "paid") return "Paid"
  if (s === "cancelled") return "Cancelled"
  return "Pending"
}

function getPaymentLabel(paymentMethod: string | null, paymentId: string | null) {
  const method = String(paymentMethod ?? "").toUpperCase()
  const pid = String(paymentId ?? "").toUpperCase()
  if (pid === "COD" || method === "COD") return "COD"
  if (!method) return "-"
  return method
}

export default function TrackOrder() {
  const { t } = useLanguage()
  const location = useLocation()
  const initialOrderCode = useMemo(() => {
    const p = new URLSearchParams(location.search)
    return (p.get("orderCode") ?? "").trim()
  }, [location.search])

  const [orderCode, setOrderCode] = useState(initialOrderCode)
  const [contact, setContact] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<TrackOrderResult | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setResult(null)

    const code = orderCode.trim().toUpperCase()
    const typedContact = contact.trim()
    const isEmailInput = typedContact.includes("@")
    const phoneDigits = normalizePhone(typedContact)
    const emailValue = normalizeEmail(typedContact)

    if (!code) {
      setError("Please enter your order number")
      return
    }

    if ((!isEmailInput && phoneDigits.length < 7) || (isEmailInput && !emailValue)) {
      setError("Please enter the phone number or email used during checkout")
      return
    }

    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
    const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

    if (!supabaseUrl || !anonKey) {
      setError("Order tracking is not configured. Please contact support.")
      return
    }

    setLoading(true)
    try {
      const res = await fetch(`${supabaseUrl}/functions/v1/track-order`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: anonKey,
        },
        body: JSON.stringify({
          order_code: code,
          ...(isEmailInput ? { customer_email: emailValue } : { customer_phone: phoneDigits }),
        }),
      })

      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(String(body?.error ?? "Unable to find order"))
        return
      }

      setResult(body as TrackOrderResult)
    } catch {
      setError("Network error while tracking order. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="section-padding">
      <div className="container-custom max-w-3xl mx-auto space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Track Your Order</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block mb-1 font-medium">Order Number</label>
                <input
                  className="w-full border p-2 rounded"
                  value={orderCode}
                  onChange={(e) => setOrderCode(e.target.value)}
                  placeholder="Example: SVVF-000054"
                />
              </div>

              <div>
                <label className="block mb-1 font-medium">Phone Number or Email</label>
                <input
                  className="w-full border p-2 rounded"
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder="Phone or email used while placing order"
                />
              </div>

              <Button type="submit" disabled={loading} className="w-full sm:w-auto">
                {loading ? "Searching..." : "Track Order"}
              </Button>
            </form>

            {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
          </CardContent>
        </Card>

        {result && (
          <Card>
            <CardHeader>
              <CardTitle>Order #{result.order_code ?? result.id.slice(0, 8)}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {(() => {
                const delivery = getDeliveryStatus(result.status)
                const paymentStatus = getPaymentStatus(result.status, result.payment_method, result.payment_id)
                const paymentLabel = getPaymentLabel(result.payment_method, result.payment_id)
                return (
              <div className="flex flex-wrap gap-4 text-sm">
                <p>
                  <b>Delivery Status:</b>{" "}
                  <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${delivery.className}`}>
                    {delivery.label}
                  </span>
                </p>
                <p><b>Payment Status:</b> {paymentStatus}</p>
                <p><b>Payment:</b> {paymentLabel}</p>
                <p><b>Total:</b> Rs {Number(result.total ?? 0).toFixed(2)}</p>
                {result.tracking_id ? <p><b>Tracking ID:</b> {result.tracking_id}</p> : null}
                {result.tracking_id ? (
                  <p>
                    <b>Tracking URL:</b>{" "}
                    <a
                      href={`https://www.delhivery.com/track/package/${encodeURIComponent(result.tracking_id)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary hover:underline"
                    >
                      Open Delhivery Tracking
                    </a>
                  </p>
                ) : null}
                {result.shipping_status ? <p><b>Shipping:</b> {result.shipping_status}</p> : null}
              </div>
                )
              })()}

              <p className="text-sm text-muted-foreground">
                Placed on {result.created_at ? new Date(result.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) : "-"}
              </p>

              <div className="border-t pt-3">
                <p className="font-semibold mb-2">Items</p>
                <div className="space-y-1 text-sm">
                  {result.items.map((it) => (
                    <div key={it.id} className="flex justify-between gap-3">
                      <span>
                        {it.product_name ?? "Product"}
                        {it.selected_size ? ` (Size: ${it.selected_size})` : ""}
                        {` x ${it.quantity}`}
                      </span>
                      <span>Rs {(Number(it.price) * Number(it.quantity)).toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              </div>

            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
