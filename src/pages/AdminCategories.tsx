import { useEffect, useMemo, useState } from "react"
import { supabase } from "@/lib/supabase"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { toast } from "sonner"
import { useLanguage } from "@/contexts/LanguageContext"

type Category = {
  id: string
  name: string
  slug: string | null
  description: string | null
  created_at?: string
}

export default function AdminCategories() {
  const { t } = useLanguage()
  const [rows, setRows] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const [query, setQuery] = useState("")
  const [saving, setSaving] = useState(false)

  const [editing, setEditing] = useState<Category | null>(null)
  const [form, setForm] = useState({
    name: "",
    slug: "",
    description: "",
  })

  const resetForm = () => {
    setForm({ name: "", slug: "", description: "" })
    setEditing(null)
  }

  const load = async () => {
    setLoading(true)
    setErrorMsg(null)

    const { data, error } = await supabase
      .from("categories")
      .select("id, name, slug, description, created_at")
      .order("name", { ascending: true })

    if (error) {
      setRows([])
      setErrorMsg(error.message)
      setLoading(false)
      return
    }

    setRows((data ?? []) as Category[])
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  const openEdit = (c: Category) => {
    setEditing(c)
    setForm({
      name: c.name ?? "",
      slug: c.slug ?? "",
      description: c.description ?? "",
    })
  }

  const validate = () => {
    if (!form.name.trim()) return "Name is required"
    // slug is optional, but if given, keep it clean
    const s = form.slug.trim()
    if (s && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s)) {
      return "Slug must be lowercase and hyphen-only (ex: 1-gram-jewellery)"
    }
    return null
  }

  const save = async () => {
    const err = validate()
    if (err) return toast.error(err)

    setSaving(true)
    try {
      const payload = {
        name: form.name.trim(),
        slug: form.slug.trim() || null,
        description: form.description.trim() || null,
      }

      if (editing) {
        const { error } = await supabase.from("categories").update(payload).eq("id", editing.id)
        if (error) throw error
        toast.success("Category updated ✅")
      } else {
        const { error } = await supabase.from("categories").insert(payload)
        if (error) throw error
        toast.success("Category created ✅")
      }

      resetForm()
      load()
    } catch (e: any) {
      toast.error(e?.message ?? "Save failed")
    } finally {
      setSaving(false)
    }
  }

  const remove = async (c: Category) => {
    const ok = confirm(`Delete category "${c.name}"?`)
    if (!ok) return

    const { error } = await supabase.from("categories").delete().eq("id", c.id)
    if (error) toast.error(error.message)
    else {
      toast.success("Category deleted")
      load()
    }
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return rows
    return rows.filter((c) => {
      const name = String(c.name ?? "").toLowerCase()
      const slug = String(c.slug ?? "").toLowerCase()
      return name.includes(q) || slug.includes(q)
    })
  }, [rows, query])

  return (
    <div className="section-padding">
      <div className="container-custom max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-3xl font-bold">Admin Categories</h1>

          <div className="flex gap-2">
            <Button variant="outline" onClick={load} disabled={loading}>
              {loading ? "Refreshing..." : "Refresh"}
            </Button>
          </div>
        </div>

        {/* Search */}
        <Card>
          <CardContent className="p-4 space-y-3">
            <div>
              <label className="text-sm font-medium">Search (Name / Slug)</label>
              <input
                className="w-full border p-2 rounded mt-1"
                placeholder="ex: jewellery, sarees"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            {errorMsg && (
              <div className="text-sm text-red-600">
                <b>Error:</b> {errorMsg}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Create/Edit */}
        <Card>
          <CardHeader>
            <CardTitle>{editing ? "Edit Category" : "Create Category"}</CardTitle>
          </CardHeader>
          <CardContent className="p-4 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Name</label>
                <input
                  className="w-full border p-2 rounded mt-1"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                />
              </div>

              <div>
                <label className="text-sm font-medium">Slug (optional)</label>
                <input
                  className="w-full border p-2 rounded mt-1"
                  placeholder="ex: 1-gram-jewellery"
                  value={form.slug}
                  onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
                />
              </div>

              <div className="md:col-span-2">
                <label className="text-sm font-medium">Description (optional)</label>
                <textarea
                  className="w-full border p-2 rounded mt-1 min-h-[80px]"
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                />
              </div>
            </div>

            <div className="flex gap-2">
              <Button onClick={save} disabled={saving}>
                {saving ? "Saving..." : editing ? "Update" : "Create"}
              </Button>

              <Button variant="outline" onClick={resetForm} disabled={saving}>
                Clear
              </Button>

              {editing && (
                <Button variant="outline" onClick={() => remove(editing)} disabled={saving}>
                  Delete
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* List */}
        {loading ? (
          <div className="p-10 text-center">Loading...</div>
        ) : filtered.length === 0 ? (
          <div className="text-center text-muted-foreground py-10">No categories found.</div>
        ) : (
          filtered.map((c) => (
            <Card key={c.id}>
              <CardContent className="p-4 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <div className="font-semibold">{c.name}</div>
                    <div className="text-sm text-muted-foreground">
                      Slug: {c.slug ?? "—"}
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => openEdit(c)}>
                      Edit
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => remove(c)}>
                      Delete
                    </Button>
                  </div>
                </div>

                {c.description ? (
                  <div className="text-sm text-muted-foreground">{c.description}</div>
                ) : null}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  )
}
