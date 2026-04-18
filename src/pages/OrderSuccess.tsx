import { useEffect, useState } from "react"
import { Link, useLocation, useParams } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { supabase } from "@/lib/supabase"

export default function OrderSuccess() {
  const { orderId } = useParams()
  const location = useLocation()
  const orderCode = (location.state as any)?.orderCode as string | undefined
  const trackingId = (location.state as any)?.trackingId as string | undefined
  const shippingStatus = (location.state as any)?.shippingStatus as string | undefined
  const shipmentWarning = Boolean((location.state as any)?.shipmentWarning)
  const shipmentWarningMessage =
    ((location.state as any)?.shipmentWarningMessage as string | undefined) ??
    "⚠️ Delivery will be processed shortly. Our team will contact you if needed."
  const canViewFromState = Boolean((location.state as any)?.canViewOrders)
  const [hasSession, setHasSession] = useState(false)
  const [smsSent, setSmsSent] = useState(false)

  useEffect(() => {
    let mounted = true

    const load = async () => {
      const { data } = await supabase.auth.getSession()
      if (!mounted) return
      setHasSession(Boolean(data.session))
    }

    load()
    return () => {
      mounted = false
    }
  }, [])

  /* SMS Section - Commented out due to DLT template rejections
  // Test SMS on order completion
  useEffect(() => {
    if (!orderId || smsSent) return

    const sendTestSMS = async () => {
      try {
        // Get order data from location state (already available from checkout)
        const orderData = (location.state as any)?.orderData
        
        if (orderData?.customer_phone) {
          console.log("Testing SMS with order:", orderData)
          
          // Get session token (if available)
          const { data } = await supabase.auth.getSession()
          const token = data.session?.access_token || ""
          
          // Call SMS function
          const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/send-order-sms`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Authorization": `Bearer ${token}`,
            },
            body: JSON.stringify({
              orderId: orderData.id,
              customerPhone: orderData.customer_phone,
              orderCode: orderData.order_code,
              status: "confirmed",
              amount: orderData.total_amount,
            }),
          })

          const result = await response.json()
          console.log("SMS Response:", result)
          setSmsSent(true)
        }
      } catch (error) {
        console.error("SMS Test Error:", error)
      }
    }

    sendTestSMS()
  }, [orderId, smsSent, location.state])
  */

  const canViewOrders = canViewFromState || hasSession

  return (
    <div className="min-h-[70vh] flex items-center justify-center">
      <div className="text-center space-y-4">
        <h1 className="text-3xl font-bold text-green-600">Order Placed Successfully 🎉</h1>

        {orderCode ? (
          <>
            <p>Your Order Code:</p>
            <p className="font-mono text-lg">{orderCode}</p>
          </>
        ) : null}

        {trackingId ? (
          <>
            <p>Your Tracking ID:</p>
            <p className="font-mono text-lg break-all">{trackingId}</p>
            {shippingStatus ? <p className="text-sm text-muted-foreground">Shipping status: {shippingStatus}</p> : null}
            <a
              href={`https://www.delhivery.com/track/package/${encodeURIComponent(trackingId)}`}
              target="_blank"
              rel="noreferrer"
              className="inline-block text-sm font-medium text-primary hover:underline"
            >
              Track on Delhivery
            </a>
          </>
        ) : null}

        {shipmentWarning ? (
          <p className="rounded border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
            {shipmentWarningMessage}
          </p>
        ) : null}

        <p>Your Order ID:</p>
        <p className="font-mono text-sm break-all text-muted-foreground">{orderId}</p>

        <div className="flex items-center justify-center gap-3">
          {canViewOrders && (
            <Link to="/orders">
              <Button variant="outline">View My Orders</Button>
            </Link>
          )}
          {!canViewOrders && (
            <Link to={orderCode ? `/track-order?orderCode=${encodeURIComponent(orderCode)}` : "/track-order"}>
              <Button variant="outline">Track This Order</Button>
            </Link>
          )}
          <Link to="/products">
            <Button>Continue Shopping</Button>
          </Link>
        </div>
      </div>
    </div>
  )
}
