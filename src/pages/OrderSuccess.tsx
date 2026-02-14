import { Link, useLocation, useParams } from "react-router-dom"
import { Button } from "@/components/ui/button"

export default function OrderSuccess() {
  const { orderId } = useParams()
  const location = useLocation()
  const orderCode = (location.state as any)?.orderCode as string | undefined

  return (
    <div className="min-h-[70vh] flex items-center justify-center">
      <div className="text-center space-y-4">
        <h1 className="text-3xl font-bold text-green-600">Order Placed Successfully 🎉</h1>

        {orderCode ? (
          <>
            <p>Your Order Code:</p>
            <p className="font-mono text-lg">{orderCode}</p>
          </>
        ) : null}

        <p>Your Order ID:</p>
        <p className="font-mono text-sm break-all text-muted-foreground">{orderId}</p>

        <div className="flex items-center justify-center gap-3">
          <Link to="/orders">
            <Button variant="outline">View My Orders</Button>
          </Link>
          <Link to="/products">
            <Button>Continue Shopping</Button>
          </Link>
        </div>
      </div>
    </div>
  )
}
