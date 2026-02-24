import { IoCheckmark } from "react-icons/io5";

export default function PackageSection({
  packageData,
  annually,
  isSelected,
  onClick,
}) {
  if (!packageData) return null;

  const { name, pricing, features } = packageData;

  const displayPrice = annually
    ? pricing?.yearly?.price || 0
    : pricing?.monthly?.price || 0;

  const billingCycle = annually ? "/year" : "/month";

  // 🔥 Dynamic Features From DB
  const featureList = [
    `Email verification credit: ${features?.verificationCredits?.max || 0}`,
    `Phone number credit: ${features?.phoneCredits?.max || 0}`,
    `Export credit: ${features?.exportCredits?.max || 0}`,
    `Max emails: ${features?.emailCredits?.max || 0}`,
    "Export files CSV & XLSX",
    features?.apiAccess && "API Access",
    features?.prioritySupport && "Priority live support",
    "Custom domain tracking",
  ].filter(Boolean); // removes false values

  return (
    <div
      onClick={onClick}
      className={`max-w-sm mx-auto p-6 text-center cursor-pointer transition-all border rounded-lg shadow-md ${
        isSelected ? "border-blue-500 ring-2 ring-blue-100" : "border-blue-400"
      }`}
    >
      <h2 className="text-blue-600 font-semibold text-xl mb-4">{name}</h2>

      <p className="text-3xl font-bold mb-2">
        ${displayPrice}
        <span className="text-base font-normal"> {billingCycle}</span>
      </p>

      <p className="mb-6">
        {features?.emailCredits?.max?.toLocaleString() || 0} valid emails
        <br />
        {features?.verificationCredits?.max?.toLocaleString() || 0}{" "}
        verifications
      </p>

      <button className="bg-blue-600 text-white px-6 py-2 rounded mb-6 hover:bg-blue-700 transition">
        Subscribe
      </button>

      {/* 🔥 Dynamic Feature List */}
      <ul className="text-left text-gray-700 space-y-3">
        {featureList.map((feature, index) => (
          <li key={index} className="flex items-start">
            <IoCheckmark className="w-5 h-5 mr-2 text-blue-600 mt-1" />
            <span>{feature}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
