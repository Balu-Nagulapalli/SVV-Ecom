import { Link, useLocation, useNavigate } from "react-router-dom"
import { useEffect, useMemo, useState } from "react"
import { Menu, X, ShoppingCart, User, LogOut } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useCart } from "@/contexts/CartContext"
import { supabase } from "@/lib/supabase"
import { toast } from "sonner"
import { isAdminEmail } from "@/lib/auth"

const navLinks = [
  { to: "/", label: "Home" },
  { to: "/products", label: "Products" },
  { to: "/gallery", label: "Gallery" },
  { to: "/contact", label: "Contact" },
  { to: "/about", label: "About Us" },
]

export function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const { totalItems } = useCart()

  const [userName, setUserName] = useState<string | null>(null)
  const [userEmail, setUserEmail] = useState<string | null>(null)

  useEffect(() => {
    const loadSession = async () => {
      const { data } = await supabase.auth.getSession()
      const user = data.session?.user
      setUserEmail(user?.email ?? null)
      setUserName((user?.user_metadata?.full_name as string) ?? null)
    }

    loadSession()

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user
      setUserEmail(user?.email ?? null)
      setUserName((user?.user_metadata?.full_name as string) ?? null)
    })

    return () => {
      sub.subscription.unsubscribe()
    }
  }, [])

  const displayName = userName || userEmail || null
  const isAdmin = useMemo(() => isAdminEmail(userEmail), [userEmail])

  const isActive = (path: string) => location.pathname === path

  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut()
    if (error) return toast.error(error.message)

    toast.success("Logged out ✅")
    navigate("/")
  }

  const ordersPath = isAdmin ? "/admin/orders" : "/orders"
  const ordersLabel = isAdmin ? "Admin Orders" : "My Orders"

  const adminProductsPath = "/admin/products"
  const adminProductsLabel = "Admin Products"

  const adminCategoriesPath = "/admin/categories"
  const adminCategoriesLabel = "Admin Categories"

  const adminReportsPath = "/admin/reports"
  const adminReportsLabel = "Reports"

  return (
    <header className="sticky top-0 z-50 bg-card shadow-sm border-b border-border">
      <div className="container-custom">
        <div className="flex items-center justify-between h-16 md:h-20">
          {/* Logo */}
          <Link to="/" className="flex items-center space-x-2">
            <div className="hero-gradient text-primary-foreground font-bold text-lg md:text-xl px-3 py-1.5 rounded-lg">
              SVVF
            </div>
            <div className="hidden sm:block">
              <h1 className="text-sm md:text-base font-semibold text-foreground leading-tight">
                Sri Veera Venkateswara
              </h1>
              <p className="text-xs text-muted-foreground">Fancy & General Stores</p>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center space-x-1">
            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  isActive(link.to)
                    ? "bg-primary text-primary-foreground"
                    : "text-foreground hover:bg-secondary"
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          {/* Action Buttons */}
          <div className="flex items-center space-x-2">
            {/* ✅ Hide cart for admin */}
            {!isAdmin && (
              <Link to="/cart" className="relative">
                <Button variant="ghost" size="icon" className="relative">
                  <ShoppingCart className="h-5 w-5" />
                  {totalItems > 0 && (
                    <span className="absolute -top-1 -right-1 bg-primary text-primary-foreground text-xs font-bold rounded-full h-5 w-5 flex items-center justify-center">
                      {totalItems}
                    </span>
                  )}
                </Button>
              </Link>
            )}

            {displayName ? (
              <div className="hidden sm:flex items-center gap-3 w-full">
                <div className="flex items-center gap-2">
                  <div className="h-9 w-9 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center">
                    {(displayName?.[0] ?? "U").toUpperCase()}
                  </div>

                  <div className="text-left leading-tight">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold line-clamp-1 max-w-[160px]">
                        {displayName}
                      </p>

                      {/* ✅ Admin badge */}
                      {isAdmin && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-destructive text-destructive-foreground font-bold">
                          ADMIN
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <Link
                        to={ordersPath}
                        className={`inline-flex items-center justify-center rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                          location.pathname === ordersPath
                            ? "bg-primary text-primary-foreground"
                            : "text-primary hover:bg-primary/10"
                        }`}
                      >
                        {ordersLabel}
                      </Link>

                      {isAdmin && (
                        <>
                          <Link
                            to={adminProductsPath}
                            className={`inline-flex items-center justify-center rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                              location.pathname === adminProductsPath
                                ? "bg-primary text-primary-foreground"
                                : "text-primary hover:bg-primary/10"
                            }`}
                          >
                            {adminProductsLabel}
                          </Link>

                          <Link
                            to={adminCategoriesPath}
                            className={`inline-flex items-center justify-center rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                              location.pathname === adminCategoriesPath
                                ? "bg-primary text-primary-foreground"
                                : "text-primary hover:bg-primary/10"
                            }`}
                          >
                            {adminCategoriesLabel}
                          </Link>

                          <Link
                            to={adminReportsPath}
                            className={`inline-flex items-center justify-center rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                              location.pathname === adminReportsPath
                                ? "bg-primary text-primary-foreground"
                                : "text-primary hover:bg-primary/10"
                            }`}
                          >
                            {adminReportsLabel}
                          </Link>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <Button
                  size="sm"
                  className="gap-2 bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  onClick={handleLogout}
                >
                  <LogOut className="h-4 w-4" />
                  Logout
                </Button>
              </div>
            ) : (
              <Link to="/auth" className="hidden sm:block">
                <Button variant="outline" size="sm" className="gap-2">
                  <User className="h-4 w-4" />
                  Login
                </Button>
              </Link>
            )}

            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setIsMenuOpen(!isMenuOpen)}
            >
              {isMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>
        </div>

        {isMenuOpen && (
          <nav className="lg:hidden py-4 border-t border-border animate-fade-in">
            <div className="flex flex-col space-y-1">
              {navLinks.map((link) => (
                <Link
                  key={link.to}
                  to={link.to}
                  onClick={() => setIsMenuOpen(false)}
                  className={`px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                    isActive(link.to)
                      ? "bg-primary text-primary-foreground"
                      : "text-foreground hover:bg-secondary"
                  }`}
                >
                  {link.label}
                </Link>
              ))}

              {displayName ? (
                <>
                  <Link
                    to={ordersPath}
                    onClick={() => setIsMenuOpen(false)}
                    className="px-4 py-3 rounded-lg text-sm font-medium text-foreground hover:bg-secondary"
                  >
                    {ordersLabel}
                  </Link>

                  {isAdmin && (
                    <>
                      <Link
                        to={adminProductsPath}
                        onClick={() => setIsMenuOpen(false)}
                        className="px-4 py-3 rounded-lg text-sm font-medium text-foreground hover:bg-secondary"
                      >
                        {adminProductsLabel}
                      </Link>

                      <Link
                        to={adminCategoriesPath}
                        onClick={() => setIsMenuOpen(false)}
                        className="px-4 py-3 rounded-lg text-sm font-medium text-foreground hover:bg-secondary"
                      >
                        {adminCategoriesLabel}
                      </Link>

                      <Link
                        to={adminReportsPath}
                        onClick={() => setIsMenuOpen(false)}
                        className="px-4 py-3 rounded-lg text-sm font-medium text-foreground hover:bg-secondary"
                      >
                        {adminReportsLabel}
                      </Link>
                    </>
                  )}

                  <button
                    onClick={() => {
                      setIsMenuOpen(false)
                      handleLogout()
                    }}
                    className="px-4 py-3 rounded-lg text-sm font-medium text-left text-foreground hover:bg-secondary flex items-center gap-2"
                  >
                    <LogOut className="h-4 w-4" />
                    Logout
                  </button>
                </>
              ) : (
                <Link
                  to="/auth"
                  onClick={() => setIsMenuOpen(false)}
                  className="px-4 py-3 rounded-lg text-sm font-medium text-foreground hover:bg-secondary flex items-center gap-2"
                >
                  <User className="h-4 w-4" />
                  Login / Register
                </Link>
              )}
            </div>
          </nav>
        )}
      </div>
    </header>
  )
}
