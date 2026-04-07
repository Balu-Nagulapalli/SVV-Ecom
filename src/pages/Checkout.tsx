import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { supabase } from "@/lib/supabase"
import { useCart } from "@/contexts/CartContext"
import { useLanguage } from "@/contexts/LanguageContext"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { toast } from "sonner"

type PlaceOrderRow = {
  id: string
  order_code: string | null
}

type ProfileRow = {
  email: string | null
  auth_method: string | null
  notification_email: string | null
  phone: string | null
}

declare global {
  interface Window {
    Razorpay?: any
  }
}

/** ✅ Razorpay fee charged to customer (FAST option: no DB changes) */
const RZ_FEE_RATE = 0.0236 // 2% + 18% GST = 2.36%

function round2(n: number) {
  return Math.round(n * 100) / 100
}

function computeRazorpayFinal(total: number) {
  const fee = round2(total * RZ_FEE_RATE)
  const finalTotal = round2(total + fee)
  return { fee, finalTotal }
}

function debugLog(...args: unknown[]) {
  void args
}

function getFriendlyCheckoutError(raw: unknown, mode: "cod" | "razorpay") {
  const msg = String(raw ?? "").toLowerCase()

  if (msg.includes("orders_user_id_fkey") || msg.includes("guest user provisioning failed")) {
    return "Guest checkout is temporarily unavailable. Please try again in a moment."
  }
  if (msg.includes("failed to fetch") || msg.includes("network") || msg.includes("abort")) {
    return "Network issue while processing your order. Please check internet and retry."
  }
  if (msg.includes("missing vite_supabase") || msg.includes("missing vite_supabase_anon_key")) {
    return "Checkout setup is incomplete. Please contact support."
  }
  if (mode === "razorpay" && msg.includes("not authenticated")) {
    return "Online payment is temporarily unavailable for guest checkout. Please try COD or login."
  }
  if (mode === "cod" && msg.includes("not authenticated")) {
    return "Unable to place COD order right now. Please try again shortly."
  }

  return String(raw ?? "").trim() || "Something went wrong. Please try again."
}

async function fetchWithTimeout(input: RequestInfo | URL, init: RequestInit = {}, timeoutMs = 15000) {
  const controller = new AbortController()
  const t = window.setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(input, { ...init, signal: controller.signal })
  } finally {
    window.clearTimeout(t)
  }
}

export default function Checkout() {
  const { items, totalPrice, clearCart } = useCart()
  const { t } = useLanguage()
  const navigate = useNavigate()

  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [emailLocked, setEmailLocked] = useState(false)

  const [phone, setPhone] = useState("")
  const [address, setAddress] = useState("")
  const [loading, setLoading] = useState(false)
  const [codLoading, setCodLoading] = useState(false)
  const [razorpayLoading, setRazorpayLoading] = useState(false)
  const [locating, setLocating] = useState(false)
  const [mapsUrl, setMapsUrl] = useState<string | null>(null)
  
  // Coupon state
  const [couponCode, setCouponCode] = useState("")
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string
    discount_type: "percentage" | "fixed"
    discount_value: number
    discount_amount: number
  } | null>(null)
  const [validatingCoupon, setValidatingCoupon] = useState(false)
  const [couponError, setCouponError] = useState("")

  useEffect(() => {
    const loadCheckoutContact = async (sessionUser: any) => {
      if (!sessionUser) {
        setEmail("")
        setEmailLocked(false)
        setPhone("")
        return
      }

      const authEmail = sessionUser.email ?? ""

      const { data: profile } = await supabase
        .from("profiles")
        .select("email, auth_method, notification_email, phone")
        .eq("id", sessionUser.id)
        .maybeSingle<ProfileRow>()

      let customerEmail = authEmail

      // For phone auth, use notification email if available
      if (profile?.auth_method === "phone") {
        customerEmail = profile?.notification_email ?? ""
      } else if (profile?.email && !authEmail?.endsWith("@phone.svv")) {
        // For other auth methods (google, etc), prefer profile email if available and not internal
        customerEmail = profile.email
      }

      // Fallback to auth email for google and other oauth methods
      if (!customerEmail && authEmail && !authEmail.endsWith("@phone.svv")) {
        customerEmail = authEmail
      }

      setEmail(customerEmail)
      setEmailLocked(Boolean(customerEmail))

      if (profile?.phone) {
        setPhone(profile.phone)
      }
    }

    const init = async () => {
      const { data } = await supabase.auth.getSession()
      await loadCheckoutContact(data.session?.user ?? null)
    }

    init()

    const { data: sub } = supabase.auth.onAuthStateChange(async (_event, session) => {
      await loadCheckoutContact(session?.user ?? null)
    })

    return () => sub.subscription.unsubscribe()
  }, [])

  const validateCommon = () => {
    if (!name.trim()) return "Name is required"
    if (!phone.trim()) return "Phone is required"
    if (!address.trim()) return "Address is required"
    if (!items.length) return "Cart is empty"

    const phoneClean = phone.trim()
    if (phoneClean.length !== 10) return "Enter a valid 10-digit phone number"

    return null
  }

  const applyCoupon = async () => {
    if (!couponCode.trim()) {
      setAppliedCoupon(null)
      return
    }

    setValidatingCoupon(true)
    try {
      const baseTotal = Number(totalPrice)
      const code = couponCode.trim().toUpperCase()
      console.log("Applying coupon:", code, "Order total:", baseTotal)
      
      // Use REST API directly instead of JS client
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
      const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY
      
      if (!supabaseUrl || !anonKey) {
        throw new Error("Supabase config missing")
      }

      const response = await fetch(
        `${supabaseUrl}/rest/v1/coupons?code=eq.${code}&select=*`,
        {
          method: 'GET',
          headers: {
            'apikey': anonKey,
            'Authorization': `Bearer ${anonKey}`,
            'Content-Type': 'application/json',
          },
        }
      )

      console.log("Response status:", response.status)
      const coupons = await response.json()
      console.log("Coupon query result:", { coupons, status: response.status })

      if (!response.ok || !coupons || coupons.length === 0) {
        setCouponError("Coupon code not found")
        setAppliedCoupon(null)
        setValidatingCoupon(false)
        return
      }

      const coupon = coupons[0]
      console.log("Found coupon:", coupon)

      if (coupon.is_active === false) {
        setCouponError("Coupon is inactive")
        setAppliedCoupon(null)
        setValidatingCoupon(false)
        return
      }

      // Check if coupon is valid
      const now = new Date()
      const validFrom = new Date(coupon.valid_from)
      const validUntil = new Date(coupon.valid_until)

      console.log("Date check:", { now, validFrom, validUntil })

      if (now < validFrom || now > validUntil) {
        setCouponError("Coupon has expired or is not valid yet")
        setAppliedCoupon(null)
        setValidatingCoupon(false)
        return
      }

      // Check max uses
      if (coupon.max_uses && coupon.uses_count >= coupon.max_uses) {
        setCouponError("Coupon usage limit reached")
        setAppliedCoupon(null)
        setValidatingCoupon(false)
        return
      }

      // Check minimum order value
      if (baseTotal < coupon.min_order_value) {
        setCouponError(`Minimum order value of ₹${coupon.min_order_value} required`)
        setAppliedCoupon(null)
        setValidatingCoupon(false)
        return
      }

      // Calculate discount
      let discountAmount = 0
      if (coupon.discount_type === "percentage") {
        discountAmount = round2((baseTotal * coupon.discount_value) / 100)
      } else {
        discountAmount = round2(coupon.discount_value)
      }

      // Cap discount to order total
      discountAmount = Math.min(discountAmount, baseTotal)

      setAppliedCoupon({
        code: coupon.code,
        discount_type: coupon.discount_type,
        discount_value: coupon.discount_value,
        discount_amount: discountAmount,
      })

      console.log("Coupon applied successfully:", { code, discountAmount })
      setCouponError("")
      toast.success(`Coupon applied! Discount: ₹${discountAmount.toFixed(2)}`)
      setValidatingCoupon(false)
    } catch (e: any) {
      console.error("Coupon error:", e)
      toast.error("Coupon error: " + (e?.message || "Unknown error"))
      setAppliedCoupon(null)
      setValidatingCoupon(false)
    }
  }

  const removeCoupon = () => {
    setCouponCode("")
    setAppliedCoupon(null)
    setCouponError("")
  }

  const loadRazorpayScript = async () => {
    if (window.Razorpay) return true
    return await new Promise<boolean>((resolve) => {
      const s = document.createElement("script")
      s.src = "https://checkout.razorpay.com/v1/checkout.js"
      s.onload = () => resolve(true)
      s.onerror = () => resolve(false)
      document.body.appendChild(s)
    })
  }

  const getCurrentPosition = () =>
    new Promise<GeolocationPosition>((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("Geolocation is not supported on this device/browser"))
        return
      }

      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      })
    })

  const handleUseCurrentLocation = async () => {
    setLocating(true)
    try {
      const pos = await getCurrentPosition()
      const lat = pos.coords.latitude
      const lon = pos.coords.longitude
      setMapsUrl(`https://www.google.com/maps?q=${encodeURIComponent(`${lat},${lon}`)}`)

      const r = await fetchWithTimeout(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`,
        { method: "GET" },
        15000
      )

      if (!r.ok) {
        throw new Error("Failed to fetch address from your location")
      }

      const geo = await r.json().catch(() => ({}))
      const displayAddress = String(geo?.display_name ?? "").trim()

      if (displayAddress) {
        setAddress(displayAddress)
      } else {
        setAddress(`Latitude: ${lat.toFixed(6)}, Longitude: ${lon.toFixed(6)}`)
      }

      toast.success("Shipping address filled from your current location")
    } catch (e: any) {
      const code = Number(e?.code ?? 0)
      if (code === 1) {
        toast.error("Location permission denied. Please allow location access.")
      } else if (code === 2) {
        toast.error("Unable to detect your location. Please try again.")
      } else if (code === 3) {
        toast.error("Location request timed out. Please try again.")
      } else {
        toast.error(e?.message ?? "Could not fetch your current location")
      }
    } finally {
      setLocating(false)
    }
  }

  // Use an existing access token when available; guest flow works without it.
  const ensureCheckoutAccessToken = async () => {
    const { data: sess } = await supabase.auth.getSession()
    return sess.session?.access_token ?? null
  }

  // ✅ trigger order-confirmation email (customer + admin)
  const fireOrderEmail = async (orderId: string) => {
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
    const hookSecret = import.meta.env.VITE_ORDER_HOOK_SECRET

    if (!supabaseUrl || !hookSecret) {
      return
    }

    try {
      await fetchWithTimeout(`${supabaseUrl}/functions/v1/order-confirmation`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-hook-secret": hookSecret,
        },
        body: JSON.stringify({ order_id: orderId, event: "confirmed" }),
      }, 8000)
    } catch (e) {
      void e
    }
  }

  const handleCOD = async () => {
    const err = validateCommon()
    if (err) return toast.error(err)

    setCodLoading(true)
    try {
      const accessToken = await ensureCheckoutAccessToken()

      // ✅ IMPORTANT: send product_id + size (not cart-line id)
      const payloadItems = items.map((it: any) => ({
        product_id: it.product_id ?? it.id,
        quantity: it.quantity,
        size: it.selected_size ?? null,
      }))

      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
      const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

      const { data, error } = await supabase.rpc("place_order", {
        p_customer_name: name.trim(),
        p_customer_email: email.trim(),
        p_customer_phone: phone.trim(),
        p_shipping_address: { address: address.trim() },
        p_payment_id: "COD",
        p_items: payloadItems,
        p_coupon_code: appliedCoupon?.code || null,
      })

      debugLog("place_order RPC response:", { data, error })

      let row = (Array.isArray(data) ? data[0] : data) as PlaceOrderRow | null

      if (error) {
        const msg = String(error?.message ?? "").toLowerCase()
        debugLog("place_order error:", error)

        // Guest fallback: place COD via Edge Function using service role backend path.
        if (msg.includes("not authenticated")) {
          if (!supabaseUrl || !anonKey) {
            throw new Error("Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in .env.local")
          }

          const codRes = await fetchWithTimeout(`${supabaseUrl}/functions/v1/razorpay-pay`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              apikey: anonKey,
              ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
            },
            body: JSON.stringify({
              mode: "cod",
              customer_name: name.trim(),
              customer_email: email.trim(),
              customer_phone: phone.trim(),
              shipping_address: { address: address.trim() },
              items: payloadItems,
              coupon_code: appliedCoupon?.code || null,
            }),
          })

          const codJson = await codRes.json().catch(() => ({}))
          if (!codRes.ok) {
            throw new Error(codJson?.error ?? "Failed to place COD order")
          }

          row = codJson as PlaceOrderRow
        } else {
          throw error
        }
      }

      const orderId = row?.id
      const orderCode = row?.order_code ?? ""

      if (!orderId) throw new Error("Order ID not returned")

      // ✅ send email
      void fireOrderEmail(orderId)

      clearCart()
      toast.success(`Order placed ✅ ${orderCode ? `(${orderCode})` : ""}`)
      navigate(`/order-success/${orderId}`, { state: { orderCode, canViewOrders: Boolean(accessToken), orderData: { id: orderId, order_code: orderCode, customer_phone: phone, total_amount: totalPrice, status: "pending" } } })
    } catch (err: any) {
      debugLog("COD checkout error:", err)
      const msg = String(err?.message ?? "").toLowerCase()

      if (msg.includes("not authenticated")) {
        toast.error(getFriendlyCheckoutError(err?.message, "cod"))
        return
      }
      if (msg.includes("cart is empty")) return toast.error("Your cart is empty.")
      if (msg.includes("insufficient stock"))
        return toast.error("Some items are out of stock. Please reduce quantity and try again.")
      if (msg.includes("product not found"))
        return toast.error("Some products are no longer available. Please refresh your cart.")

      toast.error(getFriendlyCheckoutError(err?.message, "cod"))
    } finally {
      setCodLoading(false)
    }
  }

  const handleRazorpay = async () => {
    const err = validateCommon()
    if (err) return toast.error(err)

    setRazorpayLoading(true)
    try {
      const accessToken = await ensureCheckoutAccessToken()

      const ok = await loadRazorpayScript()
      if (!ok) {
        toast.error("Failed to load Razorpay. Check internet and try again.")
        return
      }

      // ✅ IMPORTANT: send product_id + size (not cart-line id)
      const payloadItems = items.map((it: any) => ({
        product_id: it.product_id ?? it.id,
        quantity: it.quantity,
        size: it.selected_size ?? null,
      }))

      // ✅ charge fee to customer
      const baseTotal = Number(totalPrice) // ₹
      const discountAmount = appliedCoupon?.discount_amount || 0
      const totalAfterCoupon = round2(baseTotal - discountAmount)
      const { finalTotal } = computeRazorpayFinal(totalAfterCoupon)
      const amountPaise = Math.round(finalTotal * 100)

      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
      const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

      if (!supabaseUrl || !anonKey) {
        throw new Error("Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in .env.local")
      }

      // 1) Create Razorpay order (Edge Function)
      const createRes = await fetchWithTimeout(`${supabaseUrl}/functions/v1/razorpay-pay`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: anonKey,
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify({
          mode: "create",
          amount_paise: amountPaise,
        }),
      })

      const createJson = await createRes.json().catch(() => ({}))
      if (!createRes.ok) {
        throw new Error(createJson?.error ?? "Failed to create payment order")
      }

      const { key_id, order_id } = createJson
      if (!key_id || !order_id) throw new Error("Razorpay order not returned from server")

      const phoneClean = phone.trim()

      // 2) Open Razorpay checkout
      const rzp = new window.Razorpay({
        key: key_id,
        amount: amountPaise,
        currency: "INR",
        name: "SVVF Fancy Stores",
        description: "Order Payment",
        order_id,
        prefill: {
          name: name.trim(),
          email: email.trim(),
          contact: phoneClean,
        },
        notes: {
          address: address.trim(),
        },
        handler: async (response: any) => {
          try {
            // 3) Verify + place PAID order (Edge Function)
            const verifyRes = await fetchWithTimeout(`${supabaseUrl}/functions/v1/razorpay-pay`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                apikey: anonKey,
                ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
              },
              body: JSON.stringify({
                mode: "verify",
                razorpay_order_id: response?.razorpay_order_id,
                razorpay_payment_id: response?.razorpay_payment_id,
                razorpay_signature: response?.razorpay_signature,

                customer_name: name.trim(),
                customer_email: email.trim(),
                customer_phone: phoneClean,
                shipping_address: { address: address.trim() },

                items: payloadItems,
              }),
            })

            const verifyJson = await verifyRes.json().catch(() => ({}))
            if (!verifyRes.ok) {
              throw new Error(verifyJson?.error ?? "Payment verify failed")
            }

            const orderId = verifyJson?.id
            const orderCode = verifyJson?.order_code ?? ""

            if (!orderId) throw new Error("Order ID not returned")

            // ✅ send email
            void fireOrderEmail(orderId)

            clearCart()
            toast.success(`Payment successful ✅ ${orderCode ? `(${orderCode})` : ""}`)
            navigate(`/order-success/${orderId}`, { state: { orderCode, canViewOrders: Boolean(accessToken), orderData: { id: orderId, order_code: orderCode, customer_phone: phone, total_amount: totalPrice, status: "pending" } } })
          } catch (e: any) {
            debugLog("Razorpay verify error:", e)
            toast.error(getFriendlyCheckoutError(e?.message, "razorpay"))
          } finally {
            setRazorpayLoading(false)
          }
        },
        modal: {
          ondismiss: () => setRazorpayLoading(false),
        },
      })

      rzp.open()
    } catch (e: any) {
      debugLog("Razorpay checkout error:", e)
      toast.error(getFriendlyCheckoutError(e?.message, "razorpay"))
      setRazorpayLoading(false)
    }
  }

  const baseTotal = Number(totalPrice)
  const discountAmount = appliedCoupon?.discount_amount || 0
  const totalAfterDiscount = round2(baseTotal - discountAmount)
  const { fee, finalTotal } = computeRazorpayFinal(totalAfterDiscount)

  return (
    <div className="section-padding">
      <div className="container-custom max-w-3xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle>Checkout</CardTitle>
          </CardHeader>

          <CardContent className="space-y-4">
            <div>
              <label className="block mb-1 font-medium">Name <span className="text-red-500">*</span></label>
              <input
                className="w-full border p-2 rounded"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your name"
              />
            </div>

            <div>
              <label className="block mb-1 font-medium">Email <span className="text-red-500">*</span></label>
              <input
                className="w-full border p-2 rounded"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                disabled={emailLocked}
              />
              {emailLocked && (
                <p className="text-xs text-muted-foreground mt-1">Email auto-filled from your login.</p>
              )}
            </div>

            <div>
              <label className="block mb-1 font-medium">Phone <span className="text-red-500">*</span></label>
              <input
                className="w-full border p-2 rounded"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Enter phone number"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label className="font-medium">Shipping Address <span className="text-red-500">*</span></label>
                <Button type="button" variant="outline" onClick={handleUseCurrentLocation} disabled={locating || loading}>
                  {locating ? "Locating..." : "Use Current Location"}
                </Button>
              </div>
              <textarea
                className="w-full border p-2 rounded"
                rows={3}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Enter delivery address"
              />
              {mapsUrl && (
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-block text-sm font-medium text-primary hover:underline"
                >
                  Open in Google Maps
                </a>
              )}
            </div>

            {/* Coupon Section */}
            <div className="border-t pt-4">
              <h3 className="font-bold mb-2">Promo Code</h3>
              <div className="flex gap-2">
                <input
                  type="text"
                  className="flex-1 border p-2 rounded"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  placeholder="Enter coupon code"
                  disabled={validatingCoupon || !!appliedCoupon}
                  onKeyPress={(e) => {
                    if (e.key === "Enter" && !appliedCoupon) {
                      applyCoupon()
                    }
                  }}
                />
                {!appliedCoupon ? (
                  <Button
                    type="button"
                    onClick={applyCoupon}
                    disabled={validatingCoupon || !couponCode.trim()}
                    variant="outline"
                  >
                    {validatingCoupon ? "Checking..." : "Apply"}
                  </Button>
                ) : (
                  <Button
                    type="button"
                    onClick={removeCoupon}
                    variant="destructive"
                  >
                    Remove
                  </Button>
                )}
              </div>
              {appliedCoupon && (
                <p className="text-sm text-green-600 mt-2">
                  ✓ Coupon {appliedCoupon.code} applied! Saving ₹{appliedCoupon.discount_amount.toFixed(2)}
                </p>
              )}
              {couponError && !appliedCoupon && (
                <p className="text-sm text-red-600 mt-2">
                  ✗ {couponError}
                </p>
              )}
            </div>

            <div className="border-t pt-4">
              <h3 className="font-bold mb-2">Order Summary</h3>

              {items.map((item: any) => (
                <div key={item.id} className="flex justify-between text-sm mb-1">
                  <span>
                    {item.name}
                    {item.selected_size ? ` (${item.selected_size})` : ""} × {item.quantity}
                  </span>
                  <span>₹{(item.price * item.quantity).toFixed(2)}</span>
                </div>
              ))}

              <div className="flex justify-between font-bold mt-2 text-lg">
                <span>Subtotal</span>
                <span>₹{baseTotal.toFixed(2)}</span>
              </div>

              {appliedCoupon && (
                <div className="flex justify-between text-green-600 font-semibold">
                  <span>Discount ({appliedCoupon.code})</span>
                  <span>-₹{discountAmount.toFixed(2)}</span>
                </div>
              )}

              <div className="flex justify-between font-bold mt-2 text-lg border-t pt-2">
                <span>{appliedCoupon ? "After Discount" : "Total"}</span>
                <span>₹{totalAfterDiscount.toFixed(2)}</span>
              </div>

              <div className="mt-2 space-y-1 text-sm">
                <div className="flex justify-between">
                  <span>Gateway Fee (Razorpay)</span>
                  <span>₹{fee.toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-bold">
                  <span>Final Total (Online)</span>
                  <span>₹{finalTotal.toFixed(2)}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <Button type="button" onClick={handleCOD} disabled={codLoading} className="w-full">
                {codLoading ? "Processing..." : "Place Order (COD)"}
              </Button>

              <Button type="button" onClick={handleRazorpay} disabled={razorpayLoading} className="w-full">
                {razorpayLoading ? "Processing..." : "Pay Online (Razorpay)"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}