import React, { useState } from "react";

function PerfectMoneyForm() {
  const [paymentId, setPaymentId] = useState("");
  const [paymentAmount, setPaymentAmount] = useState("");

  return (
    <div>
      <form action="https://perfectmoney.com/api/step1.asp" method="POST">
        <input type="hidden" name="PAYEE_ACCOUNT" value="U33367904" />
        <input type="hidden" name="PAYEE_NAME" value="Prospct" />

        <input
          type="text"
          name="PAYMENT_ID"
          value={paymentId}
          onChange={(e) => setPaymentId(e.target.value)}
          placeholder="Enter Payment ID"
          required
        />
        <br />

        <input
          type="text"
          name="PAYMENT_AMOUNT"
          value={paymentAmount}
          onChange={(e) => setPaymentAmount(e.target.value)}
          placeholder="Enter Payment Amount"
          required
        />
        <br />

        <input type="hidden" name="PAYMENT_UNITS" value="USD" />
        <input type="hidden" name="STATUS_URL" value="info@prospct.io" />
        <input
          type="hidden"
          name="PAYMENT_URL"
          value="https://localhost:5173"
        />
        <input type="hidden" name="PAYMENT_URL_METHOD" value="LINK" />
        {/* <input
          type="hidden"
          name="NOPAYMENT_URL"
          value="https://app.prospct.io"
        />
        <input type="hidden" name="NOPAYMENT_URL_METHOD" value="LINK" /> */}
        <input type="hidden" name="SUGGESTED_MEMO" value="" />
        <input type="hidden" name="BAGGAGE_FIELDS" value="" />

        <input type="submit" name="PAYMENT_METHOD" value="Pay Now!" />
      </form>
    </div>
  );
}

export default PerfectMoneyForm;
