import React from "react";

const PricingCard = () => {
  return (
    <div className="max-w-sm mx-auto border rounded-lg shadow-md p-6 text-center">
      <h2 className="text-blue-600 font-semibold text-xl mb-4">Professional</h2>
      <p className="text-3xl font-bold mb-2">
        $149 <span className="text-base font-normal">/month</span>
      </p>
      <p className="mb-6">
        10000 valid emails
        <br />
        500 verifications
      </p>

      <button className="bg-blue-600 text-white px-6 py-2 rounded mb-6 hover:bg-blue-700 transition">
        Subscribe
      </button>

      <ul className="text-left text-gray-700 space-y-2">
        <li>Select 25 Records at a Time</li>
        <li>200 Email verification credit</li>
        <li>25 Phone number credit</li>
        <li>100 Export credit</li>
        <li>Basic filters</li>
        <li>Export files CSV & XLSX</li>
        <li>Priority live support</li>
        <li>Custom domain tracking</li>
      </ul>
    </div>
  );
};

export default PricingCard;
