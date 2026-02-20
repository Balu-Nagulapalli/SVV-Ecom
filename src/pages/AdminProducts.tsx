import { useEffect, useMemo, useState } from "react"
import { supabase } from "@/lib/supabase"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { toast } from "sonner"

type Product = {
  id: string
  name: string
  price: number
  image: string | null          // ✅ NEW main field
  image_url: string | null      // ✅ keep for backward compatibility
  images: string[] | null       // ✅ extra images array
  category: string | null
  description: string | null
  stock: number | null
  created_at?: string
  updated_at?: string
}

type CategoryRow = {
  id: string
  name: string
  slug: string | null
}

const PAGE_SIZE = 10

export default function AdminProducts() {
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<CategoryRow[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const [query, setQuery] = useState("")
  const [page, setPage] = useState(1)
  const [hasNext, setHasNext] = useState(false)

  const [editing, setEditing] = useState<Product | null>(null)
  const [saving, setSaving] = useState(false)

  const [form, setForm] = useState({
    name: "",
    price: "",
    stock: "",
    category: "",
    image: "",     // ✅ main image
    images: "",    // ✅ comma separated URLs
    description: "",
  })

  const resetForm = () => {
    setForm({
      name: "",
      price: "",
      stock: "",
      category: "",
      image: "",
      images: "",
      description: "",
    })
  }

  const openCreate = () => {
    setEditing(null)
    resetForm()
  }

  const openEdit = (p: Product) => {
    setEditing(p)
    setForm({
      name: p.name ?? "",
      price: String(p.price ?? ""),
      stock: String(p.stock ?? 0),
      category: p.category ?? "",
      image: p.image ?? p.image_url ?? "",
      images: (p.images ?? []).join(", "),
      description: p.description ?? "",
    })
  }

  const load = async (pageNum = page, qText = query) => {
    setLoading(true)
    setErrorMsg(null)

    try {
      const from = (pageNum - 1) * PAGE_SIZE
      const to = from + PAGE_SIZE

      let qy = supabase
        .from("products")
        .select("id, name, price, image, image_url, images, category, description, stock, created_at, updated_at")
        .order("created_at", { ascending: false })
        .range(from, to)

      const qTrim = qText.trim()
      if (qTrim) {
        const safe = qTrim.replace(/%/g, "\\%").replace(/_/g, "\\_")
        qy = qy.or(`name.ilike.%${safe}%,category.ilike.%${safe}%`)
      }

      const { data, error } = await qy
      if (error) {
        console.error("AdminProducts load error:", error)
        setProducts([])
        setHasNext(false)
        setErrorMsg(error.message)
        return
      }

      const rows = (data ?? []) as Product[]
      setHasNext(rows.length > PAGE_SIZE)
      setProducts(rows.slice(0, PAGE_SIZE))
    } catch (e: any) {
      console.error("AdminProducts crashed:", e)
      setProducts([])
      setHasNext(false)
      setErrorMsg(e?.message ?? "Failed to load")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load(1, "")
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const loadCategories = async () => {
      const { data, error } = await supabase
        .from("categories")
        .select("id, name, slug")
        .order("name", { ascending: true })

      if (error) {
        console.warn("Categories load failed:", error)
        return
      }

      setCategories((data ?? []) as CategoryRow[])
    }

    loadCategories()
  }, [])

  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1)
      load(1, query)
    }, 350)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query])

  const nextPage = () => {
    if (!hasNext) return
    const p = page + 1
    setPage(p)
    load(p, query)
  }

  const prevPage = () => {
    if (page <= 1) return
    const p = page - 1
    setPage(p)
    load(p, query)
  }

  const validate = () => {
    if (!form.name.trim()) return "Name is required"
    const price = Number(form.price)
    if (!Number.isFinite(price) || price < 0) return "Price must be valid"
    const stock = Number(form.stock)
    if (!Number.isFinite(stock) || stock < 0) return "Stock must be valid"
    return null
  }

  const save = async () => {
    const err = validate()
    if (err) return toast.error(err)

    setSaving(true)
    try {
      const image = form.image.trim() || null

      const imagesArr =
        form.images.trim()
          ? form.images
              .split(",")
              .map((x) => x.trim())
              .filter(Boolean)
          : null

      const payload = {
        name: form.name.trim(),
        price: Number(form.price),
        stock: Number(form.stock),
        category: form.category.trim() || null,
        image,                 // ✅ new
        image_url: image,      // ✅ backward compatible
        images: imagesArr,     // ✅ extra images array
        description: form.description.trim() || null,
        updated_at: new Date().toISOString(),
      }

      if (editing) {
        const { error } = await supabase.from("products").update(payload).eq("id", editing.id)
        if (error) throw error
        toast.success("Product updated ✅")
      } else {
        const { error } = await supabase.from("products").insert({
          ...payload,
          created_at: new Date().toISOString(),
        })
        if (error) throw error
        toast.success("Product created ✅")
      }

      setEditing(null)
      resetForm()
      load(page, query)
    } catch (e: any) {
      console.error(e)
      toast.error(e?.message ?? "Save failed")
    } finally {
      setSaving(false)
    }
  }

  const remove = async (p: Product) => {
    const ok = confirm(`Delete product "${p.name}"?`)
    if (!ok) return

    const { error } = await supabase.from("products").delete().eq("id", p.id)
    if (error) toast.error(error.message)
    else {
      toast.success("Product deleted")
      load(page, query)
    }
  }

  const visible = useMemo(() => products, [products])

  return (
    <div className="section-padding">
      <div className="container-custom max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-3xl font-bold">Admin Products</h1>

          <div className="flex gap-2">
            <Button variant="outline" onClick={openCreate}>
              Add Product
            </Button>

            <Button variant="outline" onClick={() => load(page, query)} disabled={loading}>
              {loading ? "Refreshing..." : "Refresh"}
            </Button>
          </div>
        </div>

        <Card>
          <CardContent className="p-4 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-1">
                <label className="text-sm font-medium">Search (Name / Category)</label>
                <input
                  className="w-full border p-2 rounded mt-1"
                  placeholder="ex: Saree, Jewellery"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>

              <div className="md:col-span-2 flex items-end justify-between">
                <span className="text-sm text-muted-foreground">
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
            </div>

            {errorMsg && (
              <div className="text-sm text-red-600">
                <b>Error:</b> {errorMsg}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{editing ? "Edit Product" : "Create Product"}</CardTitle>
          </CardHeader>
          <CardContent className="p-4 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Name</label>
                <input
                  className="w-full border p-2 rounded mt-1"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                />
              </div>

              <div>
                <label className="text-sm font-medium">Category</label>
                <select
                  className="w-full border p-2 rounded mt-1"
                  value={form.category}
                  onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                >
                  <option value="">Select category</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.slug ?? c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-sm font-medium">Price</label>
                <input
                  type="number"
                  className="w-full border p-2 rounded mt-1"
                  value={form.price}
                  onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                />
              </div>

              <div>
                <label className="text-sm font-medium">Stock</label>
                <input
                  type="number"
                  className="w-full border p-2 rounded mt-1"
                  value={form.stock}
                  onChange={(e) => setForm((f) => ({ ...f, stock: e.target.value }))}
                />
              </div>

              <div className="md:col-span-2">
                <label className="text-sm font-medium">Main Image URL</label>
                <input
                  className="w-full border p-2 rounded mt-1"
                  value={form.image}
                  onChange={(e) => setForm((f) => ({ ...f, image: e.target.value }))}
                />
              </div>

              <div className="md:col-span-2">
                <label className="text-sm font-medium">Extra Image URLs (comma separated)</label>
                <input
                  className="w-full border p-2 rounded mt-1"
                  placeholder="url1.jpg, url2.jpg"
                  value={form.images}
                  onChange={(e) => setForm((f) => ({ ...f, images: e.target.value }))}
                />
              </div>

              <div className="md:col-span-2">
                <label className="text-sm font-medium">Description</label>
                <textarea
                  className="w-full border p-2 rounded mt-1 min-h-[90px]"
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                />
              </div>
            </div>

            <div className="flex gap-2">
              <Button onClick={save} disabled={saving}>
                {saving ? "Saving..." : editing ? "Update" : "Create"}
              </Button>

              <Button
                variant="outline"
                onClick={() => {
                  setEditing(null)
                  resetForm()
                }}
                disabled={saving}
              >
                Clear
              </Button>

              {editing && (
                <Button variant="outline" onClick={() => remove(editing)} disabled={saving}>
                  Delete
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {loading ? (
          <div className="p-10 text-center">Loading...</div>
        ) : visible.length === 0 ? (
          <div className="text-center text-muted-foreground py-10">No products found.</div>
        ) : (
          visible.map((p) => (
            <Card key={p.id}>
              <CardContent className="p-4 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <div className="font-semibold">{p.name}</div>
                    <div className="text-sm text-muted-foreground">
                      {p.category ?? "—"} • Stock: {p.stock ?? 0}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="font-semibold">₹{Number(p.price ?? 0).toFixed(2)}</div>
                    <Button size="sm" variant="outline" onClick={() => openEdit(p)}>
                      Edit
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => remove(p)}>
                      Delete
                    </Button>
                  </div>
                </div>

                {(p.image || p.image_url) ? (
                  <div className="text-sm">
                    <a className="underline" href={p.image ?? p.image_url ?? ""} target="_blank" rel="noreferrer">
                      View Main Image
                    </a>
                  </div>
                ) : null}

                {Array.isArray(p.images) && p.images.length > 0 ? (
                  <div className="text-sm text-muted-foreground">
                    Extra Images: {p.images.length}
                  </div>
                ) : null}

                {p.description ? <div className="text-sm text-muted-foreground">{p.description}</div> : null}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  )
}