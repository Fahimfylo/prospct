import { useEffect, useState, useRef } from "react";
import axios from "axios";
import Cookies from "js-cookie";
import AdminComponent from "../AdminComponent";
import { toast } from "react-toastify";
import { FiEdit2 } from "react-icons/fi";
import { FaGoogle, FaLinkedin } from "react-icons/fa";
import { MdOutlinePayment } from "react-icons/md";
import { RiCoinsLine } from "react-icons/ri";
import { GrStripe } from "react-icons/gr";
import { TbApi } from "react-icons/tb";
import API_CONFIG from "../../../utils/apiConstant";

const BASE_URL = API_CONFIG.API_ENDPOINT;

export default function AdminSettings() {
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState({});
  const [editableField, setEditableField] = useState("");
  const [tempValue, setTempValue] = useState("");

  const fetchSettings = async () => {
    setLoading(true);
    const token = Cookies.get("adminAccessToken");
    if (!token) return;

    try {
      const res = await axios.get(`${BASE_URL}/api/admin/settings`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.data) setSettings(res.data);
      await checkApis();
    } catch (err) {
      console.error("Error fetching settings:", err);
      toast.error("Failed to load settings");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const checkApis = async () => {
    try {
      const res = await axios.get(`${BASE_URL}/api/admin/api-health`);
      const failingApis = res.data.failingApis || [];

      if (failingApis.length) {
        toast.warn(`Following APIs are not working: ${failingApis.join(", ")}`);
      }
    } catch (err) {
      console.error("API health check error:", err);
      toast.error("Failed to check API status");
    }
  };

  const handleChange = (e) => setTempValue(e.target.value);

  const handleSave = async (field) => {
    const token = Cookies.get("adminAccessToken");
    if (!token) return;

    try {
      const payload = { [field]: tempValue };
      await axios.put(`${BASE_URL}/api/admin/settings`, payload, {
        headers: { Authorization: `Bearer ${token}` },
      });

      setSettings((prev) => ({ ...prev, [field]: tempValue }));
      toast.success(`${field} updated successfully`);
      setEditableField("");
      setTempValue("");
    } catch (err) {
      console.error("Error saving settings:", err);
      toast.error(`Failed to update ${field}`);
    }
  };

  const handleCancel = () => {
    setEditableField("");
    setTempValue("");
  };

  if (loading)
    return (
      <AdminComponent>
        <p className="p-6 text-gray-500">Loading settings...</p>
      </AdminComponent>
    );

  const SettingInput = ({ name, label, type = "text" }) => {
    const inputRef = useRef(null);

    useEffect(() => {
      if (editableField === name && inputRef.current) {
        inputRef.current.focus();
      }
    }, [editableField]);

    return (
      <div className="flex items-center justify-between border p-4 rounded-md bg-gray-50 dark:bg-gray-900">
        <div className="flex-1">
          <label className="block text-gray-700 dark:text-gray-300 text-sm mb-1 font-semibold">
            {label}
          </label>

          {editableField === name ? (
            <input
              ref={inputRef}
              type={type}
              value={tempValue}
              onChange={handleChange}
              className="border px-3 py-2 w-full text-sm rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500 dark:bg-gray-800 dark:text-gray-100"
            />
          ) : (
            <p className="text-gray-600 dark:text-gray-400 text-sm">
              {settings[name] || "-"}
            </p>
          )}
        </div>

        <div className="ml-4 flex items-center space-x-2">
          {editableField === name ? (
            <>
              <button
                onClick={() => handleSave(name)}
                className="bg-green-500 hover:bg-green-600 text-white px-4 py-1.5 text-sm rounded-md shadow-sm"
              >
                Save
              </button>
              <button
                onClick={handleCancel}
                className="bg-gray-300 hover:bg-gray-400 text-gray-800 px-4 py-1.5 text-sm rounded-md shadow-sm"
              >
                Cancel
              </button>
            </>
          ) : (
            <FiEdit2
              className="text-sky-500 cursor-pointer text-lg hover:text-sky-700"
              onClick={() => {
                setEditableField(name);
                setTempValue(settings[name] || "");
              }}
            />
          )}
        </div>
      </div>
    );
  };

  return (
    <AdminComponent>
      <div className="p-6">
        <h1 className="text-2xl font-semibold mb-6">Admin Settings</h1>

        <div className="bg-white dark:bg-gray-800 border rounded-md p-6 space-y-6">
          {/* Maintenance Mode */}
          <div className="border p-4 rounded-md">
            <label className="flex items-center space-x-2 font-semibold">
              <input
                type="checkbox"
                name="maintenanceMode"
                checked={settings.maintenanceMode || false}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    maintenanceMode: e.target.checked,
                  }))
                }
                className="h-5 w-5"
              />
              <span className="text-gray-700 dark:text-gray-300">
                Enable Maintenance Mode
              </span>
            </label>
          </div>

          {/* Sections */}
          <h2 className="font-semibold text-lg flex items-center mt-4">
            <GrStripe className="mr-2" /> Stripe
          </h2>
          <SettingInput name="stripeSecretKey" label="Stripe Secret Key :" />
          <SettingInput
            name="stripePublishableKey"
            label="Stripe Publishable Key :"
          />

          <h2 className="font-semibold text-lg mt-4 flex items-center">
            <RiCoinsLine className="mr-2" /> CoinPayments
          </h2>
          <SettingInput
            name="coinPaymentsPublicKey"
            label="CoinPayments Public Key :"
          />
          <SettingInput
            name="coinPaymentsPrivateKey"
            label="CoinPayments Private Key :"
          />

          <h2 className="font-semibold text-lg mt-4 flex items-center">
            <FaGoogle className="mr-2" /> Google OAuth
          </h2>
          <SettingInput name="googleClientId" label="Google Client ID :" />
          <SettingInput
            name="googleClientSecret"
            label="Google Client Secret :"
          />

          <h2 className="font-semibold text-lg mt-4 flex items-center">
            <FaLinkedin className="mr-2" /> LinkedIn OAuth
          </h2>
          <SettingInput name="linkedinClientId" label="LinkedIn Client ID :" />
          <SettingInput
            name="linkedinClientSecret"
            label="LinkedIn Client Secret :"
          />

          <h2 className="font-semibold text-lg mt-4 flex items-center">
            <TbApi className="mr-2" /> Other APIs
          </h2>
          <SettingInput name="debounceApi" label="Debounce API Key :" />
          <SettingInput
            name="telegramBotUsername"
            label="Telegram Bot Username :"
          />
          <SettingInput name="telegramBotToken" label="Telegram Bot Token :" />

          <h2 className="font-semibold text-lg mt-4 flex items-center">
            <MdOutlinePayment className="mr-2" /> PayProGlobal
          </h2>
          <SettingInput
            name="payProGlobalEncryptionKey"
            label="PayProGlobal Encryption Key :"
          />
          <SettingInput name="payProGlobalIV" label="PayProGlobal IV :" />
          <h2 className="font-semibold text-lg mt-4 flex items-center">
            <MdOutlinePayment className="mr-2" /> Heleket
          </h2>

          <SettingInput
            name="heleketMerchantId"
            label="Heleket Merchant ID :"
          />

          <SettingInput
            name="heleketPaymentApiUrl"
            label="Heleket Payment API URL :"
          />
        </div>
      </div>
    </AdminComponent>
  );
}
