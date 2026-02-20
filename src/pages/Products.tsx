import { useEffect, useMemo, useState } from "react"
import { useParams, Link } from "react-router-dom"
import { supabase } from "@/lib/supabase"
import { useCart } from "@/contexts/CartContext"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { toast } from "sonner"

type ProductRow = {
  id: string
  name: string
  price: number
  image_url: string | null
  category: string | null
  description: string | null
  stock: number | null
  sizes: string[] | null
}

type ProductImageRow = {
  id: string
  product_id: string
  image_url: string
  sort_order: number
}

export default function ProductDetails() {
  const { id } = useParams()
  const { addToCart } = useCart()

  const [product, setProduct] = useState<ProductRow | null>(null)
  const [images, setImages] = useState<ProductImageRow[]>([])
  const [loading, setLoading] = useState(true)

  const [selectedSize, setSelectedSize] = useState<string>("")
  const [activeImg, setActiveImg] = useState<string>("")

  useEffect(() => {
    const load = async () => {
      if (!id) return
      setLoading(true)

      try {
        const { data: p, error: pe } = await supabase
          .from("products")
          .select("*")
          .eq("id", id)
          .maybeSingle()

        if (pe) throw pe
        if (!p) {
          setProduct(null)
          setImages([])
          return
        }

        setProduct(p as ProductRow)

        const { data: imgs, error: ie } = await supabase
          .from("product_images")
          .select("id, product_id, image_url, sort_order")
          .eq("product_id", id)
          .order("sort_order", { ascending: true })
          .order("created_at", { ascending: true })

        if (ie) throw ie
        const imgRows = (imgs ?? []) as ProductImageRow[]
        setImages(imgRows)

        // ✅ active image: prefer product.image_url, else first extra image
        const first =
          (p.image_url ?? "") ||
          (imgRows[0]?.image_url ?? "") ||
          "https://via.placeholder.com/900x600?text=SVVF"
        setActiveImg(first)
      } catch (e: any) {
        console.error(e)
        toast.error(e?.message ?? "Failed to load product")
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [id])

  const allImages = useMemo(() => {
    const base = product?.image_url ? [product.image_url] : []
    const extra = images.map((x) => x.image_url)
    // remove duplicates
    const uniq = Array.from(new Set([...base, ...extra].filter(Boolean)))
    return uniq.length ? uniq : ["https://via.placeholder.com/900x600?text=SVVF"]
  }, [product, images])

  const handleAdd = () => {
    if (!product) return
    const stock = product.stock ?? 0
    if (stock <= 0) return

    const hasSizes = Array.isArray(product.sizes) && product.sizes.length > 0
    if (hasSizes && !selectedSize) {
      toast.error("Please select a size")
      return
    }

    addToCart(
      {
        id: product.id,
        name: product.name,
        price: Number(product.price),
        image_url: product.image_url ?? activeImg ?? "",
        category: product.category ?? "",
        description: product.description ?? "",
        stock: product.stock ?? 0,
        sizes: product.sizes ?? null,
      },
      hasSizes ? selectedSize : null
    )

    toast.success("Added to cart ✅")
  }

  if (loading) return <div className="p-10 text-center">Loading...</div>

  if (!product) {
    return (
      <div className="p-10 text-center text-muted-foreground">
        Product not found. <Link className="text-primary underline" to="/products">Go back</Link>
      </div>
    )
  }

  const stock = product.stock ?? 0
  const hasSizes = Array.isArray(product.sizes) && product.sizes.length > 0

  return (
    <div className="section-padding">
      <div className="container-custom max-w-4xl mx-auto">
        <Card>
          <CardContent className="p-4 md:p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Images */}
            <div className="space-y-3">
              <img
                src={activeImg || allImages[0]}
                alt={product.name}
                className="w-full h-72 md:h-96 object-cover rounded"
              />

              {/* Thumbnails (minimal UI) */}
              {allImages.length > 1 && (
                <div className="flex gap-2 overflow-x-auto">
                  {allImages.map((url) => (
                    <button
                      key={url}
                      onClick={() => setActiveImg(url)}
                      className={`border rounded overflow-hidden shrink-0 ${
                        (activeImg || allImages[0]) === url ? "border-primary" : "border-border"
                      }`}
                      style={{ width: 72, height: 72 }}
                      type="button"
                    >
                      <img src={url} className="w-full h-full object-cover" alt="thumb" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Details */}
            <div className="space-y-3">
              <h1 className="text-2xl font-bold">{product.name}</h1>
              <p className="text-muted-foreground text-sm">{product.description ?? ""}</p>

              <div className="flex items-center justify-between">
                <p className="text-xl font-bold">₹{Number(product.price).toFixed(2)}</p>
                <p className="text-xs">Stock: {stock}</p>
              </div>

              {hasSizes && (
                <div>
                  <label className="block text-sm font-medium mb-1">Select Size</label>
                  <select
                    className="w-full border rounded px-3 py-2"
                    value={selectedSize}
                    onChange={(e) => setSelectedSize(e.target.value)}
                  >
                    <option value="">-- Choose --</option>
                    {product.sizes!.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <Button className="w-full" disabled={stock <= 0} onClick={handleAdd}>
                {stock <= 0 ? "Out of Stock" : "Add to Cart"}
              </Button>

              <Link to="/products" className="block text-center text-sm text-primary hover:underline">
                ← Back to Products
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}