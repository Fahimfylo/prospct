function PaymentCard({ title, imgSrc, selectedMethod, onSelect }) {
  return (
    <label
      className={`relative block w-full p-4 transition-all duration-300 border rounded-lg cursor-pointer
        ${
          selectedMethod === title
            ? "border-blue-300 shadow-md bg-blue-50"
            : "hover:bg-blue-50 hover:border-blue-300 hover:shadow-md"
        }`}
      onClick={() => onSelect(title)}
    >
      <div className="flex items-center space-x-4">
        {/* Radio Button */}
        <input
          type="radio"
          name="payment-method"
          className="hidden peer" // Hidden radio button with peer for targeting
          checked={selectedMethod === title}
          onChange={() => onSelect(title)}
        />

        {/* Logo and Title */}
        <img src={imgSrc} alt={title} className="object-contain w-16 h-8" />
        <span className="font-medium text-gray-700">{title}</span>
      </div>

      {/* Border and Shadow Change when selected */}
      <div className="absolute inset-0 border-2 border-transparent rounded-lg peer-checked:border-blue-500 peer-checked:shadow-lg"></div>
    </label>
  );
}

export default PaymentCard;
