import { useEffect, useMemo, useState } from "react"
import { supabase } from "@/lib/supabase"
import { useLanguage } from "@/contexts/LanguageContext"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { toast } from "sonner"
import * as XLSX from "xlsx"

type DateFilter = "7days" | "30days" | "month" | "all"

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
function formatIST(iso: string) {
  return new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  })
}
function dayKeyIST(iso: string) {
  return new Date(iso).toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
}

type ReportStats = {
  totalOrders: number
  deliveredOrders: number
  pendingOrders: number
  shippedOrders: number
  paidOrders: number
  cancelledOrders: number
  deliveredRevenue: number
  pendingRevenue: number
}

type OrderRow = {
  id: string
  order_code: string | null
  total: number | null
  status: string | null
  created_at: string
  customer_name: string | null
  customer_email: string | null
  payment_method?: string | null
  payment_id?: string | null
}

type DailyRow = { day: string; orders: number; revenue: number }

export default function AdminReports() {
  const { t } = useLanguage()
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const [dateFilter, setDateFilter] = useState<DateFilter>("7days")

  const [orders, setOrders] = useState<OrderRow[]>([])
  const [stats, setStats] = useState<ReportStats | null>(null)

  const getFromISO = (f: DateFilter) => {
    if (f === "7days") return daysAgoISO(7)
    if (f === "30days") return daysAgoISO(30)
    if (f === "month") return startOfMonthISO()
    return null
  }

  const load = async () => {
    setLoading(true)
    setErrorMsg(null)

    try {
      let qy = supabase
        .from("orders")
        .select(
          "id, order_code, total, status, created_at, customer_name, customer_email, payment_method, payment_id"
        )
        .order("created_at", { ascending: false })

      const fromISO = getFromISO(dateFilter)
      if (fromISO) qy = qy.gte("created_at", fromISO)

      const { data, error } = await qy
      if (error) throw error

      const rows = (data ?? []) as OrderRow[]
      setOrders(rows)

      const totalOrders = rows.length
      let deliveredOrders = 0
      let pendingOrders = 0
      let shippedOrders = 0
      let paidOrders = 0
      let cancelledOrders = 0
      let deliveredRevenue = 0
      let pendingRevenue = 0

      for (const o of rows) {
        const st = String(o.status ?? "").toLowerCase()
        const t = Number(o.total ?? 0)

        if (st === "delivered") {
          deliveredOrders++
          deliveredRevenue += t
        } else if (st === "pending") {
          pendingOrders++
          pendingRevenue += t
        } else if (st === "shipped") shippedOrders++
        else if (st === "paid") paidOrders++
        else if (st === "cancelled") cancelledOrders++
      }

      setStats({
        totalOrders,
        deliveredOrders,
        pendingOrders,
        shippedOrders,
        paidOrders,
        cancelledOrders,
        deliveredRevenue,
        pendingRevenue,
      })
    } catch (e: any) {
      setOrders([])
      setStats(null)
      setErrorMsg(e?.message ?? "Failed to load reports")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateFilter])

  const daily = useMemo(() => {
    const map = new Map<string, DailyRow>()
    for (const o of orders) {
      if (String(o.status ?? "").toLowerCase() !== "delivered") continue
      const day = dayKeyIST(o.created_at)
      const t = Number(o.total ?? 0)
      const prev = map.get(day)
      if (!prev) map.set(day, { day, orders: 1, revenue: t })
      else map.set(day, { day, orders: prev.orders + 1, revenue: prev.revenue + t })
    }

    const arr = Array.from(map.values())
    arr.sort((a, b) => {
      const pa = a.day.split("/").reverse().join("-")
      const pb = b.day.split("/").reverse().join("-")
      return pa.localeCompare(pb)
    })
    return arr
  }, [orders])

  const exportToExcel = () => {
    if (!orders.length) return toast.error("No data to export")

    const rows = orders.map((o) => ({
      "Order Code": o.order_code ?? o.id.slice(0, 8),
      "Customer Name": o.customer_name ?? "",
      "Customer Email": o.customer_email ?? "",
      "Payment Method": String(o.payment_method ?? "COD"),
      "Payment ID": String(o.payment_id ?? ""),
      Status: o.status ?? "",
      "Total (₹)": Number(o.total ?? 0).toFixed(2),
      "Created At (IST)": formatIST(o.created_at),
    }))

    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, "Orders")

    const dailyRows = daily.map((d) => ({
      Day: d.day,
      "Delivered Orders": d.orders,
      "Delivered Revenue (₹)": d.revenue.toFixed(2),
    }))
    const ws2 = XLSX.utils.json_to_sheet(dailyRows)
    XLSX.utils.book_append_sheet(wb, ws2, "Daily Delivered")

    XLSX.writeFile(wb, `Admin_Reports_${new Date().toISOString().slice(0, 10)}.xlsx`)
    toast.success("Report exported ✅")
  }

  return (
    <div className="section-padding">
      <div className="container-custom max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-3xl font-bold">Reports</h1>

          <div className="flex gap-2">
            <Button variant="outline" onClick={exportToExcel} disabled={loading || !orders.length}>
              Export Excel
            </Button>

            <Button variant="outline" onClick={load} disabled={loading}>
              {loading ? "Refreshing..." : "Refresh"}
            </Button>
          </div>
        </div>

        {/* Filters */}
        <Card>
          <CardContent className="p-4 space-y-3">
            <div>
              <label className="text-sm font-medium">Date Range</label>
              <div className="flex flex-wrap gap-2 mt-2">
                <Button
                  size="sm"
                  variant={dateFilter === "7days" ? "default" : "outline"}
                  onClick={() => setDateFilter("7days")}
                >
                  last 7 days
                </Button>
                <Button
                  size="sm"
                  variant={dateFilter === "30days" ? "default" : "outline"}
                  onClick={() => setDateFilter("30days")}
                >
                  last 30 days
                </Button>
                <Button
                  size="sm"
                  variant={dateFilter === "month" ? "default" : "outline"}
                  onClick={() => setDateFilter("month")}
                >
                  this month
                </Button>
                <Button
                  size="sm"
                  variant={dateFilter === "all" ? "default" : "outline"}
                  onClick={() => setDateFilter("all")}
                >
                  all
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

        {/* ✅ Summary cards (now includes cancelled + paid + shipped + pending) */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card>
              <CardContent className="p-4 text-center">
                <div className="text-sm text-muted-foreground">Total Orders</div>
                <div className="text-2xl font-bold">{stats.totalOrders}</div>
              </CardContent>
            </Card>

            <Card className="border-green-200">
              <CardContent className="p-4 text-center">
                <div className="text-sm text-green-700">Delivered Revenue</div>
                <div className="text-2xl font-bold text-green-700">
                  ₹{stats.deliveredRevenue.toFixed(2)}
                </div>
                <div className="text-xs text-muted-foreground mt-1">(Delivered only)</div>
              </CardContent>
            </Card>

            <Card className="border-orange-200">
              <CardContent className="p-4 text-center">
                <div className="text-sm text-orange-700">Pending Revenue</div>
                <div className="text-2xl font-bold text-orange-700">
                  ₹{stats.pendingRevenue.toFixed(2)}
                </div>
                <div className="text-xs text-muted-foreground mt-1">(Pending only)</div>
              </CardContent>
            </Card>

            <Card className="border-blue-200">
              <CardContent className="p-4 text-center">
                <div className="text-sm text-blue-700">Delivered Orders</div>
                <div className="text-2xl font-bold text-blue-700">{stats.deliveredOrders}</div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4 text-center">
                <div className="text-sm text-muted-foreground">Pending</div>
                <div className="text-2xl font-bold">{stats.pendingOrders}</div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4 text-center">
                <div className="text-sm text-muted-foreground">Paid</div>
                <div className="text-2xl font-bold">{stats.paidOrders}</div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4 text-center">
                <div className="text-sm text-muted-foreground">Shipped</div>
                <div className="text-2xl font-bold">{stats.shippedOrders}</div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4 text-center">
                <div className="text-sm text-muted-foreground">Cancelled</div>
                <div className="text-2xl font-bold">{stats.cancelledOrders}</div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Daily Delivered Revenue */}
        <Card>
          <CardHeader>
            <CardTitle>Daily Delivered Revenue (IST)</CardTitle>
          </CardHeader>
          <CardContent className="p-4">
            {loading ? (
              <div className="p-8 text-center">Loading...</div>
            ) : daily.length === 0 ? (
              <div className="text-center text-muted-foreground py-6">
                No delivered orders in selected range.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-2">Day</th>
                      <th className="text-right py-2">Delivered Orders</th>
                      <th className="text-right py-2">Delivered Revenue (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {daily.map((d) => (
                      <tr key={d.day} className="border-b last:border-b-0">
                        <td className="py-2">{d.day}</td>
                        <td className="py-2 text-right">{d.orders}</td>
                        <td className="py-2 text-right">{d.revenue.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Orders */}
        <Card>
          <CardHeader>
            <CardTitle>Recent Orders (Selected Range)</CardTitle>
          </CardHeader>
          <CardContent className="p-4">
            {loading ? (
              <div className="p-8 text-center">Loading...</div>
            ) : orders.length === 0 ? (
              <div className="text-center text-muted-foreground py-6">No orders found.</div>
            ) : (
              <div className="space-y-3">
                {orders.slice(0, 15).map((o) => (
                  <div key={o.id} className="border rounded p-3">
                    <div className="flex items-center justify-between gap-4">
                      <div className="font-semibold">Order #{o.order_code ?? o.id.slice(0, 8)}</div>
                      <div className="text-sm text-muted-foreground">{formatIST(o.created_at)}</div>
                    </div>

                    <div className="text-sm mt-1 flex flex-wrap gap-4">
                      <span>
                        <b>Status:</b> {o.status}
                      </span>
                      <span>
                        <b>Total:</b> ₹{Number(o.total ?? 0).toFixed(2)}
                      </span>
                      <span>
                        <b>Paid via:</b> {String(o.payment_method ?? "COD")}
                        {o.payment_method === "RAZORPAY" && o.payment_id ? ` (${o.payment_id})` : ""}
                      </span>
                      <span className="text-muted-foreground">{o.customer_email ?? ""}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}