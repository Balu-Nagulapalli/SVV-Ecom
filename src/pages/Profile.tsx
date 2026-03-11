import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { supabase } from "@/lib/supabase"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { User, Mail, Phone, Calendar, LogOut } from "lucide-react"
import { toast } from "sonner"

type ProfileRow = {
  email: string | null
  auth_method: string | null
  notification_email: string | null
  phone: string | null
}

export default function Profile() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState<any>(null)
  const [profile, setProfile] = useState<ProfileRow | null>(null)

  useEffect(() => {
    const hydrateProfile = async (currentUser: any) => {
      if (!currentUser) {
        setUser(null)
        setProfile(null)
        return
      }

      setUser(currentUser)

      const { data: profileData } = await supabase
        .from("profiles")
        .select("email, auth_method, notification_email, phone")
        .eq("id", currentUser.id)
        .maybeSingle<ProfileRow>()

      setProfile(profileData ?? null)
    }

    const initProfile = async () => {
      try {
        const { data } = await supabase.auth.getSession()
        const currentUser = data.session?.user

        if (!currentUser) {
          toast.error("Please login to view profile")
          navigate("/auth")
          return
        }

        await hydrateProfile(currentUser)
      } catch (error) {
        console.error("Error loading profile:", error)
        toast.error("Failed to load profile")
      } finally {
        setLoading(false)
      }
    }

    initProfile()

    const { data: sub } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (!session) {
        navigate("/auth")
      } else {
        await hydrateProfile(session.user)
      }
    })

    return () => {
      sub.subscription.unsubscribe()
    }
  }, [navigate])

  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut()
    if (error) return toast.error(error.message)

    toast.success("Logged out ✅")
    navigate("/")
  }

  if (loading) {
    return (
      <div className="section-padding">
        <div className="container-custom max-w-2xl mx-auto">
          <div className="p-10 text-center">Loading profile...</div>
        </div>
      </div>
    )
  }

  if (!user) {
    return null
  }

  const isInternalAuthEmail = (value: string | null | undefined) => Boolean(value?.endsWith("@phone.svv"))

  const fullName = user.user_metadata?.full_name || "User"
  const emailCandidate =
    profile?.auth_method === "phone"
      ? profile?.notification_email
      : profile?.email ?? user.email

  const email = emailCandidate && !isInternalAuthEmail(emailCandidate) ? emailCandidate : "No email"

  const phone = profile?.phone || user.user_metadata?.phone || "Not provided"
  const createdAt = new Date(user.created_at).toLocaleDateString("en-IN", {
    year: "numeric",
    month: "long",
    day: "numeric",
  })

  return (
    <div className="section-padding">
      <div className="container-custom max-w-3xl mx-auto">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-foreground">Profile</h1>
          <p className="text-muted-foreground mt-2">Manage your account information</p>
        </div>

        {/* Profile Card */}
        <Card className="border border-primary/10 shadow-lg overflow-hidden mb-8">
          <div className="h-1 bg-gradient-to-r from-primary to-primary/50"></div>
          <CardHeader className="bg-primary/5 pb-3">
            <div className="flex items-center gap-3 sm:gap-4">
              <div className="h-14 w-14 sm:h-16 sm:w-16 rounded-full bg-primary/20 text-primary font-bold text-lg sm:text-xl flex items-center justify-center flex-shrink-0">
                {(fullName?.[0] ?? "U").toUpperCase()}
              </div>
              <div className="min-w-0">
                <CardTitle className="text-lg sm:text-xl mb-0.5 truncate">{fullName}</CardTitle>
                <p className="text-xs sm:text-sm text-muted-foreground truncate">{email}</p>
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-6 space-y-4">
            {/* Profile Info Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Email */}
              <div className="border border-gray-200 rounded-lg p-3">
                <div className="flex items-center gap-2 mb-1.5">
                  <Mail className="h-4 w-4 text-primary" />
                  <label className="font-semibold text-xs text-gray-700">Email</label>
                </div>
                <p className="text-sm text-gray-900 break-all">{email}</p>
              </div>

              {/* Full Name */}
              <div className="border border-gray-200 rounded-lg p-3">
                <div className="flex items-center gap-2 mb-1.5">
                  <User className="h-4 w-4 text-primary" />
                  <label className="font-semibold text-xs text-gray-700">Full Name</label>
                </div>
                <p className="text-sm text-gray-900">{fullName}</p>
              </div>

              {/* Phone */}
              <div className="border border-gray-200 rounded-lg p-3">
                <div className="flex items-center gap-2 mb-1.5">
                  <Phone className="h-4 w-4 text-primary" />
                  <label className="font-semibold text-xs text-gray-700">Phone</label>
                </div>
                <p className="text-sm text-gray-900">{phone}</p>
              </div>

              {/* Member Since */}
              <div className="border border-gray-200 rounded-lg p-3">
                <div className="flex items-center gap-2 mb-1.5">
                  <Calendar className="h-4 w-4 text-primary" />
                  <label className="font-semibold text-xs text-gray-700">Member Since</label>
                </div>
                <p className="text-sm text-gray-900">{createdAt}</p>
              </div>
            </div>

            {/* User ID (for reference) */}
            <div className="border border-gray-200 rounded-lg p-3 bg-gray-50">
              <label className="font-semibold text-xs text-gray-700 block mb-1.5">User ID</label>
              <p className="text-xs text-gray-600 break-all font-mono">{user.id}</p>
            </div>
          </CardContent>
        </Card>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-4 justify-between">
          <div className="flex flex-col sm:flex-row gap-4">
            <Button
              onClick={() => navigate("/orders")}
              className="gap-2"
            >
              View My Orders
            </Button>
          </div>
          <Button
            onClick={handleLogout}
            variant="destructive"
            className="gap-2"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </Button>
        </div>
      </div>
    </div>
  )
}
