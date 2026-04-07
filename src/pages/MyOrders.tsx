import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { supabase } from "@/lib/supabase"
import { useLanguage } from "@/contexts/LanguageContext"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { toast } from "sonner"

type OrderItemRow = {
  id: string
  product_id: string | null
  quantity: number
  price: number
  products: { name: string } | null
}

type OrderRow = {
  id: string
  order_code: string | null
  customer_name: string
  customer_email: string
  total: number
  status: string
  created_at: string
  order_items: OrderItemRow[]
}

export default function MyOrders() {
  const navigate = useNavigate()
  const { t } = useLanguage()

  const [loading, setLoading] = useState(true)
  const [orders, setOrders] = useState<OrderRow[]>([])
  const [isAuthed, setIsAuthed] = useState(false)

  // ✅ Expand/collapse state
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const toggle = (id: string) => setOpen((prev) => ({ ...prev, [id]: !prev[id] }))

  const fetchOrders = async () => {
    setLoading(true)

    const { data: sess } = await supabase.auth.getSession()
    const user = sess.session?.user

    if (!user) {
      setIsAuthed(false)
      setOrders([])
      setLoading(false)
      return
    }

    setIsAuthed(true)

    const { data, error } = await supabase
      .from("orders")
      .select(`
        id, order_code, customer_name, customer_email, total, status, created_at,
        order_items (
          id, product_id, quantity, price,
          products ( id, name )
        )
      `)
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })

    if (error) {
      toast.error("Failed to load orders")
      setOrders([])
      setLoading(false)
      return
    }

    const safeOrders: OrderRow[] = (data ?? []).map((o: any) => ({
      id: o.id,
      order_code: o.order_code ?? null,
      customer_name: o.customer_name,
      customer_email: o.customer_email,
      total: Number(o.total),
      status: o.status,
      created_at: o.created_at,
      order_items: (o.order_items ?? []).map((it: any) => ({
        id: it.id,
        product_id: it.product_id ?? null,
        quantity: it.quantity,
        price: Number(it.price),
        products: it.products ? { name: it.products.name } : null,
      })),
    }))

    setOrders(safeOrders)

    // ✅ Optional: default all orders collapsed
    setOpen({})

    setLoading(false)
  }

  useEffect(() => {
    fetchOrders()

    const { data: sub } = supabase.auth.onAuthStateChange(() => {
      fetchOrders()
    })

    return () => {
      sub.subscription.unsubscribe()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="section-padding">
      <div className="container-custom max-w-4xl mx-auto space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold mb-2">My Orders</h1>
            <p className="text-muted-foreground">
              View your order history linked to your account.
            </p>
          </div>

          <Button variant="outline" onClick={fetchOrders} disabled={loading}>
            {loading ? "Refreshing..." : "Refresh"}
          </Button>
        </div>

        {!loading && !isAuthed && (
          <Card>
            <CardHeader>
              <CardTitle>You’re not logged in</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Please login to see your orders.
              </p>
              <Button onClick={() => navigate("/auth")}>Go to Login</Button>
            </CardContent>
          </Card>
        )}

        {!loading && isAuthed && orders.length === 0 && (
          <div className="text-center text-muted-foreground py-10">
            No orders found.
          </div>
        )}

        <div className="space-y-4">
          {orders.map((order) => {
            const displayNo = order.order_code ?? order.id.slice(0, 8)

            return (
              <Card key={order.id}>
                <CardHeader>
                  <CardTitle className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
   <div className="flex flex-col">
  <span>Order #{displayNo}</span>

  <span className="text-sm font-medium text-muted-foreground">
    {new Date(order.created_at).toLocaleString("en-IN", {
  timeZone: "Asia/Kolkata",
  dateStyle: "medium",
  timeStyle: "short",
})
}

  </span>
</div>


                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => toggle(order.id)}
                    >
                      {open[order.id] ? "Hide Details" : "View Order Details"}
                    </Button>
                  </CardTitle>
                </CardHeader>

                <CardContent className="space-y-3">
                  <div className="flex flex-wrap gap-4 text-sm">
                    <p><b>Name:</b> {order.customer_name}</p>
                    <p><b>Status:</b> {order.status}</p>
                    <p><b>Total:</b> ₹{order.total}</p>
                  </div>

                  {open[order.id] && (
                    <div className="border-t pt-3">
                      <p className="font-semibold mb-2">Items</p>
                      <div className="space-y-1 text-sm">
                        {order.order_items?.map((it) => (
                          <div key={it.id} className="flex justify-between">
                            <span>
                              <button
                                type="button"
                                onClick={() => {
                                  const productId = String(it.product_id ?? "").trim()
                                  if (!productId) {
                                    toast.error("Product ID not available for this item")
                                    return
                                  }
                                  navigate(`/product/${productId}`)
                                }}
                                className="text-left text-blue-700 hover:underline"
                              >
                                {it.products?.name ?? "Product"}
                              </button>{" "}
                              × {it.quantity}
                            </span>
                            <span>₹{it.price * it.quantity}</span>
                          </div>
                        ))}
                      </div>

                      <p className="text-xs text-muted-foreground mt-3">
                        Order ID: {order.id}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      </div>
    </div>
  )
}
