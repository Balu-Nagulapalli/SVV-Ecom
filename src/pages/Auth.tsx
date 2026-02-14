import { useEffect, useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { supabase } from "@/lib/supabase"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { toast } from "sonner"
import { Eye, EyeOff, LogIn, UserPlus } from "lucide-react"

type Mode = "login" | "register"

export default function Auth() {
  const navigate = useNavigate()

  const [mode, setMode] = useState<Mode>("login")
  const [fullName, setFullName] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)

  // ✅ MUST be inside component
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const desc = params.get("error_description")
    if (desc) toast.error(decodeURIComponent(desc.replace(/\+/g, " ")))
  }, [])

  const title = useMemo(() => (mode === "login" ? "Welcome back" : "Create your account"), [mode])
  const subtitle = useMemo(
    () =>
      mode === "login"
        ? "Login to continue shopping and manage your orders."
        : "Register using your email. You’ll confirm via email before login.",
    [mode]
  )

  const validate = () => {
    if (mode === "register" && !fullName.trim()) {
      toast.error("Full Name is required")
      return false
    }
    if (!email.trim() || !password) {
      toast.error("Email and password are required")
      return false
    }
    if (password.length < 6) {
      toast.error("Password must be at least 6 characters")
      return false
    }
    if (mode === "register") {
      if (!confirmPassword) {
        toast.error("Please confirm your password")
        return false
      }
      if (password !== confirmPassword) {
        toast.error("Passwords do not match")
        return false
      }
    }
    return true
  }

  const handleSubmit = async () => {
    if (!validate()) return

    setLoading(true)
    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        })
        if (error) throw error
        toast.success("Logged in ✅")
        navigate("/")
      } else {
        const { error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth`,
            data: { full_name: fullName.trim() },
          },
        })
        if (error) throw error
        toast.success("Registered ✅ Check your email to confirm 📩")
      }
    } catch (err: any) {
      toast.error(err?.message ?? "Something went wrong")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-[70vh] flex items-center justify-center bg-muted/30 px-4">
      <Card className="w-full max-w-md shadow-lg border-muted">
        <CardHeader className="space-y-2">
          <div className="flex items-center justify-center">
            <div className="hero-gradient text-primary-foreground font-bold text-lg px-4 py-2 rounded-xl">
              SVVF
            </div>
          </div>

          <CardTitle className="text-center text-2xl">{title}</CardTitle>
          <CardDescription className="text-center">{subtitle}</CardDescription>

          <div className="grid grid-cols-2 gap-2 pt-2">
            <Button
              type="button"
              variant={mode === "login" ? "default" : "outline"}
              onClick={() => setMode("login")}
              className="gap-2"
            >
              <LogIn className="h-4 w-4" />
              Login
            </Button>
            <Button
              type="button"
              variant={mode === "register" ? "default" : "outline"}
              onClick={() => setMode("register")}
              className="gap-2"
            >
              <UserPlus className="h-4 w-4" />
              Register
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {mode === "register" && (
            <div className="space-y-2">
              <label className="text-sm font-medium">Full Name</label>
              <input
                className="w-full border rounded-md px-3 py-2 bg-background outline-none focus:ring-2 focus:ring-primary/30"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name"
                autoComplete="name"
              />
            </div>
          )}

          <div className="space-y-2">
            <label className="text-sm font-medium">Email</label>
            <input
              className="w-full border rounded-md px-3 py-2 bg-background outline-none focus:ring-2 focus:ring-primary/30"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Password</label>
            <div className="relative">
              <input
                className="w-full border rounded-md px-3 py-2 pr-10 bg-background outline-none focus:ring-2 focus:ring-primary/30"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
          </div>

          {mode === "register" && (
            <div className="space-y-2">
              <label className="text-sm font-medium">Confirm Password</label>
              <input
                className="w-full border rounded-md px-3 py-2 bg-background outline-none focus:ring-2 focus:ring-primary/30"
                type={showPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
                autoComplete="new-password"
              />
            </div>
          )}

          <Button onClick={handleSubmit} disabled={loading} className="w-full">
            {loading ? "Please wait..." : mode === "login" ? "Login" : "Create account"}
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
