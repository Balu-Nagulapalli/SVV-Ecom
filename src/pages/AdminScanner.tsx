import { useEffect, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import { Html5Qrcode } from "html5-qrcode"
import { supabase } from "@/lib/supabase"
import { isAdminEmail } from "@/lib/auth"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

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

          await stopScanner()
          navigate(`/scan/${productId}`)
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

            <div id={READER_ID} className="w-full min-h-[280px] overflow-hidden rounded-lg border bg-black/5 p-2" />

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
