import { useEffect, useState } from "react"
import { supabase } from "@/lib/supabase"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { toast } from "sonner"
import { useLanguage } from "@/contexts/LanguageContext"

type Coupon = {
  id: string
  code: string
  discount_type: "percentage" | "fixed"
  discount_value: number
  max_uses: number | null
  uses_count: number
  min_order_value: number
  valid_from: string
  valid_until: string
  is_active: boolean
  created_at: string
}

export default function AdminCoupons() {
  const { t } = useLanguage()
  const [coupons, setCoupons] = useState<Coupon[]>([])
  const [loading, setLoading] = useState(true)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const [form, setForm] = useState({
    code: "",
    discount_type: "percentage" as "percentage" | "fixed",
    discount_value: "",
    max_uses: "",
    min_order_value: "0",
    valid_from: new Date().toISOString().split("T")[0],
    valid_until: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
    is_active: true,
  })

  // Load coupons
  const loadCoupons = async () => {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from("coupons")
        .select("*")
        .order("created_at", { ascending: false })

      if (error) throw error
      setCoupons(data || [])
    } catch (e: any) {
      toast.error("Failed to load coupons: " + (e?.message || "Unknown error"))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadCoupons()
  }, [])

  const resetForm = () => {
    setForm({
      code: "",
      discount_type: "percentage",
      discount_value: "",
      max_uses: "",
      min_order_value: "0",
      valid_from: new Date().toISOString().split("T")[0],
      valid_until: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
      is_active: true,
    })
    setEditingId(null)
  }

  const openEdit = (coupon: Coupon) => {
    setForm({
      code: coupon.code,
      discount_type: coupon.discount_type,
      discount_value: String(coupon.discount_value),
      max_uses: coupon.max_uses ? String(coupon.max_uses) : "",
      min_order_value: String(coupon.min_order_value),
      valid_from: coupon.valid_from.split("T")[0],
      valid_until: coupon.valid_until.split("T")[0],
      is_active: coupon.is_active,
    })
    setEditingId(coupon.id)
    setIsDialogOpen(true)
  }

  const validate = () => {
    if (!form.code.trim()) return "Coupon code is required"
    if (!form.discount_value || Number(form.discount_value) <= 0) return "Discount value must be greater than 0"
    if (form.discount_type === "percentage" && Number(form.discount_value) > 100) return "Percentage cannot exceed 100"
    if (Number(form.min_order_value) < 0) return "Min order value cannot be negative"
    return null
  }

  const handleSave = async () => {
    const err = validate()
    if (err) return toast.error(err)

    setSaving(true)
    try {
      const payload = {
        code: form.code.trim().toUpperCase(),
        discount_type: form.discount_type,
        discount_value: Number(form.discount_value),
        max_uses: form.max_uses ? Number(form.max_uses) : null,
        min_order_value: Number(form.min_order_value),
        valid_from: new Date(form.valid_from).toISOString(),
        valid_until: new Date(form.valid_until).toISOString(),
        is_active: form.is_active,
      }

      if (editingId) {
        // Update
        const { error } = await supabase
          .from("coupons")
          .update(payload)
          .eq("id", editingId)

        if (error) throw error
        toast.success("Coupon updated successfully!")
      } else {
        // Create
        const { error } = await supabase
          .from("coupons")
          .insert([payload])

        if (error) throw error
        toast.success("Coupon created successfully!")
      }

      await loadCoupons()
      setIsDialogOpen(false)
      resetForm()
    } catch (e: any) {
      toast.error("Failed to save coupon: " + (e?.message || "Unknown error"))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this coupon?")) return

    try {
      const { error } = await supabase
        .from("coupons")
        .delete()
        .eq("id", id)

      if (error) throw error
      toast.success("Coupon deleted!")
      await loadCoupons()
    } catch (e: any) {
      toast.error("Failed to delete coupon: " + (e?.message || "Unknown error"))
    }
  }

  return (
    <div className="section-padding">
      <div className="container-custom">
        <Card>
          <CardHeader className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <CardTitle className="text-xl md:text-2xl">Manage Coupons</CardTitle>
            <Button
              onClick={() => {
                resetForm()
                setIsDialogOpen(true)
              }}
              variant="default"
              size="sm"
              className="w-full md:w-auto"
            >
              + New Coupon
            </Button>
          </CardHeader>

          <CardContent>
            {loading ? (
              <div className="text-center p-10">Loading coupons...</div>
            ) : coupons.length === 0 ? (
              <div className="text-center p-10 text-muted-foreground">No coupons yet</div>
            ) : (
              <>
                {/* Desktop Table View */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="border-b font-semibold">
                      <tr>
                        <th className="text-left p-3">Code</th>
                        <th className="text-left p-3">Discount</th>
                        <th className="text-left p-3">Min Order</th>
                        <th className="text-left p-3">Uses</th>
                        <th className="text-left p-3">Valid Until</th>
                        <th className="text-left p-3">Status</th>
                        <th className="text-left p-3">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {coupons.map((coupon) => (
                        <tr key={coupon.id} className="border-b hover:bg-secondary/50">
                          <td className="p-3 font-semibold">{coupon.code}</td>
                          <td className="p-3">
                            {coupon.discount_type === "percentage"
                              ? `${coupon.discount_value}%`
                              : `₹${coupon.discount_value}`}
                          </td>
                          <td className="p-3">₹{coupon.min_order_value}</td>
                          <td className="p-3">
                            {coupon.uses_count}/{coupon.max_uses || "∞"}
                          </td>
                          <td className="p-3 text-xs">
                            {new Date(coupon.valid_until).toLocaleDateString()}
                          </td>
                          <td className="p-3">
                            <span
                              className={`inline-block px-2 py-1 rounded text-xs font-semibold ${
                                coupon.is_active
                                  ? "bg-green-100 text-green-800"
                                  : "bg-red-100 text-red-800"
                              }`}
                            >
                              {coupon.is_active ? "Active" : "Inactive"}
                            </span>
                          </td>
                          <td className="p-3 space-x-2 flex">
                            <Button
                              onClick={() => openEdit(coupon)}
                              variant="outline"
                              size="sm"
                            >
                              Edit
                            </Button>
                            <Button
                              onClick={() => handleDelete(coupon.id)}
                              variant="destructive"
                              size="sm"
                            >
                              Delete
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Card View */}
                <div className="md:hidden space-y-3">
                  {coupons.map((coupon) => (
                    <div
                      key={coupon.id}
                      className="border rounded-lg p-4 bg-secondary/30 space-y-3"
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="text-xs text-muted-foreground uppercase">Code</p>
                          <p className="font-bold text-lg">{coupon.code}</p>
                        </div>
                        <span
                          className={`inline-block px-2 py-1 rounded text-xs font-semibold ${
                            coupon.is_active
                              ? "bg-green-100 text-green-800"
                              : "bg-red-100 text-red-800"
                          }`}
                        >
                          {coupon.is_active ? "Active" : "Inactive"}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-xs text-muted-foreground">Discount</p>
                          <p className="font-semibold">
                            {coupon.discount_type === "percentage"
                              ? `${coupon.discount_value}%`
                              : `₹${coupon.discount_value}`}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Min Order</p>
                          <p className="font-semibold">₹{coupon.min_order_value}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Uses</p>
                          <p className="font-semibold">
                            {coupon.uses_count}/{coupon.max_uses || "∞"}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Valid Until</p>
                          <p className="font-semibold text-sm">
                            {new Date(coupon.valid_until).toLocaleDateString()}
                          </p>
                        </div>
                      </div>

                      <div className="flex gap-2 pt-2">
                        <Button
                          onClick={() => openEdit(coupon)}
                          variant="outline"
                          size="sm"
                          className="flex-1"
                        >
                          Edit
                        </Button>
                        <Button
                          onClick={() => handleDelete(coupon.id)}
                          variant="destructive"
                          size="sm"
                          className="flex-1"
                        >
                          Delete
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Create/Edit Coupon Dialog */}
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogContent className="max-w-full md:max-w-md p-4 md:p-6">
            <DialogHeader>
              <DialogTitle>{editingId ? "Edit Coupon" : "Create New Coupon"}</DialogTitle>
            </DialogHeader>

            <div className="space-y-4 max-h-[70vh] overflow-y-auto">
              <div>
                <label className="block mb-1 font-medium text-sm">Coupon Code</label>
                <input
                  type="text"
                  className="w-full border p-2 rounded text-base"
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                  placeholder="e.g., SUMMER20"
                  disabled={!!editingId}
                />
              </div>

              <div>
                <label className="block mb-1 font-medium text-sm">Discount Type</label>
                <select
                  className="w-full border p-2 rounded text-base"
                  value={form.discount_type}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      discount_type: e.target.value as "percentage" | "fixed",
                    })
                  }
                >
                  <option value="percentage">Percentage (%)</option>
                  <option value="fixed">Fixed Amount (₹)</option>
                </select>
              </div>

              <div>
                <label className="block mb-1 font-medium text-sm">
                  Discount Value {form.discount_type === "percentage" ? "(%)" : "(₹)"}
                </label>
                <input
                  type="number"
                  className="w-full border p-2 rounded text-base"
                  value={form.discount_value}
                  onChange={(e) => setForm({ ...form, discount_value: e.target.value })}
                  placeholder="0"
                  step={form.discount_type === "percentage" ? "1" : "0.01"}
                  min="0"
                />
              </div>

              <div>
                <label className="block mb-1 font-medium text-sm">
                  Max Uses (Leave empty for unlimited)
                </label>
                <input
                  type="number"
                  className="w-full border p-2 rounded text-base"
                  value={form.max_uses}
                  onChange={(e) => setForm({ ...form, max_uses: e.target.value })}
                  placeholder="e.g., 100"
                  min="1"
                />
              </div>

              <div>
                <label className="block mb-1 font-medium text-sm">Minimum Order Value (₹)</label>
                <input
                  type="number"
                  className="w-full border p-2 rounded text-base"
                  value={form.min_order_value}
                  onChange={(e) => setForm({ ...form, min_order_value: e.target.value })}
                  placeholder="0"
                  step="0.01"
                  min="0"
                />
              </div>

              <div>
                <label className="block mb-1 font-medium text-sm">Valid From</label>
                <input
                  type="date"
                  className="w-full border p-2 rounded text-base"
                  value={form.valid_from}
                  onChange={(e) => setForm({ ...form, valid_from: e.target.value })}
                />
              </div>

              <div>
                <label className="block mb-1 font-medium text-sm">Valid Until</label>
                <input
                  type="date"
                  className="w-full border p-2 rounded text-base"
                  value={form.valid_until}
                  onChange={(e) => setForm({ ...form, valid_until: e.target.value })}
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="is-active"
                  checked={form.is_active}
                  onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                  className="cursor-pointer"
                />
                <label htmlFor="is-active" className="cursor-pointer font-medium text-sm">
                  Active
                </label>
              </div>
            </div>

            <DialogFooter className="gap-2 pt-4">
              <Button
                variant="outline"
                onClick={() => setIsDialogOpen(false)}
                disabled={saving}
                className="flex-1 md:flex-none"
              >
                Cancel
              </Button>
              <Button
                onClick={handleSave}
                disabled={saving}
                className="flex-1 md:flex-none"
              >
                {saving ? "Saving..." : "Save Coupon"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  )
}
