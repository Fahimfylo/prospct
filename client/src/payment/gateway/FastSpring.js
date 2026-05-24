import axios from "axios";
import API_CONFIG from "../../utils/apiConstant";
import Cookies from "js-cookie";

const BASE_URL = API_CONFIG.API_ENDPOINT;

/**
 * FastSpring SBL (Storefront Builder Library) Gateway
 * 
 * REQUIREMENTS:
 * 1. Add this script tag to your index.html <head>:
 *    <script 
 *      id="fsc-api"
 *      src="https://sbl.onfastspring.com/sbl/1.0.6/fastspring-builder.min.js"
 *      type="text/javascript"
 *      data-storefront="prospct.test.onfastspring.com"
 *      data-access-key="U46CRMFZROOYBDPE-XUBUW"
 *      data-data-callback="dataCallback"
 *      data-error-callback="fsErrorCallback"
 *      data-popup-closed="onFSPopupClosed"
 *      data-continuous="true">
 *    </script>
 * 
 * 2. Global callbacks must be defined BEFORE React mounts (add to index.html <script>):
 *    <script>
 *      window.dataCallback = function(data) {
 *        console.log("[FastSpring] totalValue:", data.totalValue, "| currency:", data.currency);
 *        if (data.totalValue > 0) {
 *          console.log("[FastSpring] ✓ Session valid with value:", data.totalValue);
 *        } else {
 *          console.warn("[FastSpring] ✗ Session empty - check product paths");
 *        }
 *      };
 *      window.fsErrorCallback = function(code, url) {
 *        console.error("[FastSpring] SBL error:", code, url);
 *      };
 *      window.onFSPopupClosed = function(orderRef) {
 *        if (orderRef?.id) window.location.replace("/dashboard");
 *      };
 *    </script>
 */

const useFastSpringGateway = () => {

  /**
   * Atomic push to FastSpring - Single call with reset + secure + checkout
   * This ensures the session is valid before the popup opens.
   */
  const pushToFastSpring = async (email, firstName, lastName, items, productData = []) => {
    if (!items?.length) {
      throw new Error("No items provided for FastSpring checkout.");
    }

    if (!window.fastspring?.builder) {
      throw new Error("FastSpring SBL not loaded. Check index.html script tag.");
    }

    // Format items for secure payload (backend expects product + price)
    const formattedItems = items.map((item) => ({
      product: item.product,  // Must match FastSpring Dashboard Path exactly
      quantity: item.quantity || 1,
      price: item.price,
    }));

    console.log("[FastSpring] Requesting secure payload for:", formattedItems);

    // Get server-signed secure payload
    const { data } = await axios.post(
      `${BASE_URL}/api/payment/fastspring/secure-payload`,
      { items: formattedItems, productData },
      {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${Cookies.get("userAccessToken")}`,
        },
      }
    );

    const { securePayload, secureKey } = data;
    if (!securePayload || !secureKey) {
      throw new Error("Server returned empty securePayload or secureKey.");
    }

    // Apply security signature
    window.fastspring.builder.secure(securePayload, secureKey);

    // ATOMIC PUSH: reset + products + checkout in ONE call
    // This ensures FastSpring validates everything together
    const sessionData = {
      reset: true,  // Clear any existing session
      products: items.map(item => ({
        path: item.product,      // MUST match FastSpring Dashboard Path
        quantity: item.quantity || 1
      })),
      checkout: true  // Trigger popup immediately after push
    };

    console.log("[FastSpring] Atomic push:", JSON.stringify(sessionData, null, 2));
    
    // Single atomic call - this is the key to avoiding empty-session errors
    window.fastspring.builder.push(sessionData);
  };

  return { pushToFastSpring };
};

export default useFastSpringGateway;
