import { useEffect, useMemo, useRef, useState, type WheelEvent } from "react"
import { useNavigate } from "react-router-dom"
import { supabase } from "@/lib/supabase"
import { compressImage } from "../utils/compressImage"
import { normalizeProductImageInput, resolveProductImageUrl } from "@/lib/storage"
import QRCode from "qrcode"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { toast } from "sonner"
import { useLanguage } from "@/contexts/LanguageContext"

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
  const navigate = useNavigate()
  const { t } = useLanguage()
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<CategoryRow[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const [query, setQuery] = useState("")
  const [page, setPage] = useState(1)
  const [hasNext, setHasNext] = useState(false)

  const [editing, setEditing] = useState<Product | null>(null)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [qrProduct, setQrProduct] = useState<Product | null>(null)
  const [qrDataUrl, setQrDataUrl] = useState("")
  const [qrLoading, setQrLoading] = useState(false)

  // --- crop modal
  const [cropOpen, setCropOpen] = useState(false)
  const [cropFile, setCropFile] = useState<File | null>(null)
  const [cropImageSrc, setCropImageSrc] = useState<string>("")
  const [cropKind, setCropKind] = useState<"main" | "extra" | null>(null)
  const [cropIdx, setCropIdx] = useState<number | null>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const cropImageRef = useRef<HTMLImageElement>(null)
  const cropDisplayRef = useRef<HTMLCanvasElement>(null)
  const [cropSelection, setCropSelection] = useState({ x: 0, y: 0, w: 0, h: 0 })
  const cropMouseDown = useRef(false)
  const cropStartX = useRef(0)
  const cropStartY = useRef(0)
  const cropCurrentX = useRef(0)
  const cropCurrentY = useRef(0)
  const cropAnimationFrame = useRef<number | null>(null)
  const cropImageDims = useRef({ naturalWidth: 0, naturalHeight: 0, displayWidth: 0, displayHeight: 0 })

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

  // Cleanup animation frame on unmount or when crop modal closes
  useEffect(() => {
    return () => {
      if (cropAnimationFrame.current !== null) {
        cancelAnimationFrame(cropAnimationFrame.current)
      }
      cropMouseDown.current = false
    }
  }, [])

  // Create image URL when crop file changes
  useEffect(() => {
    if (cropFile) {
      const url = URL.createObjectURL(cropFile)
      setCropImageSrc(url)
      return () => {
        URL.revokeObjectURL(url)
      }
    } else {
      setCropImageSrc("")
    }
  }, [cropFile])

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
    if (!f) {
      setMainFile(null)
      setMainPreview("")
      return
    }
    // Show preview without opening crop modal yet
    const url = URL.createObjectURL(f)
    setMainFile(f)
    setMainPreview(url)
  }

  const openCropModal = (file: File, kind: "main" | "extra", idx?: number) => {
    // Reset crop state for new file
    setCropSelection({ x: 0, y: 0, w: 0, h: 0 })
    cropMouseDown.current = false
    cropStartX.current = 0
    cropStartY.current = 0
    cropCurrentX.current = 0
    cropCurrentY.current = 0
    
    setCropFile(file)
    setCropKind(kind)
    if (idx !== undefined) setCropIdx(idx)
    setCropOpen(true)
  }

  const resetCropToDefault = () => {
    if (!cropImageRef.current || !cropDisplayRef.current) return
    
    // Stop any ongoing drag
    cropMouseDown.current = false
    if (cropAnimationFrame.current !== null) {
      cancelAnimationFrame(cropAnimationFrame.current)
      cropAnimationFrame.current = null
    }
    
    const img = cropImageRef.current
    const displayCanvas = cropDisplayRef.current
    
    // Use stored dimensions if canvas dimensions are 0
    let displayWidth = displayCanvas.width
    let displayHeight = displayCanvas.height
    
    if (displayWidth === 0 || displayHeight === 0) {
      displayWidth = cropImageDims.current.displayWidth
      displayHeight = cropImageDims.current.displayHeight
    }
    
    if (displayWidth === 0 || displayHeight === 0) return
    
    // Reset to 80% centered area
    const defaultW = displayWidth * 0.8
    const defaultH = displayHeight * 0.8
    const defaultX = (displayWidth - defaultW) / 2
    const defaultY = (displayHeight - defaultH) / 2
    
    const defaultSelection = { x: defaultX, y: defaultY, w: defaultW, h: defaultH }
    setCropSelection(defaultSelection)
    drawCropPreview(img, displayCanvas, defaultSelection)
  }

  // ✅ append extras when user selects again - just show preview
  const handlePickExtras = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return

    const newFiles = Array.from(fileList)
    setExtraFiles((prev) => [...prev, ...newFiles])

    const newPreviews = newFiles.map((f) => URL.createObjectURL(f))
    setExtraPreviews((prev) => [...prev, ...newPreviews])
  }

  // Crop handlers
  const drawCropPreview = (img: HTMLImageElement, canvas: HTMLCanvasElement, selection: { x: number; y: number; w: number; h: number }) => {
    if (!canvas || !canvas.getContext) return
    const dCtx = canvas.getContext("2d")
    if (!dCtx) return

    const displayWidth = canvas.width
    const displayHeight = canvas.height
    if (displayWidth === 0 || displayHeight === 0) return
    
    const naturalWidth = img.naturalWidth
    const naturalHeight = img.naturalHeight

    dCtx.clearRect(0, 0, displayWidth, displayHeight)
    dCtx.drawImage(img, 0, 0, displayWidth, displayHeight)

    // Draw semi-transparent dark overlay
    dCtx.fillStyle = "rgba(0, 0, 0, 0.5)"
    dCtx.fillRect(0, 0, displayWidth, displayHeight)

    // Clear crop area
    dCtx.clearRect(selection.x, selection.y, selection.w, selection.h)
    dCtx.drawImage(
      img,
      (selection.x / displayWidth) * naturalWidth,
      (selection.y / displayHeight) * naturalHeight,
      (selection.w / displayWidth) * naturalWidth,
      (selection.h / displayHeight) * naturalHeight,
      selection.x,
      selection.y,
      selection.w,
      selection.h
    )

    // Draw grid lines
    dCtx.strokeStyle = "rgba(255, 255, 255, 0.5)"
    dCtx.lineWidth = 1
    for (let i = 1; i < 3; i++) {
      dCtx.beginPath()
      dCtx.moveTo((selection.x + (selection.w / 3) * i), selection.y)
      dCtx.lineTo((selection.x + (selection.w / 3) * i), selection.y + selection.h)
      dCtx.stroke()

      dCtx.beginPath()
      dCtx.moveTo(selection.x, selection.y + (selection.h / 3) * i)
      dCtx.lineTo(selection.x + selection.w, selection.y + (selection.h / 3) * i)
      dCtx.stroke()
    }

    // Draw selection border
    dCtx.strokeStyle = "rgba(255, 255, 255, 0.8)"
    dCtx.lineWidth = 2
    dCtx.strokeRect(selection.x, selection.y, selection.w, selection.h)
  }

  const handleCropMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!cropDisplayRef.current) return
    cropMouseDown.current = true
    const rect = cropDisplayRef.current.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    
    // Scale coordinates from displayed size to logical canvas size
    const scaleX = cropImageDims.current.displayWidth / rect.width
    const scaleY = cropImageDims.current.displayHeight / rect.height
    
    cropStartX.current = x * scaleX
    cropStartY.current = y * scaleY
    cropCurrentX.current = x * scaleX
    cropCurrentY.current = y * scaleY
    
    // Start animation frame loop
    cropAnimationFrame.current = requestAnimationFrame(drawCropFrame)
  }

  const drawCropFrame = () => {
    if (!cropMouseDown.current || !cropImageRef.current || !cropDisplayRef.current) return
    
    const x = cropStartX.current
    const y = cropStartY.current
    const w = Math.max(0, cropCurrentX.current - x)
    const h = Math.max(0, cropCurrentY.current - y)
    
    drawCropPreview(cropImageRef.current, cropDisplayRef.current, { x, y, w, h })
    
    if (cropMouseDown.current) {
      cropAnimationFrame.current = requestAnimationFrame(drawCropFrame)
    }
  }

  const handleCropMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!cropMouseDown.current || !cropDisplayRef.current) return
    
    const rect = cropDisplayRef.current.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    
    // Scale coordinates from displayed size to logical canvas size
    const scaleX = cropImageDims.current.displayWidth / rect.width
    const scaleY = cropImageDims.current.displayHeight / rect.height
    
    cropCurrentX.current = x * scaleX
    cropCurrentY.current = y * scaleY
  }

  const handleCropMouseUp = () => {
    if (!cropMouseDown.current) return
    cropMouseDown.current = false
    
    if (cropAnimationFrame.current !== null) {
      cancelAnimationFrame(cropAnimationFrame.current)
      cropAnimationFrame.current = null
    }
    
    // Update state with final selection
    const x = cropStartX.current
    const y = cropStartY.current
    const w = Math.max(0, cropCurrentX.current - x)
    const h = Math.max(0, cropCurrentY.current - y)
    setCropSelection({ x, y, w, h })
  }

  // Touch event handlers for mobile
  const handleCropTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (!cropDisplayRef.current || e.touches.length === 0) return
    cropMouseDown.current = true
    const rect = cropDisplayRef.current.getBoundingClientRect()
    const touch = e.touches[0]
    const x = touch.clientX - rect.left
    const y = touch.clientY - rect.top
    
    // Scale coordinates from displayed size to logical canvas size
    const scaleX = cropImageDims.current.displayWidth / rect.width
    const scaleY = cropImageDims.current.displayHeight / rect.height
    
    cropStartX.current = x * scaleX
    cropStartY.current = y * scaleY
    cropCurrentX.current = x * scaleX
    cropCurrentY.current = y * scaleY
    
    // Start animation frame loop
    cropAnimationFrame.current = requestAnimationFrame(drawCropFrame)
  }

  const handleCropTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (!cropMouseDown.current || !cropDisplayRef.current || e.touches.length === 0) return
    
    const rect = cropDisplayRef.current.getBoundingClientRect()
    const touch = e.touches[0]
    const x = touch.clientX - rect.left
    const y = touch.clientY - rect.top
    
    // Scale coordinates from displayed size to logical canvas size
    const scaleX = cropImageDims.current.displayWidth / rect.width
    const scaleY = cropImageDims.current.displayHeight / rect.height
    
    cropCurrentX.current = x * scaleX
    cropCurrentY.current = y * scaleY
  }

  const handleCropTouchEnd = () => {
    if (!cropMouseDown.current) return
    cropMouseDown.current = false
    
    if (cropAnimationFrame.current !== null) {
      cancelAnimationFrame(cropAnimationFrame.current)
      cropAnimationFrame.current = null
    }
    
    // Update state with final selection
    const x = cropStartX.current
    const y = cropStartY.current
    const w = Math.max(0, cropCurrentX.current - x)
    const h = Math.max(0, cropCurrentY.current - y)
    setCropSelection({ x, y, w, h })
  }

  const handleCropConfirm = async () => {
    if (!cropFile || !canvasRef.current || !cropImageRef.current) return

    try {
      const img = cropImageRef.current
      const canvas = canvasRef.current
      const displayWidth = cropImageDims.current.displayWidth
      const displayHeight = cropImageDims.current.displayHeight

      canvas.width = cropSelection.w * (img.naturalWidth / displayWidth)
      canvas.height = cropSelection.h * (img.naturalHeight / displayHeight)

      const ctx = canvas.getContext("2d")
      if (!ctx) return

      ctx.drawImage(
        img,
        (cropSelection.x / displayWidth) * img.naturalWidth,
        (cropSelection.y / displayHeight) * img.naturalHeight,
        (cropSelection.w / displayWidth) * img.naturalWidth,
        (cropSelection.h / displayHeight) * img.naturalHeight,
        0,
        0,
        canvas.width,
        canvas.height
      )

      canvas.toBlob((blob) => {
        if (!blob) return
        const croppedFile = new File([blob], cropFile.name, { type: "image/jpeg" })
        const url = URL.createObjectURL(croppedFile)

        if (cropKind === "main") {
          setMainFile(croppedFile)
          setMainPreview(url)
        } else if (cropKind === "extra" && cropIdx !== null) {
          setExtraFiles((prev) => {
            const updated = [...prev]
            updated[cropIdx] = croppedFile
            return updated
          })
          setExtraPreviews((prev) => {
            const updated = [...prev]
            updated[cropIdx] = url
            return updated
          })
        }

        setCropOpen(false)
        setCropFile(null)
        setCropKind(null)
        setCropIdx(null)
        setCropSelection({ x: 0, y: 0, w: 0, h: 0 })
      }, "image/jpeg", 0.9)
    } catch (e: any) {
      toast.error("Crop failed: " + (e?.message ?? "Unknown error"))
    }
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
    const compressedFile = await compressImage(file)
    const ext = (file.name.split(".").pop() || "jpg").toLowerCase()
    const safeExt = ext.length > 5 ? "jpg" : ext
    const path = `${productId}/${kind}-${Date.now()}-${Math.random().toString(16).slice(2)}.${safeExt}`

    const { error } = await supabase.storage.from(BUCKET).upload(path, compressedFile, { upsert: true })
    if (error) throw error
    return publicUrl(path)
  }

  // --- save (ONE STEP)
  const save = async () => {
    const err = validate()
    if (err) return toast.error(err)

    setSaving(true)
    setUploading(true)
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
      setUploading(false)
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

  const getScanUrl = (productId: string) => `https://svvfancystores.app/scan/${productId}`

  const openQrModal = async (p: Product) => {
    setQrProduct(p)
    setQrLoading(true)
    setQrDataUrl("")
    try {
      const dataUrl = await QRCode.toDataURL(getScanUrl(p.id), {
        width: 320,
        margin: 1,
      })
      setQrDataUrl(dataUrl)
    } catch {
      toast.error("Failed to generate QR")
    } finally {
      setQrLoading(false)
    }
  }

  const copyScanUrl = async () => {
    if (!qrProduct) return
    try {
      await navigator.clipboard.writeText(getScanUrl(qrProduct.id))
      toast.success("Scan URL copied")
    } catch {
      toast.error("Failed to copy URL")
    }
  }

  const visible = useMemo(() => products, [products])

  return (
    <div className="section-padding">
      <div className="container-custom max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-3xl font-bold">{t("admin_products.title")}</h1>

          <div className="flex gap-2">
            <Button variant="outline" onClick={openCreate} size="sm">
              {t("admin_products.add")}
            </Button>
            <Button variant="outline" onClick={() => load(page, query)} disabled={loading} size="sm">
              {loading ? `${t("common.loading")}...` : t("admin_products.refresh")}
            </Button>
          </div>
        </div>

        <Card>
          <CardContent className="p-4 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-1">
                <label className="text-sm font-medium">{t("admin_products.search_label")}</label>
                <input
                  className="w-full border p-2 rounded mt-1"
                  placeholder={t("admin_products.search_placeholder")}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>

              <div className="md:col-span-2 flex items-end justify-between">
                <span className="text-sm text-muted-foreground">
                  {t("admin_products.page")} <b>{page}</b>
                </span>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={prevPage} disabled={loading || page <= 1}>
                    {t("admin_products.prev")}
                  </Button>
                  <Button size="sm" variant="outline" onClick={nextPage} disabled={loading || !hasNext}>
                    {t("admin_products.next")}
                  </Button>
                </div>
              </div>
            </div>

            {errorMsg && (
              <div className="text-sm text-red-600">
                <b>{t("admin_products.error")}</b> {errorMsg}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Editor */}
        <Card>
          <CardHeader>
            <CardTitle>{editing ? t("admin_products.edit") : t("admin_products.create")}</CardTitle>
          </CardHeader>

          <CardContent className="p-4 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">{t("admin_products.name")}</label>
                <input
                  className="w-full border p-2 rounded mt-1"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                />
              </div>

              <div>
                <label className="text-sm font-medium">{t("admin_products.category")}</label>
                <select
                  className="w-full border p-2 rounded mt-1"
                  value={form.category}
                  onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                >
                  <option value="">{t("admin_products.select_category")}</option>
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
                <label className="text-sm font-medium">{t("admin_products.price")}</label>
                <input
                  type="number"
                  className="w-full border p-2 rounded mt-1"
                  value={form.price}
                  onWheel={preventNumberScrollChange}
                  onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                />
              </div>

              <div>
                <label className="text-sm font-medium">{t("admin_products.mrp")}</label>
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
                <label className="text-sm font-medium">{t("admin_products.stock")}</label>
                <input
                  type="number"
                  className="w-full border p-2 rounded mt-1"
                  value={form.stock}
                  onWheel={preventNumberScrollChange}
                  onChange={(e) => setForm((f) => ({ ...f, stock: e.target.value }))}
                />
              </div>

              <div className="md:col-span-2">
                <label className="text-sm font-medium">{t("admin_products.sizes")}</label>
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
                  <div className="mt-2 flex flex-col gap-2">
                    <div className="relative inline-block">
                      <img
                        src={mainPreview || resolveProductImageUrl(form.image_url)}
                        alt="main preview"
                        className="h-24 w-24 object-cover rounded border cursor-pointer hover:opacity-80 transition"
                        onClick={() => {
                          if (mainFile) openCropModal(mainFile, "main")
                        }}
                      />
                      <div className="text-xs text-muted-foreground mt-1">{t("admin_products.click_crop")}</div>
                    </div>
                    <div className="flex gap-2">
                      {mainFile && (
                        <Button
                          type="button"
                          variant="default"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          onClick={() => openCropModal(mainFile, "main")}
                        >
                          {t("admin_products.crop")}
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        className="h-7 px-2 text-xs"
                        onClick={() => {
                          setMainFile(null)
                          setMainPreview("")
                        }}
                      >
                        {t("admin_products.remove")}
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="md:col-span-2">
                <label className="text-sm font-medium">{t("admin_products.upload_extra")}</label>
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
                        <div key={src + idx} className="relative group">
                          <img
                            src={src}
                            alt="extra preview"
                            className="h-20 w-20 object-cover rounded border cursor-pointer hover:opacity-80 transition"
                            onClick={() => {
                              if (idx < extraFiles.length) openCropModal(extraFiles[idx], "extra", idx)
                            }}
                          />
                          <div className="text-xs text-muted-foreground text-center">{t("admin_products.click_crop")}</div>
                          <button
                            type="button"
                            onClick={() => removeExtraPicked(idx)}
                            className="absolute -top-2 -right-2 bg-red-600 text-white text-xs px-2 py-1 rounded"
                            title="Remove"
                          >
                            {t("admin_products.remove")}
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="mt-2 flex gap-2 flex-wrap">
                      {extraFiles.map((file, idx) => (
                        <Button
                          key={idx}
                          type="button"
                          variant="default"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          onClick={() => openCropModal(file, "extra", idx)}
                        >
                          {t("admin_products.crop")} #{idx + 1}
                        </Button>
                      ))}
                      <Button type="button" variant="outline" size="sm" className="h-7 px-2 text-xs" onClick={clearPickedExtras}>
                        {t("admin_products.clear_all")}
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Optional manual URLs */}
              <div className="md:col-span-2">
                <label className="text-sm font-medium">{t("admin_products.image_url_label")}</label>
                <input
                  className="w-full border p-2 rounded mt-1"
                  value={form.image_url}
                  onChange={(e) => setForm((f) => ({ ...f, image_url: e.target.value }))}
                />
                <div className="text-xs text-muted-foreground mt-1">
                  {t("admin_products.image_url_hint")}
                </div>
              </div>

              <div className="md:col-span-2">
                <label className="text-sm font-medium">{t("admin_products.extra_urls")}</label>
                <input
                  className="w-full border p-2 rounded mt-1"
                  placeholder="url1.jpg, url2.jpg"
                  value={form.images}
                  onChange={(e) => setForm((f) => ({ ...f, images: e.target.value }))}
                />
                <div className="text-xs text-muted-foreground mt-1">
                  {t("admin_products.extra_urls_hint")}
                </div>
              </div>

              <div className="md:col-span-2">
                <label className="text-sm font-medium">{t("admin_products.description_label")}</label>
                <textarea
                  className="w-full border p-2 rounded mt-1 min-h-[90px]"
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                />
              </div>
            </div>

            <div className="flex gap-2 flex-wrap">
              <Button onClick={save} disabled={saving || uploading} variant="default" size="sm">
                {uploading ? t("admin_products.uploading") : saving ? t("admin_products.saving") : editing ? t("admin_products.update_btn") : t("admin_products.create_btn")}
              </Button>

              <Button
                variant="outline"
                onClick={() => {
                  setEditing(null)
                  resetForm()
                }}
                disabled={saving}
                size="sm"
              >
                {t("admin_products.clear")}
              </Button>

              {editing && (
                <Button variant="outline" onClick={() => openQrModal(editing)} disabled={saving} size="sm">
                  Generate QR
                </Button>
              )}

              {editing && (
                <Button variant="destructive" onClick={() => remove(editing)} disabled={saving} size="sm">
                  {t("admin_products.delete_btn")}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* List */}
        {loading ? (
          <div className="p-10 text-center">{t("common.loading")}</div>
        ) : visible.length === 0 ? (
          <div className="text-center text-muted-foreground py-10">{t("admin_products.no_products")}</div>
        ) : (
          <>
            <Dialog
              open={Boolean(qrProduct)}
              onOpenChange={(open) => {
                if (!open) {
                  setQrProduct(null)
                  setQrDataUrl("")
                  setQrLoading(false)
                }
              }}
            >
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>Product QR</DialogTitle>
                </DialogHeader>

                <div className="space-y-3">
                  <div className="text-sm">
                    <div className="font-medium">{qrProduct?.name ?? ""}</div>
                    <div className="text-muted-foreground break-all">{qrProduct ? getScanUrl(qrProduct.id) : ""}</div>
                  </div>

                  <div className="rounded-md border p-3 flex justify-center bg-white">
                    {qrLoading ? (
                      <div className="text-sm text-muted-foreground py-12">Generating QR...</div>
                    ) : qrDataUrl ? (
                      <img src={qrDataUrl} alt="Product QR" className="h-64 w-64 max-w-full" />
                    ) : (
                      <div className="text-sm text-red-600 py-12">Failed to generate QR</div>
                    )}
                  </div>
                </div>

                <DialogFooter className="flex-wrap gap-2">
                  <Button type="button" variant="outline" onClick={copyScanUrl} disabled={!qrProduct} size="sm">
                    Copy URL
                  </Button>
                  {qrDataUrl && qrProduct ? (
                    <a href={qrDataUrl} download={`scan-${qrProduct.id}.png`}>
                      <Button type="button" variant="outline" size="sm">Download QR</Button>
                    </a>
                  ) : null}
                  {qrProduct ? (
                    <a href={getScanUrl(qrProduct.id)} target="_blank" rel="noreferrer">
                      <Button type="button" size="sm">Open Scan URL</Button>
                    </a>
                  ) : null}
                </DialogFooter>
              </DialogContent>
            </Dialog>

            {/* Grid Crop Modal */}
            <Dialog open={cropOpen} onOpenChange={setCropOpen}>
              <DialogContent className="max-w-2xl w-full max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>{t("admin_products.crop_title")}</DialogTitle>
                </DialogHeader>
                <div className="flex flex-col gap-4">
                  <div className="bg-black rounded overflow-hidden relative w-full">
                    {cropFile && (
                      <>
                        <img
                          key={cropFile && `crop-${cropFile.size}-${cropFile.lastModified}`}
                          ref={cropImageRef}
                          src={cropImageSrc}
                          alt="crop source"
                          style={{ display: "none" }}
                          onLoad={() => {
                            if (!cropImageRef.current || !cropDisplayRef.current) return
                            const img = cropImageRef.current
                            const displayCanvas = cropDisplayRef.current
                            const displayWidth = Math.min(500, img.naturalWidth, window.innerWidth - 40)
                            const displayHeight = (displayWidth / img.naturalWidth) * img.naturalHeight
                            displayCanvas.width = displayWidth
                            displayCanvas.height = displayHeight
                            cropImageDims.current = {
                              naturalWidth: img.naturalWidth,
                              naturalHeight: img.naturalHeight,
                              displayWidth,
                              displayHeight,
                            }
                            // Initialize a centered default crop area (50% of image)
                            const defaultW = displayWidth * 0.8
                            const defaultH = displayHeight * 0.8
                            const defaultX = (displayWidth - defaultW) / 2
                            const defaultY = (displayHeight - defaultH) / 2
                            setCropSelection({ x: defaultX, y: defaultY, w: defaultW, h: defaultH })
                            drawCropPreview(img, displayCanvas, { x: defaultX, y: defaultY, w: defaultW, h: defaultH })
                          }}
                        />
                        <canvas
                          ref={cropDisplayRef}
                          onMouseDown={handleCropMouseDown}
                          onMouseMove={handleCropMouseMove}
                          onMouseUp={handleCropMouseUp}
                          onMouseLeave={handleCropMouseUp}
                          onTouchStart={handleCropTouchStart}
                          onTouchMove={handleCropTouchMove}
                          onTouchEnd={handleCropTouchEnd}
                          style={{ cursor: "crosshair", display: "block", maxWidth: "100%", width: "100%", height: "auto" }}
                        />
                      </>
                    )}
                  </div>
                  <canvas
                    ref={canvasRef}
                    style={{ display: "none" }}
                  />
                  <div className="text-xs text-muted-foreground">
                    {t("admin_products.crop_tip")}
                  </div>
                </div>
                <DialogFooter className="flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={resetCropToDefault}
                    title="Reset crop to default position"
                  >
                    {t("admin_products.crop_reset")}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setCropOpen(false)
                      setCropFile(null)
                      setCropKind(null)
                      setCropSelection({ x: 0, y: 0, w: 0, h: 0 })
                    }}
                    size="sm"
                  >
                    {t("common.cancel")}
                  </Button>
                  <Button 
                    onClick={handleCropConfirm} 
                    disabled={cropSelection.w === 0 || cropSelection.h === 0} 
                    size="sm"
                  >
                    {t("admin_products.crop_confirm")}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            {visible.map((p) => (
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
                    <Button size="sm" variant="default" onClick={() => openQrModal(p)}>
                      Generate QR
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
            ))}
          </>
        )}
      </div>
    </div>
  )
}