import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export default function Orders() {
  const navigate = useNavigate()
  const [orders, setOrders] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchOrders()
  }, [])

  const fetchOrders = async () => {
    const { data, error } = await supabase
      .from('orders')
      .select(`
        *,
        order_items (
          product_id,
          quantity,
          price,
          products ( id, name )
        )
      `)
      .order('created_at', { ascending: false })

    if (!error) setOrders(data || [])
    setLoading(false)
  }

  if (loading) return <p className="p-10">Loading orders...</p>

  return (
    <div className="section-padding">
      <div className="container-custom">
        <h1 className="text-3xl font-bold mb-6">All Orders</h1>

        <div className="space-y-4">
          {orders.map(order => (
            <Card key={order.id}>
              <CardHeader>
                <CardTitle>Order #{order.id.slice(0, 8)}</CardTitle>
              </CardHeader>

              <CardContent>
                <p><b>Name:</b> {order.customer_name}</p>
                <p><b>Email:</b> {order.customer_email}</p>
                <p><b>Total:</b> ₹{order.total}</p>
                <p><b>Status:</b> {order.status}</p>

                <div className="mt-3">
                  <h3 className="font-semibold">Items:</h3>
                  {order.order_items.map((item: any, i: number) => (
                    <p key={i}>
                      <button
                        type="button"
                        onClick={() => {
                          const productId = String(item.product_id ?? '').trim()
                          if (!productId) return
                          navigate(`/product/${productId}`)
                        }}
                        className="text-left text-blue-700 hover:underline"
                      >
                        {item.products?.name ?? 'Product'}
                      </button>{' '}
                      × {item.quantity} = ₹{item.price * item.quantity}
                    </p>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  )
}
