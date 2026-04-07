import { useEffect, useMemo, useState } from "react"
import { useNavigate, useParams } from "react-router-dom"
import { supabase } from "@/lib/supabase"
import { isAdminEmail } from "@/lib/auth"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { toast } from "sonner"

type EditableProduct = {
  id: string
  name: string
  category: string | null
  price: number
  mrp: number | null
  stock: number | null
}

export default function ScanProductEditor() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const [checkingAccess, setCheckingAccess] = useState(true)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [product, setProduct] = useState<EditableProduct | null>(null)

  const [price, setPrice] = useState<string>("")
  const [mrp, setMrp] = useState<string>("")
  const [stock, setStock] = useState<string>("0")

  const applyProductState = (row: EditableProduct) => {
    setProduct(row)
    setPrice(String(row.price ?? ""))
    setMrp(row.mrp == null ? "" : String(row.mrp))
    setStock(String(row.stock ?? 0))
  }

  const stockInt = useMemo(() => {
    const parsed = Number(stock)
    if (!Number.isFinite(parsed)) return 0
    return Math.max(0, Math.floor(parsed))
  }, [stock])

  const loadProduct = async () => {
    if (!id) {
      setError("Invalid Product")
      return
    }

    setLoading(true)
    setError(null)

    try {
      const { data } = await supabase.auth.getSession()
      const session = data.session
      const token = session?.access_token

      if (!token) {
        navigate("/", { replace: true })
        return
      }

      const res = await fetch(`/api/product/${encodeURIComponent(id)}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      const contentType = res.headers.get("content-type") ?? ""
      const hasJson = contentType.includes("application/json")
      const payload = hasJson ? await res.json() : null

      if (res.ok && payload?.product) {
        applyProductState(payload.product as EditableProduct)
        return
      }

      // Fallback to direct Supabase query if API fails (works on both dev and production)
      if (!res.ok || !hasJson) {
        const { data: localRow, error: localErr } = await supabase
          .from("products")
          .select("id,name,category,price,mrp,stock")
          .eq("id", id)
          .maybeSingle()

        if (localErr) {
          setError(localErr.message)
          setProduct(null)
          return
        }

        if (!localRow) {
          setError("Invalid Product")
          setProduct(null)
          return
        }

        applyProductState(localRow as EditableProduct)
        return
      }

      setError(payload?.error ?? "Failed to fetch product")
      setProduct(null)
    } catch {
      setError("Failed to fetch product")
      setProduct(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false

    const checkAccess = async () => {
      const { data } = await supabase.auth.getSession()
      const session = data.session
      const email = session?.user?.email ?? ""

      if (!session || !isAdminEmail(email)) {
        if (!cancelled) navigate("/", { replace: true })
        return
      }

      if (!cancelled) {
        setCheckingAccess(false)
      }
    }

    checkAccess()

    const { data: sub } = supabase.auth.onAuthStateChange((_evt, sess) => {
      const email = sess?.user?.email ?? ""
      if (!sess || !isAdminEmail(email)) {
        navigate("/", { replace: true })
      }
    })

    return () => {
      cancelled = true
      sub.subscription.unsubscribe()
    }
  }, [navigate])

  useEffect(() => {
    if (!checkingAccess) {
      loadProduct()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkingAccess, id])

  const adjustStock = (delta: number) => {
    const next = Math.max(0, stockInt + delta)
    setStock(String(next))
  }

  const saveChanges = async () => {
    if (!product) return

    setSaving(true)
    setError(null)

    const parsedPrice = Number(price)
    const parsedStock = Number(stock)

    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setSaving(false)
      setError("Please enter a valid price")
      return
    }

    if (!Number.isFinite(parsedStock) || parsedStock < 0) {
      setSaving(false)
      setError("Please enter a valid stock")
      return
    }

    try {
      const { data } = await supabase.auth.getSession()
      const token = data.session?.access_token
      if (!token) {
        navigate("/", { replace: true })
        return
      }

      const body = {
        id: product.id,
        price: parsedPrice,
        mrp: mrp.trim() === "" ? null : Number(mrp),
        stock: Math.floor(parsedStock),
      }

      const res = await fetch("/api/update-product", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      })

      const contentType = res.headers.get("content-type") ?? ""
      const hasJson = contentType.includes("application/json")
      const payload = hasJson ? await res.json() : null

      if (res.ok && payload?.product) {
        applyProductState(payload.product as EditableProduct)
        toast.success("Product updated successfully! ✓")
        return
      }

      // Fallback to direct Supabase update if API fails (works on both dev and production)
      if (!res.ok || !hasJson) {
        const { data: localUpdated, error: localErr } = await supabase
          .from("products")
          .update({
            price: body.price,
            mrp: body.mrp,
            stock: body.stock,
            updated_at: new Date().toISOString(),
          })
          .eq("id", product.id)
          .select("id,name,category,price,mrp,stock")
          .maybeSingle()

        if (localErr) {
          setError(localErr.message)
          return
        }

        if (!localUpdated) {
          setError("Invalid Product")
          return
        }

        applyProductState(localUpdated as EditableProduct)
        toast.success("Product updated successfully! ✓")
        return
      }

      setError(payload?.error ?? "Failed to update product")
    } catch {
      setError("Failed to update product")
    } finally {
      setSaving(false)
    }
  }

  if (checkingAccess || loading) {
    return (
      <div className="section-padding">
        <div className="container-custom max-w-xl py-12 text-center">Loading product...</div>
      </div>
    )
  }

  if (error === "Invalid Product") {
    return (
      <div className="section-padding">
        <div className="container-custom max-w-xl py-10">
          <Card>
            <CardHeader>
              <CardTitle>Invalid Product</CardTitle>
            </CardHeader>
            <CardContent>
              <Button onClick={() => navigate("/")}>Go Home</Button>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  if (!product) {
    return (
      <div className="section-padding">
        <div className="container-custom max-w-xl py-10">
          <Card>
            <CardHeader>
              <CardTitle>{error ?? "Unable to load product"}</CardTitle>
            </CardHeader>
            <CardContent className="flex gap-2">
              <Button variant="outline" onClick={() => navigate("/")}>Go Home</Button>
              <Button onClick={loadProduct}>Retry</Button>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  return (
    <div className="section-padding">
      <div className="container-custom max-w-xl">
        <Card>
          <CardHeader>
            <CardTitle>Scan Product Editor</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label>Product Name</Label>
              <div className="mt-1 rounded-md border bg-muted px-3 py-2 text-sm">{product.name}</div>
            </div>

            <div>
              <Label>Category</Label>
              <div className="mt-1 rounded-md border bg-muted px-3 py-2 text-sm">{product.category || "-"}</div>
            </div>

            <div>
              <Label htmlFor="scan-price">Price</Label>
              <Input
                id="scan-price"
                type="number"
                min="0"
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="scan-mrp">MRP</Label>
              <Input
                id="scan-mrp"
                type="number"
                min="0"
                step="0.01"
                value={mrp}
                onChange={(e) => setMrp(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="scan-stock">Stock</Label>
              <div className="mt-1 flex items-center gap-2">
                <Button type="button" variant="outline" onClick={() => adjustStock(-1)}>
                  -
                </Button>
                <Input
                  id="scan-stock"
                  type="number"
                  min="0"
                  step="1"
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                />
                <Button type="button" variant="outline" onClick={() => adjustStock(1)}>
                  +
                </Button>
              </div>
            </div>

            {error && <p className="text-sm text-red-600">{error}</p>}

            <Button onClick={saveChanges} disabled={saving} className="w-full">
              {saving ? "Saving..." : "Save Changes"}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
