import { Link } from "react-router-dom"
import { Phone, Mail, MapPin, Clock } from "lucide-react"

export function Footer() {
  return (
    <footer className="bg-primary text-primary-foreground">

      {/* Policy Links Bar */}
      <div className="container-custom pt-6">
        <div className="flex flex-wrap items-center justify-center gap-2 text-sm text-primary-foreground/80">
          <Link to="/privacy-policy" className="hover:underline hover:text-primary-foreground">
            Privacy Policy
          </Link>

          <span className="opacity-60">•</span>

          <Link to="/terms" className="hover:underline hover:text-primary-foreground">
            Terms of Service
          </Link>

          <span className="opacity-60">•</span>

          <Link to="/refund-policy" className="hover:underline hover:text-primary-foreground">
            Refund Policy
          </Link>
        </div>
      </div>

      {/* Main Footer */}
      <div className="container-custom py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">

          {/* Store Info */}
          <div>
            <h3 className="text-lg font-bold mb-4">
              Sri Veera Venkateswara
            </h3>
            <p className="text-primary-foreground/80 text-sm leading-relaxed">
              Your trusted one-stop shop for Fancy, Stationery, Electrical,
              Plumbing & Footwear products. Quality products at affordable prices.
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="text-lg font-bold mb-4">Quick Links</h3>
            <ul className="space-y-2">
              {[
                { to: "/", label: "Home" },
                { to: "/products", label: "Products" },
                { to: "/about", label: "About Us" },
                { to: "/contact", label: "Contact" },
              ].map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className="text-primary-foreground/80 hover:text-primary-foreground text-sm transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact Info */}
          <div>
            <h3 className="text-lg font-bold mb-4">Contact Us</h3>
            <ul className="space-y-3">
              <li className="flex items-start gap-3 text-sm">
                <Phone className="h-4 w-4 mt-0.5 flex-shrink-0" />
                <span className="text-primary-foreground/80">
                  +91 99498 54891
                </span>
              </li>

              <li className="flex items-start gap-3 text-sm">
                <Mail className="h-4 w-4 mt-0.5 flex-shrink-0" />
                <span className="text-primary-foreground/80">
                  svvfancystores@gmail.com
                </span>
              </li>

              <li className="flex items-start gap-3 text-sm">
                <MapPin className="h-4 w-4 mt-0.5 flex-shrink-0" />
                <span className="text-primary-foreground/80">
                  Main Road, Gollavilli,
                  Opposite Shivalayam <br />
                  Gollavilli - 533222
                </span>
              </li>
            </ul>
          </div>

          {/* Store Hours */}
          <div>
            <h3 className="text-lg font-bold mb-4">Store Hours</h3>
            <ul className="space-y-2">
              <li className="flex items-center gap-3 text-sm">
                <Clock className="h-4 w-4 flex-shrink-0" />
                <div className="text-primary-foreground/80">
                  <p>Mon - Sat: 8:30 AM - 9:30 PM</p>
                  <p>Sunday: 3:30 PM - 9:30 PM</p>
                </div>
              </li>
            </ul>
          </div>

        </div>

        {/* Bottom */}
        <div className="border-t border-primary-foreground/20 mt-8 pt-8 text-center">
          <p className="text-sm text-primary-foreground/70">
            © {new Date().getFullYear()} Sri Veera Venkateswara Fancy & General Stores. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  )
}