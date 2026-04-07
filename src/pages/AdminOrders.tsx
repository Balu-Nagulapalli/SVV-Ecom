import * as XLSX from "xlsx"
import { useEffect, useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { supabase } from "@/lib/supabase"
import { useLanguage } from "@/contexts/LanguageContext"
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
  const { t } = useLanguage()
  const navigate = useNavigate()
  const [orders, setOrders] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const [query, setQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<Status>("all")
  const [dateFilter, setDateFilter] = useState<DateFilter>("all")

  const [page, setPage] = useState(1)
  const [hasNext, setHasNext] = useState(false)

  const [stats, setStats] = useState<AdminStats | null>(null)
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null)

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
              product_id,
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
        setOrders([])
        setHasNext(false)
        setErrorMsg(error.message)
        return
      }

      const rows = data ?? []
      setHasNext(rows.length > PAGE_SIZE)
      setOrders(rows.slice(0, PAGE_SIZE))
    } catch (e: any) {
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
      void err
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
    void out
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

  const openProductFromOrderItem = (item: any) => {
    const productId = String(item?.product_id ?? "").trim()
    if (!productId) {
      toast.error("Product ID not available for this item")
      return
    }
    navigate(`/product/${productId}`)
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="p-4 md:p-6 space-y-6">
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
          <>
            {/* Desktop Table View */}
            <Card className="border-0 shadow-lg hidden md:block">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b bg-gradient-to-r from-slate-100 to-slate-50 sticky top-0">
                    <tr>
                      <th className="text-left p-4 font-bold text-slate-700">Order Code</th>
                      <th className="text-left p-4 font-bold text-slate-700">Customer</th>
                      <th className="text-left p-4 font-bold text-slate-700">Products</th>
                      <th className="text-right p-4 font-bold text-slate-700">Total</th>
                      <th className="text-center p-4 font-bold text-slate-700">Status</th>
                      <th className="text-center p-4 font-bold text-slate-700">Payment</th>
                      <th className="text-left p-4 font-bold text-slate-700">Date</th>
                      <th className="text-center p-4 font-bold text-slate-700">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrders.map((o: any) => {
                      const idShort = String(o.id ?? "").slice(0, 8)
                      const code = String(o.order_code ?? "")
                      const name = String(o.customer_name ?? "")
                      const email = String(o.customer_email ?? "")
                      const payMethod = String(o.payment_method ?? "COD")
                      const payId = String(o.payment_id ?? "")
                      const total = Number(o.total ?? 0)
                      
                      const statusColors: { [key: string]: string } = {
                        pending: "bg-yellow-100 text-yellow-800",
                        paid: "bg-blue-100 text-blue-800",
                        shipped: "bg-purple-100 text-purple-800",
                        delivered: "bg-green-100 text-green-800",
                        cancelled: "bg-red-100 text-red-800",
                      }

                      const products = o.order_items ?? []

                      return (
                        <tr key={o.id} className="border-b hover:bg-blue-50 transition">
                          <td className="p-4">
                            <span className="font-mono font-bold text-slate-900">
                              {highlightText(code || idShort, query)}
                            </span>
                          </td>
                          <td className="p-4">
                            <div>
                              <p className="font-semibold">{highlightText(name, query)}</p>
                              <p className="text-xs text-muted-foreground">{highlightText(email, query)}</p>
                            </div>
                          </td>
                          <td className="p-4">
                            <div className="space-y-2">
                              {products.length > 0 ? (
                                products.map((item: any) => (
                                  <div key={item.id} className="text-xs">
                                    <button
                                      type="button"
                                      onClick={() => openProductFromOrderItem(item)}
                                      className="font-semibold text-left text-blue-700 leading-snug hover:underline"
                                    >
                                      {item.product_name || "Product"}
                                    </button>
                                    <p className="text-gray-700">
                                      {item.selected_size && <span>Size: {item.selected_size} • </span>}
                                      <span>× {item.quantity}</span>
                                    </p>
                                    <p className="font-bold text-gray-800">₹{(Number(item.price ?? 0) * Number(item.quantity ?? 1)).toFixed(2)}</p>
                                  </div>
                                ))
                              ) : (
                                <span className="text-gray-400 text-xs">No items</span>
                              )}
                            </div>
                          </td>
                          <td className="p-4 text-right font-bold text-slate-900">₹{total.toFixed(2)}</td>
                          <td className="p-4 text-center">
                            <span className={`px-3 py-1 rounded-full text-xs font-bold ${statusColors[o.status] || "bg-gray-100 text-gray-800"}`}>
                              {o.status}
                            </span>
                          </td>
                          <td className="p-4 text-center text-xs">
                            <div>{payMethod}</div>
                            {payMethod === "RAZORPAY" && payId && <div className="truncate text-gray-600">{payId}</div>}
                          </td>
                          <td className="p-4 text-xs">{formatIST(o.created_at)}</td>
                          <td className="p-4 text-center">
                            <div className="flex gap-1 justify-center flex-wrap">
                              {STATUSES.map((s) => {
                                const isDisabled = (
                                  (s === "pending" && o.status !== "pending") ||
                                  (s === "paid" && !["pending", "paid"].includes(o.status)) ||
                                  (s === "shipped" && !["paid", "shipped"].includes(o.status)) ||
                                  (s === "delivered" && !["shipped", "delivered"].includes(o.status)) ||
                                  (s === "cancelled" && ["delivered", "cancelled"].includes(o.status))
                                )
                                
                                const isActive = o.status === s
                                
                                const btnColors: { [key: string]: string } = {
                                  pending: "bg-yellow-500 hover:bg-yellow-600",
                                  paid: "bg-blue-500 hover:bg-blue-600",
                                  shipped: "bg-purple-500 hover:bg-purple-600",
                                  delivered: "bg-green-500 hover:bg-green-600",
                                  cancelled: "bg-red-500 hover:bg-red-600",
                                }

                                return (
                                  <button
                                    key={s}
                                    onClick={() => setStatus(o.id, s)}
                                    disabled={isDisabled}
                                    className={`${btnColors[s]} text-white px-2 py-2 rounded text-xs font-bold transition ${
                                      isDisabled ? "opacity-40 cursor-not-allowed" : "hover:shadow-md"
                                    } ${isActive ? "ring-2 ring-offset-1 ring-gray-400" : ""}`}
                                  >
                                    {s.charAt(0).toUpperCase() + s.slice(1)}
                                  </button>
                                )
                              })}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </Card>

            {/* Mobile Card View - Simple List */}
            <div className="md:hidden space-y-2">
              {filteredOrders.map((o: any) => {
                const idShort = String(o.id ?? "").slice(0, 8)
                const code = String(o.order_code ?? "")
                const name = String(o.customer_name ?? "")
                const total = Number(o.total ?? 0)
                
                const statusColors: { [key: string]: string } = {
                  pending: "bg-yellow-100 text-yellow-800",
                  paid: "bg-blue-100 text-blue-800",
                  shipped: "bg-purple-100 text-purple-800",
                  delivered: "bg-green-100 text-green-800",
                  cancelled: "bg-red-100 text-red-800",
                }

                return (
                  <div
                    key={o.id}
                    onClick={() => setSelectedOrder(o)}
                    className="bg-white border rounded-lg p-3 flex items-center justify-between cursor-pointer hover:bg-blue-50 transition shadow-sm"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-sm truncate">{highlightText(code || idShort, query)}</p>
                      <p className="text-xs text-gray-600 truncate">{name}</p>
                      <p className="text-xs text-gray-500">₹{total.toFixed(2)}</p>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <span className={`px-2 py-1 rounded text-xs font-bold whitespace-nowrap ${statusColors[o.status] || "bg-gray-100 text-gray-800"}`}>
                        {o.status}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Mobile Detail Modal */}
            {selectedOrder && (
              <div className="fixed inset-0 bg-black bg-opacity-40 z-50 md:hidden" onClick={() => setSelectedOrder(null)}>
                <div
                  className="fixed bottom-0 left-0 right-0 bg-white rounded-t-lg max-h-[90vh] overflow-y-auto"
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Modal Header */}
                  <div className="sticky top-0 bg-gradient-to-r from-slate-100 to-slate-50 p-4 border-b flex items-center justify-between">
                    <div>
                      <p className="font-bold text-lg">{selectedOrder.order_code || String(selectedOrder.id).slice(0, 8)}</p>
                      <p className="text-xs text-gray-600">{formatIST(selectedOrder.created_at)}</p>
                    </div>
                    <button
                      onClick={() => setSelectedOrder(null)}
                      className="text-2xl text-gray-600 hover:text-gray-900 font-bold"
                    >
                      ×
                    </button>
                  </div>

                  <div className="p-4 space-y-4">
                    {/* Customer Info */}
                    <div className="space-y-2">
                      <p className="text-sm font-bold text-gray-700">Customer</p>
                      <div className="bg-gray-50 p-3 rounded">
                        <p className="text-sm font-semibold">{selectedOrder.customer_name}</p>
                        <p className="text-xs text-gray-600 break-all">{selectedOrder.customer_email}</p>
                      </div>
                    </div>

                    {/* Status */}
                    <div className="space-y-2">
                      <p className="text-sm font-bold text-gray-700">Current Status</p>
                      <div className="bg-gray-50 p-3 rounded">
                        <p className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${
                          {
                            pending: "bg-yellow-100 text-yellow-800",
                            paid: "bg-blue-100 text-blue-800",
                            shipped: "bg-purple-100 text-purple-800",
                            delivered: "bg-green-100 text-green-800",
                            cancelled: "bg-red-100 text-red-800",
                          }[selectedOrder.status] || "bg-gray-100 text-gray-800"
                        }`}>
                          {selectedOrder.status}
                        </p>
                      </div>
                    </div>

                    {/* Payment Info */}
                    <div className="space-y-2">
                      <p className="text-sm font-bold text-gray-700">Payment</p>
                      <div className="bg-gray-50 p-3 rounded">
                        <p><span className="font-semibold">Method:</span> {selectedOrder.payment_method || "COD"}</p>
                        {selectedOrder.payment_id && <p className="text-xs text-gray-600">ID: {selectedOrder.payment_id}</p>}
                      </div>
                    </div>

                    {/* Products */}
                    <div className="space-y-2">
                      <p className="text-sm font-bold text-gray-700">Products</p>
                      <div className="space-y-2">
                        {(selectedOrder.order_items ?? []).length > 0 ? (
                          (selectedOrder.order_items ?? []).map((item: any) => (
                            <div key={item.id} className="bg-blue-50 p-3 rounded border-l-4 border-blue-400">
                              <button
                                type="button"
                                onClick={() => openProductFromOrderItem(item)}
                                className="font-semibold text-sm text-left text-blue-700 hover:underline"
                              >
                                {item.product_name || "Product"}
                              </button>
                              <p className="text-gray-700 text-sm">
                                {item.selected_size && <span>Size: {item.selected_size} • </span>}
                                <span>× {item.quantity}</span>
                              </p>
                              <p className="text-sm font-bold text-blue-700 mt-1">₹{(Number(item.price ?? 0) * Number(item.quantity ?? 1)).toFixed(2)}</p>
                            </div>
                          ))
                        ) : (
                          <p className="text-gray-400 text-sm">No items</p>
                        )}
                      </div>
                    </div>

                    {/* Order Total */}
                    <div className="bg-gradient-to-r from-slate-900 to-slate-800 text-white p-3 rounded">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-semibold">Order Total</p>
                        <p className="text-xl font-bold">₹{Number(selectedOrder.total ?? 0).toFixed(2)}</p>
                      </div>
                    </div>

                    {/* Status Actions */}
                    <div className="bg-gradient-to-br from-blue-50 to-slate-50 rounded-lg p-4 border border-slate-200 space-y-3">
                      <p className="text-sm font-bold text-gray-800">Update Status</p>
                      <div className="grid grid-cols-2 gap-2">
                        {STATUSES.map((s) => {
                          const isDisabled = (
                            (s === "pending" && selectedOrder.status !== "pending") ||
                            (s === "paid" && !["pending", "paid"].includes(selectedOrder.status)) ||
                            (s === "shipped" && !["paid", "shipped"].includes(selectedOrder.status)) ||
                            (s === "delivered" && !["shipped", "delivered"].includes(selectedOrder.status)) ||
                            (s === "cancelled" && ["delivered", "cancelled"].includes(selectedOrder.status))
                          )
                          
                          const isActive = selectedOrder.status === s
                          
                          const btnColors: { [key: string]: string } = {
                            pending: "bg-yellow-500 hover:bg-yellow-600",
                            paid: "bg-blue-500 hover:bg-blue-600",
                            shipped: "bg-purple-500 hover:bg-purple-600",
                            delivered: "bg-green-500 hover:bg-green-600",
                            cancelled: "bg-red-500 hover:bg-red-600",
                          }

                          return (
                            <button
                              key={s}
                              onClick={() => {
                                setStatus(selectedOrder.id, s)
                                setSelectedOrder(null)
                              }}
                              disabled={isDisabled}
                              className={`${btnColors[s]} text-white px-3 py-2 rounded font-semibold transition text-sm ${
                                isDisabled ? "opacity-40 cursor-not-allowed" : "hover:shadow-md active:scale-95"
                              } ${isActive ? "ring-2 ring-offset-2 ring-gray-400" : ""}`}
                            >
                              {s.charAt(0).toUpperCase() + s.slice(1)}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}