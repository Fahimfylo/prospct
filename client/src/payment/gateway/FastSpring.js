import { useCallback, useEffect, useRef } from "react";
import axios from "axios";
import API_CONFIG from "../../utils/apiConstant";
import Cookies from "js-cookie";

const BASE_URL = API_CONFIG.API_ENDPOINT;

const useFastSpringGateway = () => {

  // ── One-shot flag ────────────────────────────────────────────────────────────
  // builder.secure() is ASYNC: it sends the payload to FastSpring's servers.
  // Calling builder.checkout() immediately after races against it and fires
  // before the session is populated → empty-session / totalValue:0.
  //
  // The fix: set pendingCheckout = true when the user clicks, then let
  // dataCallback trigger checkout once FastSpring confirms totalValue > 0.
  const pendingCheckout = useRef(false);

  const handleWebhookData = useCallback((data) => {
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
      console.error("[FastSpring] Webhook relay error:", error);
    }
  }, []);

  useEffect(() => {
    // ── Popup closed handler ──────────────────────────────────────────────────
    window.onFSPopupClosed = function (orderReference) {
      pendingCheckout.current = false;
      if (window.fastspring?.builder) {
        window.fastspring.builder.reset();
      }
      if (orderReference?.id) {
        window.location.replace("dashboard");
      }
    };

    window.fastSpringWebhookCallback = handleWebhookData;

    // ── dataCallback: fires whenever FastSpring session state changes ─────────
    // This is the only reliable place to call builder.checkout() after
    // builder.secure() because it only runs once the session is hydrated.
    window.dataCallback = function (data) {
      console.log("[FastSpring] Session update:", data);

      if (pendingCheckout.current) {
        if (data?.totalValue > 0) {
          // Session is populated — safe to open the popup now
          pendingCheckout.current = false;
          window.fastspring.builder.checkout();
        } else if (data?.error) {
          // FastSpring returned an error (e.g. variation-not-found)
          pendingCheckout.current = false;
          console.error("[FastSpring] Session error from server:", data.error);
        }
      }
    };

    // ── Error callback ────────────────────────────────────────────────────────
    window.fsErrorCallback = function (code, url) {
      pendingCheckout.current = false;
      console.error("[FastSpring] SBL error:", code, url);
    };

    // ── Inject SBL script (once) ──────────────────────────────────────────────
    const scriptId = "fsc-api";
    if (!document.getElementById(scriptId)) {
      const script = document.createElement("script");
      script.type = "text/javascript";
      script.id = scriptId;
      script.src = "https://sbl.onfastspring.com/sbl/1.0.6/fastspring-builder.min.js";
      script.dataset.storefront = "prospct.onfastspring.com/popup-prospct";
      script.setAttribute("data-popup-closed", "onFSPopupClosed");
      script.setAttribute("data-access-key", "U46CRMFZROOYBDPE-XUBUW");
      script.setAttribute("data-data-callback", "dataCallback");
      script.setAttribute("data-error-callback", "fsErrorCallback");
      // data-continuous keeps the SBL session alive between calls.
      script.setAttribute("data-continuous", "true");
      script.setAttribute("data-popup-webhook-received", "fastSpringWebhookCallback");
      script.onload = () => console.log("[FastSpring] SBL script loaded.");
      script.onerror = () => console.error("[FastSpring] SBL script failed to load.");
      document.body.appendChild(script);
    }
  }, [handleWebhookData]);

  /**
   * Request a server-signed secure session and open the FastSpring popup.
   *
   * Flow:
   *   1. POST items to /secure-payload  → get AES-encrypted securePayload + secureKey
   *   2. builder.secure(payload, key)   → FastSpring decrypts it on their servers (ASYNC)
   *   3. dataCallback fires with totalValue > 0
   *   4. builder.checkout()             → popup opens with populated session
   */
  const pushToFastSpring = async (email, firstName, lastName, items) => {
    try {
      if (!items?.length) {
        console.warn("[FastSpring] No items provided.");
        return;
      }

      const formattedItems = items.map((item) => ({
        product: item.product,   // backend reads 'product', not 'path'
        quantity: item.quantity || 1,
        price: item.price,
      }));

      // Step 1 — get server-signed payload (private key never leaves server)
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
        console.error("[FastSpring] SBL not loaded. Ensure the script tag is mounted.");
        return;
      }

      // Step 2 — arm the one-shot flag so dataCallback knows to open checkout
      pendingCheckout.current = true;

      // Step 3 — send encrypted payload to FastSpring (async, fires dataCallback when ready)
      window.fastspring.builder.secure(securePayload, secureKey);

      // ⚠️  Do NOT call builder.checkout() here — the session is not ready yet.
      // dataCallback will call it once totalValue > 0 is confirmed.

    } catch (error) {
      pendingCheckout.current = false;
      console.error("[FastSpring] Checkout error:", error?.response?.data || error.message);
    }
  };

  return { pushToFastSpring };
};

export default useFastSpringGateway;
