import * as XLSX from "xlsx"
import { useEffect, useMemo, useState } from "react"
import { supabase } from "@/lib/supabase"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { toast } from "sonner"

const STATUSES = ["pending", "paid", "shipped", "delivered", "cancelled"] as const
type Status = (typeof STATUSES)[number] | "all"
type DateFilter = "all" | "today" | "7days" | "month"

const PAGE_SIZE = 10

function startOfTodayISO() {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d.toISOString()
}
function daysAgoISO(n: number) {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return d.toISOString()
}
function startOfMonthISO() {
  const d = new Date()
  d.setDate(1)
  d.setHours(0, 0, 0, 0)
  return d.toISOString()
}

function escapeRegExp(str: string) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}
function highlightText(text: string, query: string) {
  const q = query.trim()
  if (!q) return <>{text}</>

  const safeQ = escapeRegExp(q)
  const re = new RegExp(`(${safeQ})`, "gi")
  const parts = text.split(re)

  return (
    <>
      {parts.map((part, i) => {
        const isMatch = part.toLowerCase() === q.toLowerCase()
        return isMatch ? (
          <mark key={i} className="px-1 rounded bg-yellow-200 text-black">
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        )
      })}
    </>
  )
}

function formatIST(iso: string) {
  return new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  })
}

function CountUp({ value, duration = 700, decimals = 0 }: { value: number; duration?: number; decimals?: number }) {
  const [display, setDisplay] = useState(0)

  useEffect(() => {
    let raf = 0
    const start = performance.now()
    const from = display
    const to = Number.isFinite(value) ? value : 0

    const tick = (now: number) => {
      const t = Math.min((now - start) / duration, 1)
      const eased = 1 - Math.pow(1 - t, 3)
      setDisplay(from + (to - from) * eased)
      if (t < 1) raf = requestAnimationFrame(tick)
    }

    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  return <>{display.toFixed(decimals)}</>
}

type AdminStats = {
  totalOrders: number
  revenueCollected: number
  pendingRevenue: number
  pendingOrders: number
  deliveredOrders: number
}

export default function AdminOrders() {
  const [orders, setOrders] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const [query, setQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<Status>("all")
  const [dateFilter, setDateFilter] = useState<DateFilter>("all")

  const [page, setPage] = useState(1)
  const [hasNext, setHasNext] = useState(false)

  const [stats, setStats] = useState<AdminStats | null>(null)

  const load = async (pageNum = page, qText = query, s = statusFilter, d = dateFilter) => {
    setLoading(true)
    setErrorMsg(null)

    try {
      const from = (pageNum - 1) * PAGE_SIZE
      const to = from + PAGE_SIZE

      let qy = supabase
        .from("orders")
        .select(
          `
            id,
            order_code,
            customer_name,
            customer_email,
            total,
            status,
            created_at,
            payment_method,
            payment_id,
            order_items (
              id,
              quantity,
              price,
              product_name,
              selected_size
            )
          `
        )
        .order("created_at", { ascending: false })
        .range(from, to)

      if (s !== "all") qy = qy.eq("status", s)

      if (d === "today") qy = qy.gte("created_at", startOfTodayISO())
      else if (d === "7days") qy = qy.gte("created_at", daysAgoISO(7))
      else if (d === "month") qy = qy.gte("created_at", startOfMonthISO())

      const qTrim = qText.trim()
      if (qTrim) {
        const safe = qTrim.replace(/%/g, "\\%").replace(/_/g, "\\_")
        qy = qy.or(`customer_email.ilike.%${safe}%,customer_name.ilike.%${safe}%,order_code.ilike.%${safe}%`)
      }

      const { data, error } = await qy
      if (error) {
        console.error("AdminOrders load error:", error)
        setOrders([])
        setHasNext(false)
        setErrorMsg(error.message)
        return
      }

      const rows = data ?? []
      setHasNext(rows.length > PAGE_SIZE)
      setOrders(rows.slice(0, PAGE_SIZE))
    } catch (e: any) {
      console.error("AdminOrders crashed:", e)
      setOrders([])
      setHasNext(false)
      setErrorMsg(e?.message ?? "Failed to load")
    } finally {
      setLoading(false)
    }
  }

  const loadStats = async () => {
    try {
      const { count: totalOrders, error: e1 } = await supabase.from("orders").select("id", { count: "exact", head: true })
      if (e1) throw e1

      const { data: deliveredRows, error: e2 } = await supabase.from("orders").select("total").eq("status", "delivered")
      if (e2) throw e2

      const { data: pendingRows, error: e3 } = await supabase.from("orders").select("total").eq("status", "pending")
      if (e3) throw e3

      const revenueCollected = (deliveredRows ?? []).reduce((s: number, r: any) => s + Number(r.total ?? 0), 0) || 0
      const pendingRevenue = (pendingRows ?? []).reduce((s: number, r: any) => s + Number(r.total ?? 0), 0) || 0

      setStats({
        totalOrders: totalOrders ?? 0,
        revenueCollected,
        pendingRevenue,
        pendingOrders: pendingRows?.length ?? 0,
        deliveredOrders: deliveredRows?.length ?? 0,
      })
    } catch (err: any) {
      console.warn("Stats load failed:", err)
    }
  }

  useEffect(() => {
    load(1, "", statusFilter, dateFilter)
    loadStats()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    setPage(1)
    load(1, query, statusFilter, dateFilter)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, dateFilter])

  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1)
      load(1, query, statusFilter, dateFilter)
    }, 350)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query])

  const sendStatusEmail = async (
    orderId: string,
    event: "shipped" | "delivered"
  ) => {
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
    const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY
    const hookSecret = import.meta.env.VITE_ORDER_HOOK_SECRET

    if (!supabaseUrl || !anonKey || !hookSecret) {
      console.warn("Missing env vars for status email")
      return
    }

    // small delay to ensure DB status updated
    await new Promise((r) => setTimeout(r, 700))

    const res = await fetch(
      `${supabaseUrl}/functions/v1/order-confirmation`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: anonKey,
          "x-hook-secret": hookSecret,
        },
        body: JSON.stringify({
          order_id: orderId,
          event,
        }),
      }
    )

    const out = await res.json().catch(() => ({}))
    console.log("Email response:", out)
  }
  
const setStatus = async (orderId: string, status: string) => {
  const { error } = await supabase.rpc("admin_update_order_status", {
    p_order_id: orderId,
    p_status: status,
    p_note: null,
  })

  if (error) {
    toast.error(error.message)
    return
  }

  toast.success("Status updated")
  load(page, query, statusFilter, dateFilter)
  loadStats()

  // ✅ Send email only for shipped/delivered
  if (status === "shipped" || status === "delivered") {
    await sendStatusEmail(orderId, status)
  }
}

  const nextPage = () => {
    if (!hasNext) return
    const p = page + 1
    setPage(p)
    load(p, query, statusFilter, dateFilter)
  }

  const prevPage = () => {
    if (page <= 1) return
    const p = page - 1
    setPage(p)
    load(p, query, statusFilter, dateFilter)
  }

  const filteredOrders = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return orders

    return (orders ?? []).filter((o: any) => {
      const id = String(o.id ?? "").toLowerCase()
      const code = String(o.order_code ?? "").toLowerCase()
      const email = String(o.customer_email ?? "").toLowerCase()
      const name = String(o.customer_name ?? "").toLowerCase()
      return id.includes(q) || code.includes(q) || email.includes(q) || name.includes(q)
    })
  }, [orders, query])

  const exportToExcel = () => {
    if (!filteredOrders.length) {
      toast.error("No orders to export")
      return
    }

    const rows = filteredOrders.flatMap((o: any) => {
      const orderCode = o.order_code ?? String(o.id ?? "").slice(0, 8)
      const payMethod = String(o.payment_method ?? "COD")
      const payId = String(o.payment_id ?? "")

      if (!o.order_items || o.order_items.length === 0) {
        return [
          {
            "Order Code": orderCode,
            "Customer Name": o.customer_name ?? "",
            "Customer Email": o.customer_email ?? "",
            "Payment Method": payMethod,
            "Payment ID": payId,
            Status: o.status ?? "",
            "Order Total (₹)": Number(o.total ?? 0).toFixed(2),
            "Created At": formatIST(o.created_at),
            "Product Name": "",
            Size: "",
            Quantity: "",
            "Item Price (₹)": "",
            "Item Total (₹)": "",
          },
        ]
      }

      return o.order_items.map((it: any) => {
        const qty = Number(it.quantity ?? 0)
        const price = Number(it.price ?? 0)

        return {
          "Order Code": orderCode,
          "Customer Name": o.customer_name ?? "",
          "Customer Email": o.customer_email ?? "",
          "Payment Method": payMethod,
          "Payment ID": payId,
          Status: o.status ?? "",
          "Order Total (₹)": Number(o.total ?? 0).toFixed(2),
          "Created At": formatIST(o.created_at),
          "Product Name": it.product_name ?? "Product",
          Size: it.selected_size ?? "",
          Quantity: qty,
          "Item Price (₹)": price.toFixed(2),
          "Item Total (₹)": (price * qty).toFixed(2),
        }
      })
    })

    const worksheet = XLSX.utils.json_to_sheet(rows)
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, "Orders")
    XLSX.writeFile(workbook, `Admin_Orders_${new Date().toISOString().slice(0, 10)}.xlsx`)
    toast.success("Orders exported successfully ✅")
  }

  return (
    <div className="section-padding">
      <div className="container-custom max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-3xl font-bold">Admin Orders</h1>

          <div className="flex gap-2">
            <Button variant="outline" onClick={exportToExcel}>
              Export Excel
            </Button>

            <Button
              variant="outline"
              onClick={() => {
                load(page, query, statusFilter, dateFilter)
                loadStats()
              }}
              disabled={loading}
            >
              {loading ? "Refreshing..." : "Refresh"}
            </Button>
          </div>
        </div>

        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <Card>
              <CardContent className="p-4 text-center">
                <div className="text-sm text-muted-foreground">Total Orders</div>
                <div className="text-2xl font-bold">
                  <CountUp value={stats.totalOrders} />
                </div>
              </CardContent>
            </Card>

            <Card className="border-green-200">
              <CardContent className="p-4 text-center">
                <div className="text-sm text-green-700">Revenue Collected</div>
                <div className="text-2xl font-bold text-green-700">
                  ₹<CountUp value={stats.revenueCollected} decimals={2} />
                </div>
                <div className="text-xs text-muted-foreground mt-1">(Delivered)</div>
              </CardContent>
            </Card>

            <Card className="border-orange-200">
              <CardContent className="p-4 text-center">
                <div className="text-sm text-orange-700">Pending Revenue</div>
                <div className="text-2xl font-bold text-orange-700">
                  ₹<CountUp value={stats.pendingRevenue} decimals={2} />
                </div>
                <div className="text-xs text-muted-foreground mt-1">(Pending)</div>
              </CardContent>
            </Card>

            <Card className="border-orange-200">
              <CardContent className="p-4 text-center">
                <div className="text-sm text-orange-700">Pending Orders</div>
                <div className="text-2xl font-bold text-orange-700">
                  <CountUp value={stats.pendingOrders} />
                </div>
              </CardContent>
            </Card>

            <Card className="border-blue-200">
              <CardContent className="p-4 text-center">
                <div className="text-sm text-blue-700">Delivered Orders</div>
                <div className="text-2xl font-bold text-blue-700">
                  <CountUp value={stats.deliveredOrders} />
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        <Card>
          <CardContent className="p-4 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-1">
                <label className="text-sm font-medium">Search (Email / Name / Order Code)</label>
                <input
                  className="w-full border p-2 rounded mt-1"
                  placeholder="ex: svvf, gmail, SVVF-000123"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>

              <div className="md:col-span-1">
                <label className="text-sm font-medium">Status</label>
                <div className="flex flex-wrap gap-2 mt-2">
                  <Button size="sm" variant={statusFilter === "all" ? "default" : "outline"} onClick={() => setStatusFilter("all")}>
                    all
                  </Button>
                  {STATUSES.map((s) => (
                    <Button key={s} size="sm" variant={statusFilter === s ? "default" : "outline"} onClick={() => setStatusFilter(s)}>
                      {s}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="md:col-span-1">
                <label className="text-sm font-medium">Date</label>
                <div className="flex flex-wrap gap-2 mt-2">
                  <Button size="sm" variant={dateFilter === "all" ? "default" : "outline"} onClick={() => setDateFilter("all")}>
                    all
                  </Button>
                  <Button size="sm" variant={dateFilter === "today" ? "default" : "outline"} onClick={() => setDateFilter("today")}>
                    today
                  </Button>
                  <Button size="sm" variant={dateFilter === "7days" ? "default" : "outline"} onClick={() => setDateFilter("7days")}>
                    last 7 days
                  </Button>
                  <Button size="sm" variant={dateFilter === "month" ? "default" : "outline"} onClick={() => setDateFilter("month")}>
                    this month
                  </Button>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>
                Page <b>{page}</b>
              </span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={prevPage} disabled={loading || page <= 1}>
                  Prev
                </Button>
                <Button size="sm" variant="outline" onClick={nextPage} disabled={loading || !hasNext}>
                  Next
                </Button>
              </div>
            </div>

            {errorMsg && (
              <div className="text-sm text-red-600">
                <b>Error:</b> {errorMsg}
              </div>
            )}
          </CardContent>
        </Card>

        {loading ? (
          <div className="p-10 text-center">Loading...</div>
        ) : filteredOrders.length === 0 ? (
          <div className="text-center text-muted-foreground py-10">No orders found.</div>
        ) : (
          filteredOrders.map((o: any) => {
            const idShort = String(o.id ?? "").slice(0, 8)
            const code = String(o.order_code ?? "")
            const name = String(o.customer_name ?? "")
            const email = String(o.customer_email ?? "")
            const payMethod = String(o.payment_method ?? "COD")
            const payId = String(o.payment_id ?? "")

            return (
              <Card key={o.id}>
                <CardHeader>
                  <CardTitle className="flex items-center justify-between gap-4">
                    <span>Order #{highlightText(code || idShort, query)}</span>
                    <span className="text-sm text-muted-foreground">{formatIST(o.created_at)}</span>
                  </CardTitle>
                </CardHeader>

                <CardContent className="space-y-3">
                  <div className="text-sm flex flex-wrap gap-4">
                    <p>
                      <b>Name:</b> {highlightText(name, query)}
                    </p>
                    <p>
                      <b>Email:</b> {highlightText(email, query)}
                    </p>
                    <p>
                      <b>Total:</b> ₹{Number(o.total ?? 0).toFixed(2)}
                    </p>
                    <p>
                      <b>Status:</b> {o.status}
                    </p>
                    <p>
                      <b>Paid via:</b> {payMethod}
                      {payMethod === "RAZORPAY" && payId ? ` (${payId})` : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {STATUSES.map((s) => (
                      <Button key={s} size="sm" variant={o.status === s ? "default" : "outline"} disabled={o.status === s} onClick={() => setStatus(o.id, s)}>
                        {s}
                      </Button>
                    ))}
                  </div>

                  <div className="border-t pt-3">
                    <p className="font-semibold mb-2">Items</p>
                    {o.order_items?.map((it: any) => {
                      const qty = Number(it.quantity ?? 0)
                      const price = Number(it.price ?? 0)
                      const size = String(it.selected_size ?? "").trim()
                      return (
                        <div key={it.id} className="flex justify-between text-sm">
                          <span>
                            {it.product_name ?? "Product"}
                            {size ? ` • Size: ${size}` : ""} × {qty}
                          </span>
                          <span>₹{(price * qty).toFixed(2)}</span>
                        </div>
                      )
                    })}
                  </div>
                </CardContent>
              </Card>
            )
          })
        )}
      </div>
    </div>
  )
}