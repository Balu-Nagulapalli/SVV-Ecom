import { useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { CheckCircle2, Sparkles } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useLanguage } from "@/contexts/LanguageContext"

export default function AuthCallback() {
  const navigate = useNavigate()
  const { t } = useLanguage()

  useEffect(() => {
    const handleSession = async () => {
      const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(
        window.location.search
      )

      if (exchangeError) {
        navigate("/auth", { replace: true })
        return
      }

      const { data } = await supabase.auth.getSession()
      const user = data.session?.user

      if (!user) {
        navigate("/auth", { replace: true })
        return
      }

      if (user.app_metadata?.provider === "google") {
        const fullName =
          typeof user.user_metadata?.full_name === "string"
            ? user.user_metadata.full_name
            : typeof user.user_metadata?.name === "string"
              ? user.user_metadata.name
              : null

        const avatarUrl =
          typeof user.user_metadata?.avatar_url === "string"
            ? user.user_metadata.avatar_url
            : typeof user.user_metadata?.picture === "string"
              ? user.user_metadata.picture
              : null

        await supabase.from("profiles").upsert(
          {
            id: user.id,
            email: user.email ?? null,
            full_name: fullName,
            avatar_url: avatarUrl,
            auth_method: "google",
          },
          { onConflict: "id" }
        )
      }

      if (data.session) {
        setTimeout(() => {
          navigate("/")
        }, 2500)
      }
    }

    handleSession()
  }, [])

  return (
    <div className="relative min-h-screen overflow-hidden bg-[radial-gradient(circle_at_top,_rgba(255,255,255,0.96),_rgba(238,242,255,0.9)_45%,_rgba(241,245,249,1)_100%)] px-4 py-10">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-[-4rem] top-[-4rem] h-44 w-44 rounded-full bg-emerald-200/40 blur-3xl sm:h-56 sm:w-56" />
        <div className="absolute bottom-[-5rem] right-[-3rem] h-52 w-52 rounded-full bg-sky-200/45 blur-3xl sm:h-64 sm:w-64" />
      </div>

      <div className="relative mx-auto flex min-h-[calc(100vh-5rem)] max-w-3xl items-center justify-center">
        <div className="w-full max-w-lg rounded-[28px] border border-white/70 bg-white/80 p-8 text-center shadow-[0_30px_100px_-45px_rgba(15,23,42,0.5)] backdrop-blur sm:p-10">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 shadow-sm">
            <CheckCircle2 className="h-7 w-7" />
          </div>

          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-600">
            <Sparkles className="h-3.5 w-3.5" />
            {t("callback.verification")}
          </div>

          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            {t("callback.confirmed")}
          </h1>

          <p className="mt-3 text-sm leading-7 text-slate-600 sm:text-base">
            {t("callback.success_msg")}
          </p>

          <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
            {t("callback.redirecting")}
          </div>

          <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full w-1/2 animate-pulse rounded-full bg-gradient-to-r from-emerald-400 to-sky-400" />
          </div>
        </div>
      </div>
    </div>
  )
}