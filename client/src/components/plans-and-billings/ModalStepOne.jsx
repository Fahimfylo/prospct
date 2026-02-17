import React from "react";
import { useState } from "react";
import axios from "axios";

const ModalStepOne = ({
  selectedPlan,
  isAnnually,
  payableAmount,
  setPayableAmount,
  additionalCredits,
  goToNextStep,
  loading,
  error,
  handleInputChange,
  selectCoupon,
  couponCode,
  coupon,
}) => {
  const billingCycle = isAnnually ? "Annually" : "Monthly";
  const planCost = isAnnually
    ? selectedPlan?.pricing?.yearly?.price || 0
    : selectedPlan?.pricing?.monthly?.price || 0;
  const planName = selectedPlan?.name || "No Plan Selected";

  const email_credit = payableAmount - planCost;

  return (
    <>
      <div>
        <h3 className="mb-2 font-semibold">Plan and period</h3>
        <p className="text-gray-500">{planName}</p>
        {selectedPlan && (
          <div className="grid grid-cols-2 mt-2 text-sm text-gray-500">
            <p>{selectedPlan?.features.emailCredits.max} valid emails</p>
            <p>{selectedPlan?.features.phoneCredits.max} phone credits</p>
            <p>
              {selectedPlan?.features.verificationCredits.max +
                additionalCredits?.quantity}{" "}
              verifications
            </p>
          </div>
        )}
      </div>

      <div className="mt-6">
        <h3 className="mb-2 font-semibold">Summary</h3>
        {/* Summary content */}
        <div className="grid grid-cols-2 mb-1 text-sm text-gray-600">
          <span>Period</span>
          <span className="text-blue-600">{billingCycle}</span>
        </div>
        <div className="grid grid-cols-2 mb-1 text-sm text-gray-600">
          <span>Plan cost</span>
          <span>${planCost} USD</span>
        </div>
        <div className="grid grid-cols-2 mb-1 text-sm text-gray-600">
          <span>Email Verification credits</span>
          <span>${email_credit} USD</span>
        </div>
        <div className="grid grid-cols-2 mb-1 text-sm text-gray-600">
          <span>Subtotal</span>
          <span>${payableAmount} USD</span>
        </div>
        <div className="grid grid-cols-2 mb-1 text-sm text-gray-600">
          <span>Tax</span>
          <span>$0 USD</span>
        </div>
        <div className="grid grid-cols-2 text-sm font-bold">
          <span>Total</span>
          <span>${payableAmount} USD</span>
        </div>
      </div>

      <div className="mt-6">
        <h3 className="mb-2 font-semibold">Payer</h3>
        {/* Payer content */}
        <div className="flex items-center space-x-4">
          <label className="inline-flex items-center">
            <input
              type="radio"
              name="payer"
              value="individual"
              className="form-radio"
              defaultChecked
            />
            <span className="ml-2">Individual</span>
          </label>
          <label className="inline-flex items-center">
            <input
              type="radio"
              name="payer"
              value="company"
              className="form-radio"
            />
            <span className="ml-2">Company</span>
          </label>
        </div>
      </div>

      <div className="py-3 mt-2">
        <h2 className="mb-2 font-semibold">Apply Coupon</h2>
        <div className="flex justify-between items-center">
          <form onSubmit={selectCoupon}>
            <input
              type="text"
              value={couponCode}
              onChange={handleInputChange}
              placeholder="Enter coupon code"
              className="border border-gray-300 px-2 py-1 w-40"
            />
            <button
              type="submit"
              className="bg-blue-500 ml-2 text-white px-3 py-1 rounded-sm"
            >
              Apply
            </button>
          </form>

          {loading && <p>Loading...</p>}
          {error && <p style={{ color: "red" }}>{error}</p>}

          {coupon && (
            <div className="ml-2 text-blue-500">
              <h3>{coupon.code} Applied</h3>
            </div>
          )}
        </div>
      </div>

      <div className="mt-6">
        <button
          className="flex items-center justify-center w-full py-2 text-white bg-blue-500 rounded hover:bg-blue-700"
          onClick={goToNextStep}
        >
          Next
        </button>
      </div>
    </>
  );
};

export default ModalStepOne;
