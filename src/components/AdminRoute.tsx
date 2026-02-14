import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { supabase } from "@/lib/supabase"
import { isAdminEmail } from "@/lib/auth"

export default function AdminRoute({ children }: { children: JSX.Element }) {
  const navigate = useNavigate()
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    let cancelled = false

    const check = async () => {
      try {
        const { data } = await supabase.auth.getSession()
        const session = data.session

        // 1) must be logged in
        if (!session) {
          if (!cancelled) navigate("/auth", { replace: true })
          return
        }

        const email = session.user.email ?? ""

        // 2) must be admin
        if (!isAdminEmail(email)) {
          if (!cancelled) navigate("/", { replace: true })
          return
        }
      } finally {
        if (!cancelled) setChecking(false)
      }
    }

    check()

    // If user logs out while on admin page → kick them out
    const { data: sub } = supabase.auth.onAuthStateChange((_evt, sess) => {
      const email = sess?.user?.email ?? ""
      if (!sess) navigate("/auth", { replace: true })
      else if (!isAdminEmail(email)) navigate("/", { replace: true })
    })

    return () => {
      cancelled = true
      sub.subscription.unsubscribe()
    }
  }, [navigate])

  if (checking) {
    return (
      <div className="section-padding">
        <div className="container-custom text-center py-12">Checking admin access...</div>
      </div>
    )
  }

  return children
}