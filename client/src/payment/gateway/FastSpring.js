import { useCallback, useEffect } from "react";
import axios from "axios";
import API_CONFIG from "../../utils/apiConstant";
import Cookies from "js-cookie";

const BASE_URL = API_CONFIG.API_ENDPOINT;

const useFastSpringGateway = () => {

  const handleWebhookData = useCallback((data) => {
//console.log("FastSpring webhook callback invoked");
    try {
      axios.post(
        `${BASE_URL}/api/payment/fastspring/webhook`,
        data,
        {
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${Cookies.get("accessToken")}`,
          },
        },
      );
    } catch (error) {
      console.log(error);
    }
  }, []);

  useEffect(() => {
    // Redirects upon closing the popup
    window.onFSPopupClosed = function (orderReference) {
      if (window.fastspring && window.fastspring.builder) {
        window.fastspring.builder.reset();
      }
      if (orderReference && orderReference.id) {
        window.location.replace("dashboard");
      }
    };

    window.fastSpringWebhookCallback = handleWebhookData;

    window.dataCallback = function(data) {
      try {
        console.log("FastSpring event triggered:", data);
      } catch (error) {
        console.error("Callback error:", error);
      }
    };

    const addSBL = () => {
      const scriptId = "fsc-api";
      const existingScript = document.getElementById(scriptId);
      if (!existingScript) {
        const script = document.createElement("script");
        script.type = "text/javascript";
        script.id = scriptId;
        script.src =
          "https://sbl.onfastspring.com/sbl/1.0.6/fastspring-builder.min.js";
        script.dataset.storefront = "prospct.onfastspring.com/popup-prospct";
        script.setAttribute("data-popup-closed", "onFSPopupClosed");
        script.setAttribute("data-access-key", "U46CRMFZROOYBDPE-XUBUW");
        script.setAttribute("data-data-callback", "dataCallback");
        script.setAttribute("data-error-callback", "dataCallback");
        // data-continuous keeps the SBL session alive between builder.push() calls.
        // Without it the session is torn down, causing the 400 empty-session error.
        script.setAttribute("data-continuous", "true");
        script.setAttribute(
          "data-popup-webhook-received",
          "fastSpringWebhookCallback",
        );
        script.onload = () => console.log("FastSpring script loaded.");
        script.onerror = () => console.log("Error loading FastSpring script.");
        document.body.appendChild(script);
      }
    };

    addSBL();
  }, [handleWebhookData]);

  /**
   * Fetches a pre-signed securePayload/secureKey from the backend
   * and passes it to FastSpring's SBL.  The RSA private key NEVER
   * touches the browser.
   */
  const pushToFastSpring = async (email, firstName, lastName, items) => {
    try {
      // ── 1. Format items with 'product' key (required by the backend service) ──
      // The backend's generateSecurePayload reads item.product to build the
      // encrypted payload. Using 'path' here caused item.product to become
      // undefined in the secure payload → FastSpring returned empty-session.
      const formattedItems = items.map((item) => ({
        product: item.product,   // must be 'product' for the backend
        quantity: item.quantity || 1,
        price: item.price,
      }));

      // ── 2. Exchange items for a server-signed secure payload ──
      // The RSA private key never leaves the server.
      const { data } = await axios.post(
        `${BASE_URL}/api/payment/fastspring/secure-payload`,
        { items: formattedItems },
        {
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${Cookies.get("accessToken")}`,
          },
        },
      );

      const { securePayload, secureKey } = data;

      if (!securePayload || !secureKey) {
        console.error("[FastSpring] Server returned empty securePayload or secureKey.");
        return;
      }

      if (!window.fastspring?.builder) {
        console.error("[FastSpring] SBL is not loaded yet.");
        return;
      }

      // ── 3. Secure Checkout sequence (official FastSpring SBL docs) ──
      // builder.secure() populates the session from the encrypted payload.
      // builder.checkout() opens the popup using that session.
      // Do NOT call builder.push() after builder.secure() — it conflicts
      // and wipes the session, causing variation-not-found / totalValue:0.
      window.fastspring.builder.secure(securePayload, secureKey);
      window.fastspring.builder.checkout();

    } catch (error) {
      console.error("[FastSpring] Checkout error:", error?.response?.data || error.message);
    }
  };

  return { pushToFastSpring };
};

export default useFastSpringGateway;
