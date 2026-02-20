import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { supabase } from "@/lib/supabase"

export default function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [ok, setOk] = useState(false)

  useEffect(() => {
    let cancelled = false

    ;(async () => {
      try {
        const { data, error } = await supabase.auth.getSession()

        if (cancelled) return

        if (error) {
          console.error("getSession error:", error)
          // clear broken auth and send to login
          await supabase.auth.signOut()
          setOk(false)
          setLoading(false)
          navigate("/auth", { replace: true })
          return
        }

        const session = data?.session
        const hasSession = !!session

        setOk(hasSession)
        setLoading(false)

        if (!hasSession) {
          navigate("/auth", { replace: true })
        }
      } catch (e) {
        console.error("getSession crashed:", e)
        if (cancelled) return
        await supabase.auth.signOut()
        setOk(false)
        setLoading(false)
        navigate("/auth", { replace: true })
      }
    })()

    return () => {
      cancelled = true
    }
  }, [navigate])

  if (loading) return <div className="p-10 text-center">Loading...</div>

  if (!ok) return null

  return <>{children}</>
}