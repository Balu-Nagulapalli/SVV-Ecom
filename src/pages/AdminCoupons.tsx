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

  const handleToggleActive = async (id: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from("coupons")
        .update({ is_active: !currentStatus })
        .eq("id", id)

      if (error) throw error
      
      // Update local state immediately
      setCoupons(coupons.map(c => 
        c.id === id ? { ...c, is_active: !currentStatus } : c
      ))
      
      toast.success(`Coupon ${!currentStatus ? "activated" : "deactivated"}!`)
    } catch (e: any) {
      toast.error("Failed to toggle coupon status: " + (e?.message || "Unknown error"))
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
          <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between pb-3">
            <CardTitle className="text-lg sm:text-2xl">Manage Coupons</CardTitle>
            <Button
              onClick={() => {
                resetForm()
                setIsDialogOpen(true)
              }}
              variant="default"
              size="sm"
              className="w-full sm:w-auto"
            >
              New Coupon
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
                            <button
                              onClick={() => handleToggleActive(coupon.id, coupon.is_active)}
                              className={`inline-block px-2 py-1 rounded text-xs font-semibold cursor-pointer transition-all hover:opacity-80 ${
                                coupon.is_active
                                  ? "bg-green-100 text-green-800"
                                  : "bg-red-100 text-red-800"
                              }`}
                            >
                              {coupon.is_active ? "Active" : "Inactive"}
                            </button>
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
                <div className="md:hidden space-y-2">
                  {coupons.map((coupon) => (
                    <div
                      key={coupon.id}
                      className="border border-slate-200 rounded-lg bg-white p-3"
                    >
                      {/* Code and Status Row */}
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex-1">
                          <p className="font-semibold text-base">{coupon.code}</p>
                        </div>
                        <button
                          onClick={() => handleToggleActive(coupon.id, coupon.is_active)}
                          className={`px-2 py-1 rounded text-xs font-medium cursor-pointer ${
                            coupon.is_active
                              ? "bg-green-100 text-green-700"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {coupon.is_active ? "Active" : "Inactive"}
                        </button>
                      </div>

                      {/* Simple Details */}
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-slate-600">Discount:</span>
                          <span className="font-semibold">
                            {coupon.discount_type === "percentage"
                              ? `${coupon.discount_value}%`
                              : `₹${coupon.discount_value}`}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-600">Uses:</span>
                          <span className="font-semibold">{coupon.uses_count}/{coupon.max_uses || "∞"}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-600">Valid Until:</span>
                          <span className="font-semibold">
                            {new Date(coupon.valid_until).toLocaleDateString("en-IN", {
                              month: "short",
                              day: "numeric",
                              year: "2-digit"
                            })}
                          </span>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex gap-2 mt-3">
                        <Button
                          onClick={() => openEdit(coupon)}
                          variant="outline"
                          size="sm"
                          className="flex-1 text-xs"
                        >
                          Edit
                        </Button>
                        <Button
                          onClick={() => handleDelete(coupon.id)}
                          variant="destructive"
                          size="sm"
                          className="flex-1 text-xs"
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
          <DialogContent className="max-w-full sm:max-w-md mx-2 sm:mx-0 p-4 sm:p-6">
            <DialogHeader>
              <DialogTitle>{editingId ? "Edit Coupon" : "Create Coupon"}</DialogTitle>
            </DialogHeader>

            <div className="space-y-3 max-h-[65vh] overflow-y-auto">
              <div>
                <label className="block mb-1 text-sm font-medium">Code</label>
                <input
                  type="text"
                  className="w-full border border-slate-300 p-2 rounded text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                  placeholder="SUMMER20"
                  disabled={!!editingId}
                />
              </div>

              <div>
                <label className="block mb-1 text-sm font-medium">Discount Type</label>
                <select
                  className="w-full border border-slate-300 p-2 rounded text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary"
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
                <label className="block mb-1 text-sm font-medium">Discount Value</label>
                <input
                  type="number"
                  className="w-full border border-slate-300 p-2 rounded text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  value={form.discount_value}
                  onChange={(e) => setForm({ ...form, discount_value: e.target.value })}
                  placeholder="0"
                  step={form.discount_type === "percentage" ? "1" : "0.01"}
                  min="0"
                />
              </div>

              <div>
                <label className="block mb-1 text-sm font-medium">Max Uses</label>
                <input
                  type="number"
                  className="w-full border border-slate-300 p-2 rounded text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  value={form.max_uses}
                  onChange={(e) => setForm({ ...form, max_uses: e.target.value })}
                  placeholder="Leave empty for unlimited"
                  min="1"
                />
              </div>

              <div>
                <label className="block mb-1 text-sm font-medium">Min Order Value (₹)</label>
                <input
                  type="number"
                  className="w-full border border-slate-300 p-2 rounded text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  value={form.min_order_value}
                  onChange={(e) => setForm({ ...form, min_order_value: e.target.value })}
                  placeholder="0"
                  step="0.01"
                  min="0"
                />
              </div>

              <div>
                <label className="block mb-1 text-sm font-medium">Valid From</label>
                <input
                  type="date"
                  className="w-full border border-slate-300 p-2 rounded text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  value={form.valid_from}
                  onChange={(e) => setForm({ ...form, valid_from: e.target.value })}
                />
              </div>

              <div>
                <label className="block mb-1 text-sm font-medium">Valid Until</label>
                <input
                  type="date"
                  className="w-full border border-slate-300 p-2 rounded text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  value={form.valid_until}
                  onChange={(e) => setForm({ ...form, valid_until: e.target.value })}
                />
              </div>

              <div className="border-t pt-3">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="is-active"
                    checked={form.is_active}
                    onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                    className="cursor-pointer rounded"
                  />
                  <label htmlFor="is-active" className="cursor-pointer text-sm font-medium">
                    Active
                  </label>
                </div>
              </div>
            </div>

            <DialogFooter className="gap-2 pt-3 flex flex-col-reverse sm:flex-row">
              <Button
                variant="outline"
                onClick={() => setIsDialogOpen(false)}
                disabled={saving}
                size="sm"
              >
                Cancel
              </Button>
              <Button
                onClick={handleSave}
                disabled={saving}
                size="sm"
              >
                {saving ? "Saving..." : "Save"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  )
}
