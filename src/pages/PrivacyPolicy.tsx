export default function PrivacyPolicy() {
  return (
    <div className="min-h-screen bg-white p-8 max-w-4xl mx-auto">
      <h1 className="text-3xl font-bold mb-6">Privacy Policy</h1>

      <p className="mb-4">Last updated: March 2026</p>

      <p className="mb-4">
        SVV Fancy & General Stores respects your privacy and is committed to protecting your personal information.
      </p>

      <h3 className="font-semibold mt-6">Information We Collect</h3>
      <ul className="list-disc ml-6 mt-2">
        <li>Name</li>
        <li>Email address</li>
        <li>Shipping address</li>
        <li>Phone number</li>
        <li>Payment details (processed securely via Razorpay)</li>
      </ul>

      <h3 className="font-semibold mt-6">How We Use Your Information</h3>
      <ul className="list-disc ml-6 mt-2">
        <li>To process and deliver your orders</li>
        <li>To provide customer support</li>
        <li>To send order confirmations and updates</li>
      </ul>

      <h3 className="font-semibold mt-6">Payment Security</h3>
      <p className="mt-2">
        All payments are processed securely through Razorpay. We do not store your card details.
      </p>

      <h3 className="font-semibold mt-6">Contact</h3>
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