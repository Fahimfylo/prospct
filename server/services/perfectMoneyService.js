const generatePerfectMoneyForm = ({ amount, paymentId }) => {
  const backendUrl = process.env.BACKEND_URL || "https://yourbackend.com";
  const frontendUrl = process.env.FRONTEND_URL || "https://app.prospct.io";

  const formFields = {
    PAYEE_ACCOUNT: process.env.PERFECTMONEY_PAYEE_ACCOUNT || "U33367904",
    PAYEE_NAME: "Prospct",
    PAYMENT_ID: String(paymentId || Date.now()),
    PAYMENT_AMOUNT: Number(amount).toFixed(2),
    PAYMENT_UNITS: "USD",
    STATUS_URL: `${backendUrl}/api/payment/perfectmoney/ipn`,
    PAYMENT_URL: `${frontendUrl}/billing/success`,
    PAYMENT_URL_METHOD: "LINK",
    NOPAYMENT_URL: `${frontendUrl}/billing/cancel`,
    NOPAYMENT_URL_METHOD: "LINK",
  };

  return `
      <form id="perfectMoneyForm" action="https://perfectmoney.com/api/step1.asp" method="POST">
        ${Object.keys(formFields)
          .map(
            (key) =>
              `<input type="hidden" name="${key}" value="${formFields[key]}">`
          )
          .join("")}
        <button type="submit">Proceed with Payment</button>
      </form>
      <script>document.getElementById('perfectMoneyForm').submit();</script>
    `;
};

module.exports = { generatePerfectMoneyForm };
