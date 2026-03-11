import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { supabase } from "@/lib/supabase"
import { useCart } from "@/contexts/CartContext"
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

export default function Checkout() {
  const { items, totalPrice, clearCart } = useCart()
  const navigate = useNavigate()

  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [emailLocked, setEmailLocked] = useState(false)

  const [phone, setPhone] = useState("")
  const [address, setAddress] = useState("")
  const [loading, setLoading] = useState(false)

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

      let customerEmail =
        profile?.auth_method === "phone"
          ? profile?.notification_email ?? ""
          : profile?.email ?? authEmail

      // Hide internal auth email like 9949xxxx@phone.svv from checkout UI
      if (customerEmail?.endsWith("@phone.svv")) {
        customerEmail = ""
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
    if (phoneClean.length < 7 || phoneClean.length > 20) return "Enter a valid phone number"

    return null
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

  // ✅ trigger order-confirmation email (customer + admin)
  const fireOrderEmail = async (orderId: string) => {
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
    const hookSecret = import.meta.env.VITE_ORDER_HOOK_SECRET

    if (!supabaseUrl || !hookSecret) {
      console.warn("Missing VITE_SUPABASE_URL or VITE_ORDER_HOOK_SECRET")
      return
    }

    try {
      await fetch(`${supabaseUrl}/functions/v1/order-confirmation`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-hook-secret": hookSecret,
        },
        body: JSON.stringify({ order_id: orderId, event: "confirmed" }),
      })
    } catch (e) {
      console.warn("Order email failed:", e)
    }
  }

  const handleCOD = async () => {
    const err = validateCommon()
    if (err) return toast.error(err)

    setLoading(true)
    try {
      const { data: sess } = await supabase.auth.getSession()
      if (!sess.session) {
        toast.error("Please login to place order")
        navigate("/auth")
        return
      }

      // ✅ IMPORTANT: send product_id + size (not cart-line id)
      const payloadItems = items.map((it: any) => ({
        product_id: it.product_id ?? it.id,
        quantity: it.quantity,
        size: it.selected_size ?? null,
      }))

      const { data, error } = await supabase.rpc("place_order", {
        p_customer_name: name.trim(),
        p_customer_phone: phone.trim(),
        p_shipping_address: { address: address.trim() },
        p_payment_id: "COD",
        p_items: payloadItems,
      })

      if (error) throw error

      const row = (Array.isArray(data) ? data[0] : data) as PlaceOrderRow | null
      const orderId = row?.id
      const orderCode = row?.order_code ?? ""

      if (!orderId) throw new Error("Order ID not returned")

      // ✅ send email
      await fireOrderEmail(orderId)

      clearCart()
      toast.success(`Order placed ✅ ${orderCode ? `(${orderCode})` : ""}`)
      navigate(`/order-success/${orderId}`, { state: { orderCode } })
    } catch (err: any) {
      console.error(err)
      const msg = String(err?.message ?? "").toLowerCase()

      if (msg.includes("not authenticated")) {
        toast.error("Session expired. Please login again.")
        navigate("/auth")
        return
      }
      if (msg.includes("cart is empty")) return toast.error("Your cart is empty.")
      if (msg.includes("insufficient stock"))
        return toast.error("Some items are out of stock. Please reduce quantity and try again.")
      if (msg.includes("product not found"))
        return toast.error("Some products are no longer available. Please refresh your cart.")

      toast.error(err?.message ?? "Failed to place order")
    } finally {
      setLoading(false)
    }
  }

  const handleRazorpay = async () => {
    const err = validateCommon()
    if (err) return toast.error(err)

    setLoading(true)
    try {
      const { data: sess } = await supabase.auth.getSession()
      const accessToken = sess.session?.access_token

      if (!accessToken) {
        toast.error("Please login to pay online")
        navigate("/auth")
        return
      }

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
      const { finalTotal } = computeRazorpayFinal(baseTotal)
      const amountPaise = Math.round(finalTotal * 100)

      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
      const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

      if (!supabaseUrl || !anonKey) {
        throw new Error("Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in .env.local")
      }

      // 1) Create Razorpay order (Edge Function)
      const createRes = await fetch(`${supabaseUrl}/functions/v1/razorpay-pay`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: anonKey,
          Authorization: `Bearer ${accessToken}`,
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
            const verifyRes = await fetch(`${supabaseUrl}/functions/v1/razorpay-pay`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${accessToken}`,
                apikey: anonKey,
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
            await fireOrderEmail(orderId)

            clearCart()
            toast.success(`Payment successful ✅ ${orderCode ? `(${orderCode})` : ""}`)
            navigate(`/order-success/${orderId}`, { state: { orderCode } })
          } catch (e: any) {
            console.error(e)
            toast.error(e?.message ?? "Payment captured but order failed. Contact support.")
          } finally {
            setLoading(false)
          }
        },
        modal: {
          ondismiss: () => setLoading(false),
        },
      })

      rzp.open()
    } catch (e: any) {
      console.error(e)
      toast.error(e?.message ?? "Online payment failed")
      setLoading(false)
    }
  }

  const baseTotal = Number(totalPrice)
  const { fee, finalTotal } = computeRazorpayFinal(baseTotal)

  return (
    <div className="section-padding">
      <div className="container-custom max-w-3xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle>Checkout</CardTitle>
          </CardHeader>

          <CardContent className="space-y-4">
            <div>
              <label className="block mb-1 font-medium">Name</label>
              <input
                className="w-full border p-2 rounded"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your name"
              />
            </div>

            <div>
              <label className="block mb-1 font-medium">Email</label>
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
              <label className="block mb-1 font-medium">Phone</label>
              <input
                className="w-full border p-2 rounded"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Enter phone number"
              />
            </div>

            <div>
              <label className="block mb-1 font-medium">Shipping Address</label>
              <textarea
                className="w-full border p-2 rounded"
                rows={3}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Enter delivery address"
              />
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
                <span>Total</span>
                <span>₹{baseTotal.toFixed(2)}</span>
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
              <Button type="button" onClick={handleCOD} disabled={loading} className="w-full">
                {loading ? "Processing..." : "Place Order (COD)"}
              </Button>

              <Button type="button" onClick={handleRazorpay} disabled={loading} className="w-full">
                {loading ? "Processing..." : "Pay Online (Razorpay)"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}