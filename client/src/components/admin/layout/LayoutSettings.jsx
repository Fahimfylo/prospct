import { useEffect, useState } from "react";
import axios from "axios";
import Cookies from "js-cookie";
import AdminComponent from "../AdminComponent";
import { toast } from "react-toastify";
import API_CONFIG from "../../../utils/apiConstant";

const BASE_URL = API_CONFIG.API_ENDPOINT;

// default methods defined in the checkout modal; keeping in sync with CheckoutModal
const DEFAULT_METHODS = [
  {
    title: "Credit/Debit Card (alternative)",
    src: "/images/payment-method/Visa-Mastercard.webp",
  },
  { title: "Perfect Money", src: "/images/payment-method/perfect-money.png" },
  {
    title: "Pay Pro Global",
    src: "/images/payment-method/payproglobal.jfif",
  },
  { title: "Heleket", src: "/images/payment-method/heleket.png" },
];

export default function LayoutSettings() {
  const [loading, setLoading] = useState(true);
  const [order, setOrder] = useState([]);

  const fetchCurrentOrder = async () => {
    setLoading(true);
    const token = Cookies.get("adminAccessToken");
    if (!token) {
      console.warn("No admin token found");
      return;
    }
    try {
      console.log(
        "Fetching layout order from:",
        `${BASE_URL}/api/admin/settings`,
      );
      const res = await axios.get(`${BASE_URL}/api/admin/settings`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      console.log("Server returned settings:", res.data);
      const settingOrder = res.data.paymentCardOrder || [];
      console.log("Current payment card order from DB:", settingOrder);
      // build full item list preserving order
      const ordered = settingOrder
        .map((title) => {
          const found = DEFAULT_METHODS.find((m) => m.title === title);
          console.log(`Mapping saved order "${title}" ->`, found);
          return found;
        })
        .filter(Boolean);
      // append any new items that weren't yet in the saved order
      const rest = DEFAULT_METHODS.filter(
        (m) => !settingOrder.includes(m.title),
      );
      console.log("Final layout order state:", [...ordered, ...rest]);
      setOrder([...ordered, ...rest]);
    } catch (err) {
      console.error(
        "Failed to load layout order:",
        err.message,
        err.response?.data,
      );
      toast.error("Could not load payment layout");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCurrentOrder();
  }, []);

  // drag and drop handlers
  const [draggedIdx, setDraggedIdx] = useState(null);

  const onDragStart = (e, index) => {
    setDraggedIdx(index);
    e.dataTransfer.effectAllowed = "move";
  };
  const onDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };
  const onDrop = (e, index) => {
    e.preventDefault();
    if (draggedIdx === null || draggedIdx === index) return;
    const updated = [...order];
    const [moved] = updated.splice(draggedIdx, 1);
    updated.splice(index, 0, moved);
    setOrder(updated);
    setDraggedIdx(null);
  };

  const handleSave = async () => {
    const token = Cookies.get("adminAccessToken");
    if (!token) {
      toast.error("No admin session found");
      return;
    }
    try {
      const payload = { paymentCardOrder: order.map((m) => m.title) };
      console.log("Saving layout order:", payload);
      const response = await axios.put(
        `${BASE_URL}/api/admin/settings`,
        payload,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      console.log("Server response after save:", response.data);
      console.log(
        "Saved settings paymentCardOrder:",
        response.data.settings?.paymentCardOrder,
      );
      toast.success("Checkout layout saved successfully");
    } catch (err) {
      console.error("Failed to save layout:", err.message, err.response?.data);
      toast.error("Could not save layout order");
    }
  };

  if (loading)
    return (
      <AdminComponent>
        <p className="p-6 text-gray-500">Loading layout...</p>
      </AdminComponent>
    );

  return (
    <AdminComponent>
      <div className="p-6 max-w-4xl mx-auto">
        <h1 className="text-2xl font-semibold mb-2 text-gray-800">
          Checkout Layout
        </h1>

        <p className="mb-6 text-md text-gray-500">
          Drag and drop the payment methods to define the order users will see
          during checkout.
        </p>

        {/* CARD GRID — like checkout modal */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {order.map((method, idx) => (
            <div
              key={method.title}
              draggable
              onDragStart={(e) => onDragStart(e, idx)}
              onDragOver={onDragOver}
              onDrop={(e) => onDrop(e, idx)}
              className={`
              group flex items-center gap-4
              p-5 rounded-xl border
              bg-white
              cursor-grab active:cursor-grabbing
              transition-all duration-200
              hover:shadow-md hover:border-blue-400
            `}
            >
              {/* Logo */}
              <div className="flex items-center justify-center w-14 h-14 bg-gray-50 rounded-lg border">
                <img
                  src={method.src}
                  alt={method.title}
                  className="max-h-8 object-contain"
                />
              </div>

              {/* Title */}
              <p className="font-medium text-gray-700 leading-snug">
                {method.title}
              </p>

              {/* drag hint */}
              <div className="ml-auto opacity-0 group-hover:opacity-60 transition">
                <span className="text-gray-400 text-lg">⋮⋮</span>
              </div>
            </div>
          ))}
        </div>

        {/* ACTION BUTTONS */}
        <div className="flex items-center gap-4 mt-8">
          <button
            className="px-5 py-2.5 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition"
            onClick={handleSave}
          >
            Save order
          </button>

          <button
            className="px-5 py-2.5 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition"
            onClick={() => setOrder(DEFAULT_METHODS)}
          >
            Reset default
          </button>
        </div>
      </div>
    </AdminComponent>
  );
}
