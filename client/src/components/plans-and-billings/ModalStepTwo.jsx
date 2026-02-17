import PaymentCard from "./PaymentCard";

const ModalStepTwo = ({
  paymentMethods,
  selectedMethod,
  handleSelectMethod,
  goToPreviousStep,
  onCheckOut,
  isProcessing,
  note,
}) => {
  return (
    <>
      <div className="mt-6">
        <h3 className="mb-5 font-semibold">Payment Method</h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {paymentMethods.map((method, index) => (
            <PaymentCard
              key={index}
              title={method.title}
              imgSrc={method.src}
              selectedMethod={selectedMethod}
              onSelect={handleSelectMethod}
            />
          ))}
        </div>
      </div>

      <div className="flex justify-between mt-6">
        <button
          className="px-4 py-2 text-blue-500 border border-blue-500 rounded hover:bg-blue-500 hover:text-white"
          onClick={goToPreviousStep}
        >
          Back
        </button>

        <button
          className={`px-4 py-2 text-white bg-blue-500 rounded hover:bg-blue-700 ${
            !selectedMethod && "opacity-50 cursor-not-allowed"
          }`}
          onClick={() => onCheckOut(selectedMethod)}
          disabled={isProcessing || !selectedMethod}
        >
          {isProcessing ? "Processing..." : "Checkout"}
        </button>
      </div>

      {note && (
        <div className="flex justify-center">
          <p className="mt-6 text-sm text-gray-500">{note}</p>
        </div>
      )}
    </>
  );
};

export default ModalStepTwo;
