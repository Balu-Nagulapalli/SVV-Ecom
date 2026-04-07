import { requireAdmin } from "./_utils/adminAuth"

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" })
    return
  }

  const auth = await requireAdmin(req, res)
  if (!auth) return

  const id = req.body?.id?.trim()
  const nextPrice = Number(req.body?.price)
  const nextMrpRaw = req.body?.mrp
  const nextStock = Number(req.body?.stock)

  if (!id) {
    res.status(400).json({ error: "Product id is required" })
    return
  }

  if (!Number.isFinite(nextPrice) || nextPrice < 0) {
    res.status(400).json({ error: "Invalid price" })
    return
  }

  if (!Number.isFinite(nextStock) || nextStock < 0 || !Number.isInteger(nextStock)) {
    res.status(400).json({ error: "Invalid stock" })
    return
  }

  let nextMrp = null
  if (nextMrpRaw !== null && nextMrpRaw !== undefined && `${nextMrpRaw}`.trim() !== "") {
    const parsed = Number(nextMrpRaw)
    if (!Number.isFinite(parsed) || parsed < 0) {
      res.status(400).json({ error: "Invalid MRP" })
      return
    }
    nextMrp = parsed
  }

  const { data, error } = await auth.adminClient
    .from("products")
    .update({
      price: nextPrice,
      mrp: nextMrp,
      stock: nextStock,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select("id,name,category,price,mrp,stock")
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
