import { useEffect, useState } from "react"
import { supabase } from "../lib/supabase"
import { Link, useNavigate } from "react-router-dom"

export default function Shop() {
  const [products, setProducts] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [categories, setCategories] = useState<any[]>([])
  const [selectedCategory, setSelectedCategory] = useState("all")
  const navigate = useNavigate()

  useEffect(() => {
    fetchProducts()
    fetchCategories()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCategory])

  const fetchProducts = async () => {
    setLoading(true)
    let query = supabase.from("products").select("*")

    if (selectedCategory !== "all") {
      query = query.eq("category", selectedCategory)
    }

    const { data, error } = await query

    if (error) {
      console.error("Error fetching products:", error)
    } else {
      setProducts(data ?? [])
    }
    setLoading(false)
  }

  const fetchCategories = async () => {
    const { data, error } = await supabase.from("categories").select("*")
    if (!error && data) setCategories(data)
  }

  const addToCart = async (product: any) => {
    // ✅ must be logged in
    const { data: sess } = await supabase.auth.getSession()
    const user = sess.session?.user

    if (!user) {
      alert("Please login to add items to cart.")
      navigate("/auth") // change if your login route is different
      return
    }

    const userId = user.id

    // ✅ Check if item already in cart for this user
    const { data: existing, error: exErr } = await supabase
      .from("cart_items")
      .select("id, quantity")
      .eq("user_id", userId)
      .eq("product_id", product.id)
      .maybeSingle()

    if (exErr) {
      console.error("Cart lookup error:", exErr)
      alert("Failed to add to cart")
      return
    }

    if (existing) {
      // ✅ Update quantity
      const { error } = await supabase
        .from("cart_items")
        .update({ quantity: (existing.quantity ?? 0) + 1 })
        .eq("id", existing.id)

      if (error) {
        console.error("Cart update error:", error)
        alert("Failed to update cart")
      } else {
        alert("Cart updated!")
      }
    } else {
      // ✅ Add new row
      const { error } = await supabase.from("cart_items").insert({
        user_id: userId,
        product_id: product.id,
        quantity: 1,
      })

      if (error) {
        console.error("Cart insert error:", error)
        alert("Failed to add to cart")
      } else {
        alert("Added to cart!")
      }
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-2xl font-semibold">Loading products...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 py-6">
          <div className="flex justify-between items-center">
            <h1 className="text-3xl font-bold text-gray-900">Shop</h1>
            <Link
              to="/cart"
              className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition"
            >
              View Cart
            </Link>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Category Filter */}
        <div className="mb-8 flex gap-3 flex-wrap">
          <button
            onClick={() => setSelectedCategory("all")}
            className={`px-4 py-2 rounded-lg transition ${
              selectedCategory === "all"
                ? "bg-blue-600 text-white"
                : "bg-white text-gray-700 hover:bg-gray-100"
            }`}
          >
            All Products
          </button>

          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.name)}
              className={`px-4 py-2 rounded-lg transition ${
                selectedCategory === cat.name
                  ? "bg-blue-600 text-white"
                  : "bg-white text-gray-700 hover:bg-gray-100"
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Products Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {products.map((product) => (
            <div
              key={product.id}
              className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-xl transition-shadow"
            >
              <img
                src={product.image_url}
                alt={product.name}
                className="w-full h-64 object-cover"
              />

              <div className="p-4">
                <div className="flex justify-between items-start mb-2">
                  <h3 className="font-bold text-lg">{product.name}</h3>
                  <span className="text-xs bg-gray-200 text-gray-700 px-2 py-1 rounded">
                    {product.category}
                  </span>
                </div>

                <p className="text-gray-600 text-sm mb-4 line-clamp-2">
                  {product.description}
                </p>

                <div className="flex justify-between items-center">
                  <div>
                    <span className="text-2xl font-bold text-blue-600">
                      ${product.price}
                    </span>
                    <p className="text-xs text-gray-500 mt-1">
                      {product.stock} in stock
                    </p>
                  </div>

                  <button
                    onClick={() => addToCart(product)}
                    disabled={product.stock === 0}
                    className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition disabled:bg-gray-400 disabled:cursor-not-allowed"
                  >
                    {product.stock === 0 ? "Out of Stock" : "Add to Cart"}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {products.length === 0 && (
          <div className="text-center py-20">
            <p className="text-xl text-gray-600">
              No products found in this category.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}