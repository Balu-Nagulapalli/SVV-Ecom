import { useEffect, useMemo, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { supabase } from "@/lib/supabase"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { useCart } from "@/contexts/CartContext"
import { toast } from "sonner"

type ProductRow = {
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
}

function calcDiscountPct(mrp: number, price: number) {
  if (!Number.isFinite(mrp) || !Number.isFinite(price) || mrp <= 0) return null
  if (mrp <= price) return null
  return Math.round(((mrp - price) / mrp) * 100)
}

export default function ProductDetails() {
  const { id } = useParams()
  const { addToCart } = useCart()

  const [loading, setLoading] = useState(true)
  const [product, setProduct] = useState<ProductRow | null>(null)

  const [selectedImage, setSelectedImage] = useState<string>("")
  const [selectedSize, setSelectedSize] = useState<string>("")

  const images = useMemo(() => {
    if (!product) return []
    const list: string[] = []
    if (product.image_url) list.push(product.image_url)
    if (Array.isArray(product.images)) {
      for (const x of product.images) if (x && !list.includes(x)) list.push(x)
    }
    return list
  }, [product])

  useEffect(() => {
    const load = async () => {
      if (!id) return

      setLoading(true)
      try {
        const { data, error } = await supabase
          .from("products")
          .select("id,name,price,mrp,image_url,images,category,description,stock,sizes")
          .eq("id", id)
          .single()

        if (error) throw error

        const row = data as ProductRow
        setProduct(row)

        const firstImg =
          row.image_url ||
          (Array.isArray(row.images) && row.images.length ? row.images[0] : "") ||
          ""
        setSelectedImage(firstImg)
        setSelectedSize("")
      } catch (e: any) {
        console.error(e)
        toast.error(e?.message ?? "Failed to load product")
        setProduct(null)
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [id])

  const handleAdd = () => {
    if (!product) return

    const stock = product.stock ?? 0
    if (stock <= 0) return

    const hasSizes = Array.isArray(product.sizes) && product.sizes.length > 0
    const chosen = selectedSize.trim()

    if (hasSizes && !chosen) {
      toast.error("Please select a size")
      return
    }

    addToCart(
      {
        id: product.id,
        name: product.name,
        price: Number(product.price),
        image_url: product.image_url ?? "",
        category: product.category ?? "",
        description: product.description ?? "",
        stock: product.stock ?? 0,
        sizes: product.sizes ?? null,
      },
      hasSizes ? chosen : null
    )

    toast.success(`Added ✅${hasSizes ? ` (${chosen})` : ""}`)
    if (hasSizes) setSelectedSize("")
  }

  if (loading) return <div className="p-10 text-center">Loading...</div>

  if (!product) {
    return (
      <div className="p-10 text-center text-muted-foreground">
        Product not found.
        <div className="mt-4">
          <Link to="/products">
            <Button variant="outline">Back to Products</Button>
          </Link>
        </div>
      </div>
    )
  }

  const stock = product.stock ?? 0
  const hasSizes = Array.isArray(product.sizes) && product.sizes.length > 0

  const price = Number(product.price)
  const mrp = product.mrp == null ? null : Number(product.mrp)
  const pct = mrp != null ? calcDiscountPct(mrp, price) : null

  return (
    <div className="section-padding">
      <div className="container-custom grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* LEFT: Images */}
        <Card>
          <CardContent className="p-4 space-y-3">
            <img
              src={selectedImage || "https://via.placeholder.com/900x700?text=SVVF"}
              alt={product.name}
              className="w-full h-[380px] md:h-[460px] object-cover rounded"
            />

            {images.length > 1 && (
              <div className="flex gap-3 overflow-x-auto pb-1">
                {images.map((img, i) => (
                  <button
                    key={img + i}
                    type="button"
                    onClick={() => setSelectedImage(img)}
                    className={`shrink-0 rounded border ${
                      selectedImage === img ? "border-primary" : "border-border"
                    }`}
                    title="View image"
                  >
                    <img src={img} alt={`thumb-${i}`} className="h-20 w-20 object-cover rounded" />
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* RIGHT: Details */}
        <Card>
          <CardContent className="p-6 space-y-3">
            <h1 className="text-2xl font-bold">{product.name}</h1>
            <p className="text-sm text-muted-foreground">{product.description ?? ""}</p>

            {/* Price block */}
            <div className="flex items-baseline gap-2">
              <div className="text-2xl font-bold">₹{price.toFixed(2)}</div>
              {mrp != null && mrp > price ? (
                <div className="text-sm line-through text-muted-foreground">₹{mrp.toFixed(2)}</div>
              ) : null}
              {pct != null ? (
                <span className="text-xs px-2 py-1 rounded bg-green-600 text-white">{pct}% OFF</span>
              ) : null}
            </div>

            <div className="text-xs">Stock: {stock}</div>

            {hasSizes && (
              <div className="pt-2">
                <label className="block text-xs font-medium mb-1">Select Size</label>
                <select
                  className="w-full border rounded px-2 py-2 text-sm"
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

            <Link to="/products">
              <Button variant="outline" className="w-full">
                Back to Products
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}