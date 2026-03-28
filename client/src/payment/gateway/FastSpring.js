import { useEffect } from "react";
import axios from "axios";
import API_CONFIG from "../../utils/apiConstant";
import Cookies from "js-cookie";

const BASE_URL = API_CONFIG.API_ENDPOINT;

const useFastSpringGateway = () => {

  useEffect(() => {
    // ── Popup closed handler ──────────────────────────────────────────────────
    window.onFSPopupClosed = function (orderReference) {
      if (window.fastspring?.builder) {
        window.fastspring.builder.reset();
      }
      if (orderReference?.id) {
        window.location.replace("dashboard");
      }
    };

    // ── dataCallback: fires whenever FastSpring session state changes ─────────
    window.dataCallback = function (data) {
      console.log("[FastSpring] Session update:", data);

      // ── Debug: surface product / variation errors ─────────────────────────
      if (data?.groups) {
        data.groups.forEach((group, i) => {
          console.log(`[FastSpring] Group[${i}]:`, JSON.stringify(group));
        });
      }
      if (data?.messages && data.messages.length > 0) {
        console.warn("[FastSpring] Session messages:", JSON.stringify(data.messages));
      }

      if (data?.error) {
        console.error("[FastSpring] Session error:", data.error);
      } else if (data?.totalValue === 0) {
        console.warn("[FastSpring] totalValue is 0 — verify product path mapping.");
      }
    };

    // ── Error callback ────────────────────────────────────────────────────────
    window.fsErrorCallback = function (code, url) {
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
      script.setAttribute("data-continuous", "true");
      script.onload = () => console.log("[FastSpring] SBL script loaded.");
      script.onerror = () => console.error("[FastSpring] SBL script failed to load.");
      document.body.appendChild(script);
    }
  }, []);

  const pushToFastSpring = async (email, firstName, lastName, items) => {
    if (!items?.length) {
      throw new Error("No items provided for FastSpring checkout.");
    }

    const formattedItems = items.map((item) => ({
      product: item.product,
      quantity: item.quantity || 1,
      price: item.price,
    }));

    // Step 1 — get server-signed payload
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
      throw new Error("Server returned empty securePayload or secureKey.");
    }

    if (!window.fastspring?.builder) {
      throw new Error("SBL not loaded. Ensure the script tag is mounted.");
    }

    // 1. Apply the security signature
    window.fastspring.builder.secure(securePayload, secureKey);
    // 2. Prepare the session data (Note: use 'path', not 'product')
    const sessionData = {
      reset: true,
      products: items.map(item => ({
        path: item.product, // MUST match the 'Path' in FS Dashboard
        quantity: item.quantity || 1
      })),
      checkout: true // This triggers the popup automatically after the push
    };
    // Step 2 & 3 — send encrypted payload and immediately trigger checkout
    console.log("[FastSpring Debug] Pushing to SBL:", sessionData);
    window.fastspring.builder.push(sessionData);
  };

  return { pushToFastSpring };
};

export default useFastSpringGateway;
