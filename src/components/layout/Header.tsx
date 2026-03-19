import { Link, useLocation, useNavigate } from "react-router-dom"
import { useEffect, useMemo, useRef, useState } from "react"
import { Menu, X, ShoppingCart, User, LogOut, ChevronDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useCart } from "@/contexts/CartContext"
import { supabase } from "@/lib/supabase"
import { toast } from "sonner"
import { isAdminEmail } from "@/lib/auth"

const navLinks = [
  { to: "/", label: "Home" },
  { to: "/products", label: "Products" },
  { to: "/track-order", label: "Track Order" },
  { to: "/gallery", label: "Gallery" },
  { to: "/contact", label: "Contact" },
  { to: "/about", label: "About Us" },
]

export function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isProfileOpen, setIsProfileOpen] = useState(false)
  const profileRef = useRef<HTMLDivElement>(null)
  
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

  // Close profile dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setIsProfileOpen(false)
      }
    }

    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  const displayName = userName || userEmail || null
  const isAdmin = useMemo(() => isAdminEmail(userEmail), [userEmail])

  const isActive = (path: string) => location.pathname === path

  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut()
    if (error) return toast.error(error.message)

    toast.success("Logged out ✅")
    setIsProfileOpen(false)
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
          <div className="flex items-center space-x-4">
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

            {/* Profile Dropdown */}
            <div className="relative" ref={profileRef}>
              {displayName ? (
                <>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setIsProfileOpen(!isProfileOpen)}
                    className="relative group"
                  >
                    <div className="h-8 w-8 rounded-full bg-primary/20 text-primary font-bold flex items-center justify-center">
                      {(displayName?.[0] ?? "U").toUpperCase()}
                    </div>
                  </Button>

                  {/* Profile Dropdown Menu */}
                  {isProfileOpen && (
                    <div className="absolute right-0 mt-2 w-56 bg-white rounded-lg shadow-lg border border-gray-200 overflow-hidden animate-fade-in z-50">
                      {/* User Info Header */}
                      <div className="bg-gradient-to-r from-primary/10 to-primary/5 p-4 border-b border-gray-200">
                        <p className="text-xs text-gray-600">Logged in as</p>
                        <p className="font-semibold text-gray-900 line-clamp-1">{displayName}</p>
                        {isAdmin && (
                          <span className="inline-block mt-2 text-[10px] px-2 py-0.5 rounded-full bg-destructive text-destructive-foreground font-bold">
                            ADMIN
                          </span>
                        )}
                      </div>

                      {/* Menu Items */}
                      <div className="py-2">
                        {/* Profile Data */}
                        <button
                          onClick={() => {
                            navigate("/profile")
                            setIsProfileOpen(false)
                          }}
                          className="w-full px-4 py-2.5 text-sm text-left text-foreground hover:bg-secondary flex items-center gap-3 transition-colors"
                        >
                          <User className="h-4 w-4 text-primary" />
                          Profile Data
                        </button>

                        {/* My Orders */}
                        <Link
                          to={ordersPath}
                          onClick={() => setIsProfileOpen(false)}
                          className="block w-full"
                        >
                          <button className="w-full px-4 py-2.5 text-sm text-left text-foreground hover:bg-secondary flex items-center gap-3 transition-colors">
                            <ShoppingCart className="h-4 w-4 text-primary" />
                            {ordersLabel}
                          </button>
                        </Link>

                        {/* Admin Links */}
                        {isAdmin && (
                          <>
                            <div className="border-t border-gray-200 my-2"></div>
                            <Link
                              to={adminProductsPath}
                              onClick={() => setIsProfileOpen(false)}
                              className="block w-full"
                            >
                              <button className="w-full px-4 py-2.5 text-sm text-left text-foreground hover:bg-secondary flex items-center gap-3 transition-colors">
                                📦 {adminProductsLabel}
                              </button>
                            </Link>

                            <Link
                              to={adminCategoriesPath}
                              onClick={() => setIsProfileOpen(false)}
                              className="block w-full"
                            >
                              <button className="w-full px-4 py-2.5 text-sm text-left text-foreground hover:bg-secondary flex items-center gap-3 transition-colors">
                                🏷️ {adminCategoriesLabel}
                              </button>
                            </Link>

                            <Link
                              to={adminReportsPath}
                              onClick={() => setIsProfileOpen(false)}
                              className="block w-full"
                            >
                              <button className="w-full px-4 py-2.5 text-sm text-left text-foreground hover:bg-secondary flex items-center gap-3 transition-colors">
                                📊 {adminReportsLabel}
                              </button>
                            </Link>
                          </>
                        )}

                        <div className="border-t border-gray-200 my-2"></div>

                        {/* Logout */}
                        <button
                          onClick={handleLogout}
                          className="w-full px-4 py-2.5 text-sm text-left text-destructive hover:bg-destructive/5 flex items-center gap-3 transition-colors"
                        >
                          <LogOut className="h-4 w-4" />
                          Logout
                        </button>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <Link to="/auth">
                  <Button variant="outline" size="sm" className="gap-2">
                    <User className="h-4 w-4" />
                    <span className="hidden sm:inline">Login</span>
                  </Button>
                </Link>
              )}
            </div>

            {/* Mobile Menu Toggle */}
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
            </div>
          </nav>
        )}
      </div>
    </header>
  )
}
