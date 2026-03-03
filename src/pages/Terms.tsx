export default function Terms() {
  return (
    <div className="min-h-screen bg-white p-8 max-w-4xl mx-auto">
      <h1 className="text-3xl font-bold mb-6">Terms & Conditions</h1>

      <h3 className="font-semibold mt-6">Products & Pricing</h3>
      <p className="mt-2">
        All product prices are listed in INR and are subject to change without notice.
      </p>

      <h3 className="font-semibold mt-6">Order Acceptance</h3>
      <p className="mt-2">
        We reserve the right to cancel any order due to pricing errors, stock issues, or suspicious activity.
      </p>

      <h3 className="font-semibold mt-6">No Refund Policy</h3>
      <p className="mt-2">
        All sales are final. Please review our Refund Policy before making a purchase.
      </p>

      <h3 className="font-semibold mt-6">Contact Information</h3>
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