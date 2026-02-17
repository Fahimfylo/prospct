import CustomPlanCard from "./CustomPlanCard";
import PackageCard from "./PackageCard";

export default function PackageSection({
  plans,
  selectedPlan,
  setSelectedPlan,
  isAnnually,
  setIsAnnually,
}) {
  const handleCardClick = (plan) => {
    if (selectedPlan && selectedPlan._id === plan._id) {
      setSelectedPlan(null);
    } else {
      setSelectedPlan(plan);
    }
  };

  const handleToggle = () => {
    setIsAnnually(!isAnnually);
  };

  return (
    <div className="w-[calc(100%-60px)] mx-auto pb-5">
      <div className="flex items-center justify-end h-6 my-6 rounded plan-billing-selection">
        <div className="flex items-center justify-center">
          <div
            className={`${
              isAnnually ? "text-gray-500" : "text-blue-600"
            } text-sm font-semibold mr-2`}
          >
            Monthly
          </div>

          <button
            type="button"
            className={`relative w-10 h-5 rounded-full transition-all duration-300 ${
              isAnnually ? "bg-blue-600" : "bg-gray-300"
            }`}
            onClick={handleToggle}
          >
            <span
              className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow-md transition-transform duration-300 transform ${
                isAnnually ? "translate-x-5" : "translate-x-0"
              }`}
            />
            <span className="sr-only">
              {isAnnually ? "Annually" : "Monthly"}
            </span>
          </button>

          <div
            className={`${
              isAnnually ? "text-blue-600" : "text-gray-500"
            } text-sm font-semibold ml-2`}
          >
            Annual billing
          </div>
        </div>
        {isAnnually ? (
          <div className="flex items-center justify-center h-6 px-2 ml-3 text-xs font-semibold text-white bg-yellow-500 rounded-md">
            Save -30%
          </div>
        ) : null}
      </div>

      <div className="grid justify-center grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 plan-billing-packages">
        {plans.map((plan) => (
          <PackageCard
            key={plan._id}
            title={plan.name}
            emails={plan.features.emailCredits.max}
            verifications={plan.features.verificationCredits.max}
            price={plan.pricing.monthly.price}
            annualPrice={plan.pricing.yearly.price}
            annually={isAnnually}
            isSelected={selectedPlan && selectedPlan._id === plan._id}
            onClick={() => handleCardClick(plan)}
          />
        ))}
      </div>
    </div>
  );
}
