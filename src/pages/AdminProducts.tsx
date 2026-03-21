import { useEffect, useMemo, useState, type WheelEvent } from "react"
import { supabase } from "@/lib/supabase"
import { normalizeProductImageInput, resolveProductImageUrl } from "@/lib/storage"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { toast } from "sonner"

type Product = {
  id: string
  name: string
  price: number
  mrp: number | null
  image_url: string | null
  images: string[] | null
  category: string | null
  description: string | null
  stock: number | null
  sizes: string[] | null
  created_at?: string
  updated_at?: string
}

type CategoryRow = { id: string; name: string; slug: string | null }

const PAGE_SIZE = 10
const BUCKET = "product-images"

const DEFAULT_BANGLE_SIZES = ["2-2", "2-4", "2-6", "2-8", "2-10"]

function isBangleCategory(cat?: string | null) {
  return String(cat ?? "").toLowerCase().includes("bangle")
}

function splitCsv(s: string) {
  return s
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean)
}

function unique(arr: string[]) {
  return Array.from(new Set(arr))
}

function publicUrl(path: string) {
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}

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

  // --- form
  const [form, setForm] = useState({
    name: "",
    price: "",
    mrp: "",
    stock: "",
    category: "",
    description: "",
    sizes: "", // comma separated
    image_url: "", // optional manual URL
    images: "", // optional manual extra URLs csv
  })

  const resetForm = () => {
    setForm({
      name: "",
      price: "",
      mrp: "",
      stock: "",
      category: "",
      description: "",
      sizes: "",
      image_url: "",
      images: "",
    })
    setMainFile(null)
    setExtraFiles([])
    setMainPreview("")
    setExtraPreviews([])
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
      mrp: p.mrp == null ? "" : String(p.mrp),
      stock: String(p.stock ?? 0),
      category: p.category ?? "",
      description: p.description ?? "",
      sizes: (p.sizes ?? []).join(", "),
      image_url: p.image_url ?? "",
      images: (p.images ?? []).join(", "),
    })
    setMainFile(null)
    setExtraFiles([])
    setMainPreview("")
    setExtraPreviews([])
  }

  // --- load
  const load = async (pageNum = page, qText = query) => {
    setLoading(true)
    setErrorMsg(null)

    try {
      const from = (pageNum - 1) * PAGE_SIZE
      const to = from + PAGE_SIZE

      let qy = supabase
        .from("products")
        .select("id,name,price,mrp,image_url,images,category,description,stock,sizes,created_at,updated_at")
        .order("created_at", { ascending: false })
        .range(from, to)

      const qTrim = qText.trim()
      if (qTrim) {
        const safe = qTrim.replace(/%/g, "\\%").replace(/_/g, "\\_")
        qy = qy.or(`name.ilike.%${safe}%,category.ilike.%${safe}%`)
      }

      const { data, error } = await qy
      if (error) {
        setProducts([])
        setHasNext(false)
        setErrorMsg(error.message)
        return
      }

      const rows = (data ?? []) as Product[]
      setHasNext(rows.length > PAGE_SIZE)
      setProducts(rows.slice(0, PAGE_SIZE))
    } catch (e: any) {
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
        .select("id,name,slug")
        .order("name", { ascending: true })
      if (!error) setCategories((data ?? []) as CategoryRow[])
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

  // --- files + previews
  const [mainFile, setMainFile] = useState<File | null>(null)
  const [extraFiles, setExtraFiles] = useState<File[]>([])
  const [mainPreview, setMainPreview] = useState<string>("")
  const [extraPreviews, setExtraPreviews] = useState<string[]>([])

  const preventNumberScrollChange = (e: WheelEvent<HTMLInputElement>) => {
    e.currentTarget.blur()
  }

  const handlePickMain = (f: File | null) => {
    setMainFile(f)
    if (!f) {
      setMainPreview("")
      return
    }
    const url = URL.createObjectURL(f)
    setMainPreview(url)
  }

  // ✅ append extras when user selects again
  const handlePickExtras = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return

    const newFiles = Array.from(fileList)
    setExtraFiles((prev) => [...prev, ...newFiles])

    const newPreviews = newFiles.map((f) => URL.createObjectURL(f))
    setExtraPreviews((prev) => [...prev, ...newPreviews])
  }

  const removeExtraPicked = (idx: number) => {
    setExtraFiles((prev) => prev.filter((_, i) => i !== idx))
    setExtraPreviews((prev) => prev.filter((_, i) => i !== idx))
  }

  const clearPickedExtras = () => {
    setExtraFiles([])
    setExtraPreviews([])
  }

  // --- validation
  const validate = () => {
    if (!form.name.trim()) return "Name is required"
    const price = Number(form.price)
    if (!Number.isFinite(price) || price < 0) return "Price must be valid"

    const mrpStr = form.mrp.trim()
    if (mrpStr) {
      const mrp = Number(mrpStr)
      if (!Number.isFinite(mrp) || mrp < 0) return "MRP must be valid"
      if (mrp < price) return "MRP should be >= Price"
    }

    const stock = Number(form.stock)
    if (!Number.isFinite(stock) || stock < 0) return "Stock must be valid"
    return null
  }

  async function uploadOne(productId: string, file: File, kind: "main" | "extra") {
    const ext = (file.name.split(".").pop() || "jpg").toLowerCase()
    const safeExt = ext.length > 5 ? "jpg" : ext
    const path = `${productId}/${kind}-${Date.now()}-${Math.random().toString(16).slice(2)}.${safeExt}`

    const { error } = await supabase.storage.from(BUCKET).upload(path, file, { upsert: true })
    if (error) throw error
    return publicUrl(path)
  }

  // --- save (ONE STEP)
  const save = async () => {
    const err = validate()
    if (err) return toast.error(err)

    setSaving(true)
    try {
      let productId = editing?.id

      // sizes: csv -> array
      let sizesArr = splitCsv(form.sizes)
      if (sizesArr.length === 0 && isBangleCategory(form.category)) {
        sizesArr = DEFAULT_BANGLE_SIZES
      }
      const sizes = sizesArr.length ? unique(sizesArr) : []

      const mrpVal = form.mrp.trim() ? Number(form.mrp) : null

      // 1) Create or Update base row first (to get productId)
      if (!editing) {
        const payload = {
          name: form.name.trim(),
          price: Number(form.price),
          mrp: mrpVal,
          stock: Number(form.stock),
          category: form.category.trim() || null,
          description: form.description.trim() || null,
          sizes,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }

        const { data: created, error: insertError } = await supabase
          .from("products")
          .insert(payload)
          .select("id")
          .single()

        if (insertError) throw insertError
        if (!created?.id) throw new Error("Product created but id not returned")

        productId = created.id
      } else {
        const payload = {
          name: form.name.trim(),
          price: Number(form.price),
          mrp: mrpVal,
          stock: Number(form.stock),
          category: form.category.trim() || null,
          description: form.description.trim() || null,
          sizes,
          updated_at: new Date().toISOString(),
        }

        const { data: updatedRow, error: updErr } = await supabase
          .from("products")
          .update(payload)
          .eq("id", editing.id)
          .select("id")
          .maybeSingle()
        if (updErr) throw updErr
        if (!updatedRow?.id) {
          throw new Error("Update blocked or product not found. Check product update permissions (RLS).")
        }
      }

      if (!productId) throw new Error("Missing product id")

      // 2) Upload images (if user selected files)
      let mainUrl: string | null = null
      const extraUrls: string[] = []

      if (mainFile) mainUrl = await uploadOne(productId, mainFile, "main")
      for (const f of extraFiles) {
        extraUrls.push(await uploadOne(productId, f, "extra"))
      }

      // 3) Also allow manual URLs (optional)
      const manualMain = normalizeProductImageInput(form.image_url)
      const manualExtras = splitCsv(form.images)
        .map((value) => normalizeProductImageInput(value))
        .filter(Boolean)

      // If no explicit main image exists, promote first uploaded extra as the main image.
      let promotedMainFromExtras: string | null = null
      if (!mainUrl && !manualMain && !editing?.image_url && extraUrls.length > 0) {
        promotedMainFromExtras = extraUrls[0]
      }

      const finalMain = mainUrl ?? promotedMainFromExtras ?? (manualMain ? manualMain : editing?.image_url ?? null)

      const existingExtras = editing?.images ?? []
      const mergedExtras = unique([...existingExtras, ...manualExtras, ...extraUrls])
        .filter((x) => x && x !== finalMain)

      // 4) Update row with URLs
      const { data: imageUpdatedRow, error: urlErr } = await supabase
        .from("products")
        .update({
          image_url: finalMain,
          images: mergedExtras,
          updated_at: new Date().toISOString(),
        })
        .eq("id", productId)
        .select("id")
        .maybeSingle()

      if (urlErr) throw urlErr
      if (!imageUpdatedRow?.id) {
        throw new Error("Image update blocked or product not found. Check product update permissions (RLS).")
      }

      toast.success(editing ? "Product updated ✅" : "Product created ✅")

      setEditing(null)
      resetForm()
      load(page, query)
    } catch (e: any) {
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

        {/* Editor */}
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
                <div className="text-xs text-muted-foreground mt-1">
                  Tip: categories containing “bangle” will auto-use default sizes if empty.
                </div>
              </div>

              <div>
                <label className="text-sm font-medium">Price (Selling)</label>
                <input
                  type="number"
                  className="w-full border p-2 rounded mt-1"
                  value={form.price}
                  onWheel={preventNumberScrollChange}
                  onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                />
              </div>

              <div>
                <label className="text-sm font-medium">MRP (Original)</label>
                <input
                  type="number"
                  className="w-full border p-2 rounded mt-1"
                  value={form.mrp}
                  onWheel={preventNumberScrollChange}
                  onChange={(e) => setForm((f) => ({ ...f, mrp: e.target.value }))}
                />
                <div className="text-xs text-muted-foreground mt-1">Optional. Must be ≥ Price.</div>
              </div>

              <div>
                <label className="text-sm font-medium">Stock</label>
                <input
                  type="number"
                  className="w-full border p-2 rounded mt-1"
                  value={form.stock}
                  onWheel={preventNumberScrollChange}
                  onChange={(e) => setForm((f) => ({ ...f, stock: e.target.value }))}
                />
              </div>

              <div className="md:col-span-2">
                <label className="text-sm font-medium">Sizes (comma separated)</label>
                <input
                  className="w-full border p-2 rounded mt-1"
                  placeholder="2-2, 2-4, 2-6"
                  value={form.sizes}
                  onChange={(e) => setForm((f) => ({ ...f, sizes: e.target.value }))}
                />
              </div>

              {/* Upload */}
              <div className="md:col-span-2">
                <label className="text-sm font-medium">Upload Main Image (file)</label>
                <input
                  type="file"
                  accept="image/*"
                  className="w-full border p-2 rounded mt-1"
                  onChange={(e) => handlePickMain(e.target.files?.[0] ?? null)}
                />

                {mainPreview || form.image_url ? (
                  <div className="mt-2 flex items-center gap-3">
                    <img
                      src={mainPreview || resolveProductImageUrl(form.image_url)}
                      alt="main preview"
                      className="h-20 w-20 object-cover rounded border"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setMainFile(null)
                        setMainPreview("")
                      }}
                    >
                      Remove Selected
                    </Button>
                  </div>
                ) : null}
              </div>

              <div className="md:col-span-2">
                <label className="text-sm font-medium">Upload Extra Images (multiple files)</label>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="w-full border p-2 rounded mt-1"
                  onChange={(e) => {
                    handlePickExtras(e.target.files)
                    e.currentTarget.value = ""
                  }}
                />

                {extraPreviews.length > 0 ? (
                  <div className="mt-2">
                    <div className="flex gap-2 flex-wrap">
                      {extraPreviews.map((src, idx) => (
                        <div key={src + idx} className="relative">
                          <img src={src} alt="extra preview" className="h-16 w-16 object-cover rounded border" />
                          <button
                            type="button"
                            onClick={() => removeExtraPicked(idx)}
                            className="absolute -top-2 -right-2 bg-red-600 text-white text-xs px-2 py-1 rounded"
                            title="Remove"
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="mt-2">
                      <Button type="button" variant="outline" onClick={clearPickedExtras}>
                        Clear All Selected Extras
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Optional manual URLs */}
              <div className="md:col-span-2">
                <label className="text-sm font-medium">Main Image URL (optional)</label>
                <input
                  className="w-full border p-2 rounded mt-1"
                  value={form.image_url}
                  onChange={(e) => setForm((f) => ({ ...f, image_url: e.target.value }))}
                />
                <div className="text-xs text-muted-foreground mt-1">
                  If you select a file above, upload will be used and this will be ignored.
                </div>
              </div>

              <div className="md:col-span-2">
                <label className="text-sm font-medium">Extra Image URLs (comma separated)</label>
                <input
                  className="w-full border p-2 rounded mt-1"
                  placeholder="url1.jpg, url2.jpg"
                  value={form.images}
                  onChange={(e) => setForm((f) => ({ ...f, images: e.target.value }))}
                />
                <div className="text-xs text-muted-foreground mt-1">
                  If you upload extra files above, those URLs will be saved too.
                </div>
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

        {/* List */}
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
                    {Array.isArray(p.sizes) && p.sizes.length > 0 ? (
                      <div className="text-xs text-muted-foreground">Sizes: {p.sizes.join(", ")}</div>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="font-semibold">₹{Number(p.price ?? 0).toFixed(2)}</div>
                    {p.mrp != null && p.mrp > p.price ? (
                      <div className="text-sm line-through text-muted-foreground">₹{Number(p.mrp).toFixed(2)}</div>
                    ) : null}

                    <Button size="sm" variant="outline" onClick={() => openEdit(p)}>
                      Edit
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => remove(p)}>
                      Delete
                    </Button>
                  </div>
                </div>

                {p.image_url ? (
                  <div className="text-sm">
                    <a
                      className="underline"
                      href={resolveProductImageUrl(p.image_url, p.updated_at)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      View Main Image
                    </a>
                  </div>
                ) : null}

                {Array.isArray(p.images) && p.images.length > 0 ? (
                  <div className="text-sm text-muted-foreground">Extra Images: {p.images.length}</div>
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