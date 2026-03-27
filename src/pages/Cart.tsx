import { Link, useNavigate } from "react-router-dom"
import { Trash2, Plus, Minus, ShoppingBag, ArrowLeft, CreditCard } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useCart, CartItem } from "@/contexts/CartContext"
import { useLanguage } from "@/contexts/LanguageContext"
import { resolveProductImageUrl } from "@/lib/storage"

export default function Cart() {
  const { items, removeFromCart, updateQuantity, clearCart, totalPrice } = useCart()
  const { t } = useLanguage()
  const navigate = useNavigate()

  const handleCheckout = () => {
    navigate("/checkout")
  }

  if (items.length === 0) {
    return (
      <div className="min-h-[calc(100vh-200px)] flex items-center justify-center bg-secondary">
        <div className="text-center px-4">
          <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-6">
            <ShoppingBag className="h-10 w-10 text-primary" />
          </div>
          <h1 className="text-2xl font-bold mb-2">{t("cart.empty")}</h1>
          <p className="text-muted-foreground mb-6">Looks like you haven't added any products yet.</p>
          <Link to="/products">
            <Button className="gap-2">
              <ShoppingBag className="h-4 w-4" />
              {t("cart.continue")}
            </Button>
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div>
      <section className="hero-gradient text-primary-foreground py-12 md:py-16">
        <div className="container-custom text-center">
          <h1 className="text-3xl md:text-4xl font-bold mb-2">{t("cart.title")}</h1>
          <p className="text-primary-foreground/90">Review your selected items</p>
        </div>
      </section>

      <section className="section-padding bg-background">
        <div className="container-custom grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-4">
            <div className="flex justify-between mb-4">
              <Link to="/products" className="text-primary flex items-center gap-2 hover:underline">
                <ArrowLeft className="h-4 w-4" />
                {t("cart.continue")}
              </Link>
              <Button variant="ghost" size="sm" onClick={clearCart} className="text-destructive">
                Clear Cart
              </Button>
            </div>

            {items.map((item: CartItem) => (
              <Card key={item.cart_key}>
                <CardContent className="p-4 flex gap-4">
                  <img
                    src={resolveProductImageUrl(item.image_url) || "https://via.placeholder.com/300x300?text=SVVF"}
                    alt={item.name}
                    className="w-24 h-24 object-cover rounded"
                  />

                  <div className="flex-1">
                    <h3 className="font-semibold">{item.name}</h3>

                    <p className="text-sm text-muted-foreground">
                      {item.category}
                      {item.selected_size ? ` • Size: ${item.selected_size}` : ""}
                    </p>

                    <p className="font-bold text-primary mt-1">₹{item.price}</p>

                    <div className="flex items-center gap-2 mt-3">
                      <Button size="icon" variant="outline" onClick={() => updateQuantity(item.cart_key, item.quantity - 1)}>
                        <Minus className="h-3 w-3" />
                      </Button>

                      <span className="w-8 text-center">{item.quantity}</span>

                      <Button size="icon" variant="outline" onClick={() => updateQuantity(item.cart_key, item.quantity + 1)}>
                        <Plus className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>

                  <div className="flex flex-col justify-between items-end">
                    <Button variant="ghost" onClick={() => removeFromCart(item.cart_key)} className="text-destructive">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                    <p className="font-bold">₹{item.price * item.quantity}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <div>
            <Card className="sticky top-24 shadow-lg">
              <CardHeader>
                <CardTitle>{t("cart.title")} {t("common.close")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {items.map((item: CartItem) => (
                  <div key={item.cart_key} className="flex justify-between text-sm">
                    <span>
                      {item.name}
                      {item.selected_size ? ` (${item.selected_size})` : ""} × {item.quantity}
                    </span>
                    <span>₹{item.price * item.quantity}</span>
                  </div>
                ))}

                <div className="border-t pt-4 flex justify-between font-bold text-lg">
                  <span>{t("cart.total")}</span>
                  <span className="text-primary">₹{totalPrice}</span>
                </div>

                <Button className="w-full gap-2" size="lg" onClick={handleCheckout}>
                  <CreditCard className="h-4 w-4" />
                  {t("cart.checkout")}
                </Button>

                <p className="text-xs text-center text-muted-foreground">
                  Online payment coming soon. Visit our store for now!
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>
    </div>
  )
}