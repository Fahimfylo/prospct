import { useCallback, useEffect } from "react";
import axios from "axios";
import API_CONFIG from "../../utils/apiConstant";
import Cookies from "js-cookie";
import CryptoJS from "crypto-js";
import JSEncrypt from "jsencrypt";

const BASE_URL = API_CONFIG.API_ENDPOINT;
// FastSpring provided public key
const FASTSPRING_PRIVATE_KEY = `-----BEGIN PRIVATE KEY-----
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
9j5quej13xichxmFFEge+7COLA0SqgZu
-----END PRIVATE KEY-----`;

const useFastSpringGateway = () => {
  /**
   * Adds the FastSpring script to the page if it doesn't already exist
   * @function addSBL
   */

  const handleWebhookData = useCallback((data) => {
    console.log("FastSpring webhook callback invoked");
    console.log("Received data: ", data);
    // Add your logic to handle the webhook data here
    try {
      const response = axios.post(
        `${BASE_URL}/api/payment/webhook/fastspring`,
        data,
        {
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${Cookies.get("accessToken")}`,
          },
        },
      );
      if (response.status === 200) {
        console.log("Webhook data processed successfully");
      }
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
        // window.location.replace(
        //   "purchase_success?orderId=" + orderReference.id
        // );
        window.location.replace("dashboard");
      }
    };

    // Set up the webhook callback
    window.fastSpringWebhookCallback = handleWebhookData;

    // Add SBL script programmatically
    const addSBL = () => {
      const scriptId = "fsc-api";
      const existingScript = document.getElementById(scriptId);
      if (!existingScript) {
        const script = document.createElement("script");

        script.type = "text/javascript";
        script.id = scriptId;
        script.src =
          "https://sbl.onfastspring.com/sbl/1.0.1/fastspring-builder.min.js";
        script.dataset.storefront = "hostnate.onfastspring.com/popup-prospct";

        // script.setAttribute("data-continuous", "true");
        script.setAttribute("data-popup-closed", "onFSPopupClosed");
        script.setAttribute("data-access-key", "0I-FQY3JR3-JA8ABFHED8A");
        script.setAttribute(
          "data-popup-webhook-received",
          "fastSpringWebhookCallback",
        );

        script.onload = () => {
          console.log("FastSpring script loaded.");
        };

        script.onerror = () => {
          console.log("Error loading FastSpring script.");
        };

        document.body.appendChild(script);
      } else {
        console.log("Script already exists, not adding again.");
      }
    };

    addSBL();
  }, [handleWebhookData]);

  // Function to encrypt the payload
  const encryptPayload = (payload) => {
    // Generate a random 16-byte AES key
    const aesKey = CryptoJS.lib.WordArray.random(16);

    // Encrypt the payload with the AES key
    const encryptedPayload = CryptoJS.AES.encrypt(
      JSON.stringify(payload),
      aesKey,
      {
        mode: CryptoJS.mode.ECB,
        padding: CryptoJS.pad.Pkcs7,
      },
    );

    // Encrypt the AES key with the RSA private key
    const rsaEncrypt = new JSEncrypt();
    rsaEncrypt.setPrivateKey(FASTSPRING_PRIVATE_KEY);
    const encryptedAesKey = rsaEncrypt.encrypt(aesKey.toString());

    return {
      securePayload: encryptedPayload.toString(),
      secureKey: encryptedAesKey,
    };
  };

  // Function to trigger the checkout process
  const pushToFastSpring = (email, firstName, lastName, items) => {
    // Format the items array into FastSpring's expected structure
    const formattedItems = items.map((item) => ({
      product: item.product,
      quantity: item.quantity,
      pricing: {
        price: {
          USD: item.price,
        },
      },
    }));

    const payload = {
      contact: {
        email: email,
        firstName: firstName,
        lastName: lastName,
      },
      items: formattedItems,
      paymentMethod: "paypal",
      hideOtherPaymentMethods: false,
    };

    // Encrypt the payload
    const { securePayload, secureKey } = encryptPayload(payload);

    //   try {
    //     // Encrypt the payload
    //     const { securePayload, secureKey } = encryptPayload(payload);

    //     // Pass the encrypted payload to FastSpring
    //     window.fastspring.builder.secure(securePayload, secureKey);
    //     window.fastspring.builder.checkout();
    //   } catch (error) {
    //     console.error("Error in pushToFastSpring:", error);
    //   }
    // };

    console.log("Payload before encryption:", payload);
    console.log("Encrypted payload:", securePayload);
    console.log("Encrypted key:", secureKey);

    window.fastspring.builder.secure({ securePayload, secureKey });
    window.fastspring.builder.checkout();
  };

  return { pushToFastSpring };
};

export default useFastSpringGateway;
