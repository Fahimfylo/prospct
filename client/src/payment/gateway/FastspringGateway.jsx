import { useEffect, useState } from "react";

const FastspringGateway = ({ selectedPlan, isAnnually, additionalCredits }) => {
  const [products, setProducts] = useState([]);
  const [data, setData] = useState({});

  useEffect(() => {
    const fastSpringCallBack = (data) => {
      console.log("FastSpring callback invoked"); // Check if callback is called
      console.log("Received data: ", data); // Check what data you received
      setData(data);

      if (data && data.groups) {
        const newProducts = data.groups
          .filter((group) => group.items && Array.isArray(group.items))
          .flatMap((group) => group.items);
        console.log("Filtered Products: ", newProducts);
        setProducts(newProducts);
      } else {
        console.log("No valid groups data found.");
      }
    };

    window.dataCallback = function(data) {
      try {
        console.log("FastSpring event triggered:", data);
      } catch (error) {
        console.error("Callback error:", error);
      }
    };


    // Redirects upon closing the popup
    window.onFSPopupClosed = function (orderReference) {
      if (window.fastspring && window.fastspring.builder) {
        window.fastspring.builder.reset();
      }
      if (orderReference && orderReference.id) {
        window.location.replace(
          "purchase_success?orderId=" + orderReference.id
        );
      }
    };

    // Add SBL script programatically
    const addSBL = () => {
      const scriptId = "fsc-api";
      const existingScript = document.getElementById(scriptId);
      if (!existingScript) {
        const script = document.createElement("script");

        script.type = "text/javascript";
        script.id = scriptId;
        script.setAttribute("data-continuous", "true");
        script.src =
          "https://sbl.onfastspring.com/sbl/1.0.6/fastspring-builder.min.js";
        script.dataset.storefront =
          "prospct.onfastspring.com/popup-prospct";

        if (typeof window !== "undefined") {
          window.fastSpringCallBack = fastSpringCallBack;
        }
        script.setAttribute("data-data-callback", "dataCallback");
        script.setAttribute("data-error-callback", "dataCallback");
        script.setAttribute("data-popup-webhook-received", "onFSPopupClosed");
        script.setAttribute("data-access-key", "U46CRMFZROOYBDPE-XUBUW");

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
  }, []);

  function pushToFastSpring() {
    if (window.fastspring && window.fastspring.builder) {
      window.fastspring.builder.push({
        contact: {
          email: "myName@email.com",
          firstName: "John",
          lastName: "Doe",
        },
        items: [
          {
            product: "demo-343",
            quantity: 12,
            pricing: {
              price: {
                USD: 29.0,
              },
            },
          },
        ],
      });
      window.fastspring.builder.checkout();
    } else {
      console.error("FastSpring SBL is not loaded.");
    }
  }

  return (
    <button
      className="px-4 py-2 text-white bg-blue-500 rounded hover:bg-blue-700"
      onClick={pushToFastSpring}
    >
      Checkout
    </button>
  );
};

export default FastspringGateway;
