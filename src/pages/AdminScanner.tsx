import { useEffect, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import { Html5Qrcode } from "html5-qrcode"
import { supabase } from "@/lib/supabase"
import { isAdminEmail } from "@/lib/auth"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { toast } from "sonner"

const READER_ID = "admin-qr-reader"

function extractProductId(text: string) {
  const trimmed = text.trim()

  try {
    const parsed = new URL(trimmed)
    const match = parsed.pathname.match(/^\/scan\/([^/?#]+)/)
    if (match?.[1]) return match[1]
  } catch {
    const rawPath = trimmed.match(/^\/scan\/([^/?#]+)/)
    if (rawPath?.[1]) return rawPath[1]
  }

  return null
}

export default function AdminScanner() {
  const navigate = useNavigate()
  const scannerRef = useRef<Html5Qrcode | null>(null)

  const [booting, setBooting] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showSuccess, setShowSuccess] = useState(false)

  const stopScanner = async () => {
    const scanner = scannerRef.current
    scannerRef.current = null
    if (!scanner) return

    try {
      await scanner.stop()
    } catch {
      // Ignore when scanner is already stopped.
    }

    try {
      await scanner.clear()
    } catch {
      // Ignore cleanup errors.
    }
  }

  const startScanner = async () => {
    setBooting(true)
    setError(null)

    const mountNode = document.getElementById(READER_ID)
    if (!mountNode) {
      setError("Scanner container not ready. Please refresh once.")
      setBooting(false)
      return
    }

    try {
      const scanner = new Html5Qrcode(READER_ID)
      scannerRef.current = scanner

      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        async (decodedText) => {
          const productId = extractProductId(decodedText)
          if (!productId) {
            setError("Invalid QR format. Expected /scan/:id URL")
            return
          }

          // Show success animation and toast
          setShowSuccess(true)
          toast.success("QR scanned successfully! ✓")

          await stopScanner()

          // Wait for animation to complete before navigating
          setTimeout(() => {
            navigate(`/scan/${productId}`)
          }, 600)
        },
        () => {
          // Ignore continuous decode errors to keep scanner responsive.
        }
      )
    } catch {
      setError("Unable to access camera. Please allow camera permission.")
    } finally {
      setBooting(false)
    }
  }

  useEffect(() => {
    let cancelled = false

    const verifyAndStart = async () => {
      const { data } = await supabase.auth.getSession()
      const session = data.session
      const email = session?.user?.email ?? ""

      if (!session || !isAdminEmail(email)) {
        navigate("/auth", { replace: true })
        return
      }

      if (cancelled) return

      await startScanner()
    }

    verifyAndStart()

    return () => {
      cancelled = true
      void stopScanner()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigate])

  return (
    <div className="section-padding">
      <div className="container-custom max-w-xl">
        <Card>
          <CardHeader>
            <CardTitle>Admin QR Scanner</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Scan a QR containing https://svvfancystores.app/scan/productId
            </p>

            <div className="relative">
              <div id={READER_ID} className="w-full min-h-[280px] overflow-hidden rounded-lg border bg-black/5 p-2" />

              {/* Green Success Checkmark Animation */}
              {showSuccess && (
                <div
                  className="absolute inset-0 flex items-center justify-center bg-green-500/20 rounded-lg backdrop-blur-sm"
                  style={{
                    animation: "slideOut 0.6s ease-out forwards",
                  }}
                >
                  <style>{`
                    @keyframes slideOut {
                      0% {
                        opacity: 1;
                        transform: scale(1);
                      }
                      100% {
                        opacity: 0;
                        transform: scale(0.8);
                      }
                    }
                  `}</style>
                  <svg
                    className="w-20 h-20 text-green-500"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.5}
                      d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                </div>
              )}
            </div>

            {booting && <p className="text-sm">Starting camera...</p>}
            {error && <p className="text-sm text-red-600">{error}</p>}
            {error && (
              <button
                type="button"
                className="text-sm underline"
                onClick={() => {
                  void startScanner()
                }}
              >
                Retry camera
              </button>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
