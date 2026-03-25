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
      const formattedItems = items.map((item) => ({
        path: item.product,
        quantity: item.quantity || 1,
      }));

      // Request the server-signed payload — RSA key stays on the server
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

      // Guard: ensure the backend returned valid tokens before calling checkout
      /*if (!securePayload || !secureKey) {
        console.error("FastSpring: server returned empty securePayload or secureKey.");
        return;
      }

      // Pass the encrypted payload to FastSpring
      if (window.fastspring && window.fastspring.builder) {
        window.fastspring.builder.secure(securePayload, secureKey);
        window.fastspring.builder.checkout();*/
      if (window.fastspring && window.fastspring.builder) {
        // 3. SECURE the session first
        window.fastspring.builder.secure(securePayload, secureKey);

        // 4. PUSH the items to the session (CRITICAL FIX)
        // Note: SBL push expects 'path' in the products array.
        window.fastspring.builder.push({
          products: formattedItems,
          checkout: true // This triggers the checkout automatically after the push
        });

      } else {
        console.error("FastSpring SBL is not loaded.");
      }
    } catch (error) {
      console.error("FastSpring checkout error:", error?.response?.data || error.message);
    }
  };

  return { pushToFastSpring };
};

export default useFastSpringGateway;
