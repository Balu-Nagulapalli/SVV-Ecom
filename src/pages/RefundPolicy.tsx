export default function RefundPolicy() {
  return (
    <div className="min-h-screen bg-white p-8 max-w-4xl mx-auto">
      <h1 className="text-3xl font-bold mb-6">Refund Policy</h1>

      <p className="mb-4">Last updated: March 2026</p>

      <h3 className="font-semibold mt-6">No Refund Policy</h3>
      <p className="mt-2">
        All sales are final. We do not accept returns or provide refunds once an order has been placed and confirmed.
      </p>

      <h3 className="font-semibold mt-6">Damaged or Incorrect Products</h3>
      <p className="mt-2">
        If you receive a damaged or incorrect product, please contact us within 24 hours of delivery with proper photo proof.
      </p>

      <h3 className="font-semibold mt-6">Contact Us</h3>
      <p className="mt-2">
        Email:{" "}
        <a
          href="mailto:svvfancystores@gmail.com"
          className="text-blue-600 underline"
        >
          svvfancystores@gmail.com
        </a>
      </p>
    </div>
  )
}