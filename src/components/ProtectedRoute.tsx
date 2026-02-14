import { useEffect, useState } from "react"
import { Navigate } from "react-router-dom"
import { supabase } from "@/lib/supabase"

export default function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true)
  const [ok, setOk] = useState(false)

  useEffect(() => {
    let alive = true
    ;(async () => {
      const { data } = await supabase.auth.getSession()
      if (!alive) return
      setOk(!!data.session)
      setLoading(false)
    })()
    return () => {
      alive = false
    }
  }, [])

  if (loading) return <div className="p-10 text-center">Loading...</div>
  if (!ok) return <Navigate to="/auth" replace />
  return <>{children}</>
}
