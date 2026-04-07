import { requireAdmin } from "../_utils/adminAuth"

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.status(405).json({ error: "Method not allowed" })
    return
  }

  const auth = await requireAdmin(req, res)
  if (!auth) return

  const idParam = req.query.id
  const id = Array.isArray(idParam) ? idParam[0] : idParam

  if (!id) {
    res.status(400).json({ error: "Product id is required" })
    return
  }

  const { data, error } = await auth.adminClient
    .from("products")
    .select("id,name,category,price,mrp,stock")
    .eq("id", id)
    .maybeSingle()

  if (error) {
    res.status(500).json({ error: error.message })
    return
  }

  if (!data) {
    res.status(404).json({ error: "Invalid Product" })
    return
  }

  res.status(200).json({ product: data })
}
