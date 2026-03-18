/* eslint-disable no-unused-vars */
import { useEffect, useState, useRef } from "react";
import axios from "axios";
import Cookies from "js-cookie";
import AdminComponent from "../AdminComponent";
import { toast } from "react-toastify";
import Swal from "sweetalert2"; // Import SweetAlert2
import {
  FiEdit2,
  FiSave,
  FiX,
  FiTrash2,
  FiPlus,
  FiSettings,
  FiCheckCircle,
} from "react-icons/fi";
import { TbCloudDataConnection } from "react-icons/tb";
import { FaGoogle, FaLinkedin } from "react-icons/fa";
import { MdOutlinePayment, MdOutlineSecurity } from "react-icons/md";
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

  const [slides, setSlides] = useState([]);
  const [editingIndex, setEditingIndex] = useState(null);
  const [newSlide, setNewSlide] = useState({
    quote: "",
    name: "",
    title: "",
    image: "",
  });
  const [uploadingImage, setUploadingImage] = useState(false);

  const fetchSettings = async () => {
    setLoading(true);
    const token = Cookies.get("adminAccessToken");
    if (!token) return;

    try {
      const res = await axios.get(`${BASE_URL}/api/admin/settings`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.data) {
        setSettings(res.data);
        setSlides(res.data.loginSwiperSlides || []);
      }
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
        toast.warn(`API Alerts: ${failingApis.join(", ")}`);
      }
    } catch (err) {
      console.error("API health check error:", err);
    }
  };

  const handleChange = (e) => {
    const value = e.target.type === "checkbox" ? e.target.checked : e.target.value;
    setTempValue(value);
  };
  const handleSave = async (field) => {
    const token = Cookies.get("adminAccessToken");
    if (!token) return;
    try {
      const payload = { [field]: tempValue };
      await axios.put(`${BASE_URL}/api/admin/settings`, payload, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setSettings((prev) => ({ ...prev, [field]: tempValue }));
      toast.success(`${field} updated`);
      setEditableField("");
      setTempValue("");
    } catch (err) {
      toast.error(`Failed to update ${field}`);
    }
  };

  const saveSlides = async (updatedSlides) => {
    const token = Cookies.get("adminAccessToken");
    if (!token) return;
    try {
      await axios.put(
        `${BASE_URL}/api/admin/settings`,
        { loginSwiperSlides: updatedSlides },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      setSlides(updatedSlides);
      setSettings((prev) => ({ ...prev, loginSwiperSlides: updatedSlides }));
      toast.success("Slider updated");
    } catch (err) {
      toast.error("Update failed");
    }
  };

  const handleUploadImage = async (file) => {
    const token = Cookies.get("adminAccessToken");
    const formData = new FormData();
    formData.append("image", file);
    setUploadingImage(true);
    try {
      const res = await axios.post(
        `${BASE_URL}/api/admin/settings/upload-slide-image`,
        formData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "multipart/form-data",
          },
        },
      );
      setNewSlide((prev) => ({ ...prev, image: res.data.url }));
      toast.success("Image uploaded");
    } catch (err) {
      toast.error("Upload failed");
    } finally {
      setUploadingImage(false);
    }
  };

  const handleAddSlide = async () => {
    if (!newSlide.quote.trim()) return toast.error("Quote required");
    const updated =
      editingIndex !== null
        ? slides.map((s, i) => (i === editingIndex ? newSlide : s))
        : [...slides, newSlide];

    await saveSlides(updated);
    setEditingIndex(null);
    setNewSlide({ quote: "", name: "", title: "", image: "" });
  };

  // Replaced window.confirm with SweetAlert2
  const handleRemoveSlide = async (index) => {
    const result = await Swal.fire({
      title: "Are you sure?",
      text: "You won't be able to revert this!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#8b5cf6", // purple-500
      cancelButtonColor: "#64748b",
      confirmButtonText: "Yes, delete it!",
      background: document.documentElement.classList.contains("dark")
        ? "#111827"
        : "#fff",
      color: document.documentElement.classList.contains("dark")
        ? "#fff"
        : "#000",
    });

    if (result.isConfirmed) {
      const updated = slides.filter((_, idx) => idx !== index);
      await saveSlides(updated);
    }
  };

  const SectionHeader = ({ icon: Icon, title }) => (
    <div className="flex items-center space-x-2 pb-2 border-b border-purple-100 dark:border-purple-900/30 mb-4 mt-8">
      <Icon className="text-purple-500 text-xl" />
      <h2 className="text-lg font-bold text-gray-800 dark:text-gray-100 uppercase tracking-wider text-sm">
        {title}
      </h2>
    </div>
  );

  const SettingInput = ({ name, label, type = "text" }) => {
    const inputRef = useRef(null);
    useEffect(() => {
      if (editableField === name && inputRef.current) inputRef.current.focus();
    }, [editableField]);

    const valueToDisplay = settings[name];
    const displayText =
      typeof valueToDisplay === "boolean"
        ? valueToDisplay
          ? "Enabled"
          : "Disabled"
        : valueToDisplay || "";

    return (
      <div className="group flex items-center justify-between p-4 rounded-xl transition-all duration-200 hover:bg-blue-50/50 dark:hover:bg-purple-900/10 border border-transparent hover:border-blue-100 dark:hover:border-purple-800/30">
        <div className="flex-1">
          <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase mb-1">
            {label}
          </label>
          {editableField === name ? (
            type === "checkbox" ? (
              <label className="inline-flex items-center gap-2">
                <input
                  ref={inputRef}
                  type="checkbox"
                  checked={!!tempValue}
                  onChange={handleChange}
                  className="form-checkbox h-5 w-5 text-purple-600"
                />
                <span className="text-sm text-gray-700 dark:text-gray-200">
                  {tempValue ? "Enabled" : "Disabled"}
                </span>
              </label>
            ) : (
              <input
                ref={inputRef}
                type={type}
                value={tempValue}
                onChange={handleChange}
                className="w-full bg-white dark:bg-gray-950 border border-purple-400 rounded-lg px-3 py-2 text-sm outline-none shadow-sm shadow-purple-100 dark:shadow-none transition-all"
              />
            )
          ) : (
            <p className="text-gray-800 dark:text-gray-200 text-sm font-medium truncate max-w-md">
              {displayText || (
                <span className="text-gray-400 italic font-normal text-xs">
                  Not configured
                </span>
              )}
            </p>
          )}
        </div>

        <div className="ml-4 flex items-center gap-2">
          {editableField === name ? (
            <>
              <button
                onClick={() => handleSave(name)}
                className="p-2 bg-gradient-to-r from-blue-500 to-purple-500 text-white rounded-lg hover:opacity-90 shadow-sm"
              >
                <FiCheckCircle />
              </button>
              <button
                onClick={() => setEditableField("")}
                className="p-2 bg-gray-200 text-gray-600 rounded-lg hover:bg-gray-300"
              >
                <FiX />
              </button>
            </>
          ) : (
            <button
              onClick={() => {
                setEditableField(name);
                setTempValue(settings[name] ?? (type === "checkbox" ? false : ""));
              }}
              className="p-2 text-gray-400 hover:text-purple-500 hover:bg-purple-50 dark:hover:bg-purple-900/30 rounded-lg transition-colors"
            >
              <FiEdit2 size={18} />
            </button>
          )}
        </div>
      </div>
    );
  };

  if (loading)
    return (
      <AdminComponent>
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-500"></div>
        </div>
      </AdminComponent>
    );

  return (
    <AdminComponent>
      <div className="max-w-7xl mx-auto px-8">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-500 via-purple-400 to-skyblue-400 bg-clip-text text-transparent tracking-tight">
              System Settings
            </h1>
            <p className="text-gray-500 dark:text-gray-400 mt-1">
              Manage global configurations and external API integrations.
            </p>
          </div>
          <div
            className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-widest flex items-center gap-2 ${settings.maintenanceMode ? "bg-amber-100 text-amber-700" : "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300"}`}
          >
            <span
              className={`h-2 w-2 rounded-full ${settings.maintenanceMode ? "bg-amber-400 animate-pulse" : "bg-purple-400"}`}
            ></span>
            {settings.maintenanceMode
              ? "Maintenance Mode Active"
              : "System Live"}
          </div>
        </div>

        <div className="bg-white dark:bg-gray-900 shadow-xl shadow-blue-100/50 dark:shadow-none border border-blue-50 dark:border-gray-800 rounded-2xl overflow-hidden">
          <div className="p-6 border-b border-gray-100 dark:border-gray-800 bg-gradient-to-r from-blue-50/50 to-purple-50/50 dark:from-gray-800/50 dark:to-purple-900/20">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-white dark:bg-gray-800 text-purple-600 rounded-lg shadow-sm">
                  <MdOutlineSecurity size={24} />
                </div>
                <div>
                  <h3 className="font-bold text-gray-800 dark:text-gray-100">
                    Maintenance Guard
                  </h3>
                  <p className="text-xs text-gray-500">
                    Enable this to prevent user access during updates.
                  </p>
                </div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  className="sr-only peer"
                  checked={settings.maintenanceMode || false}
                  onChange={(e) =>
                    setSettings((p) => ({
                      ...p,
                      maintenanceMode: e.target.checked,
                    }))
                  }
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-purple-600"></div>
              </label>
            </div>
          </div>

          <div className="px-8">
            <SectionHeader icon={GrStripe} title="Stripe Payments" />
            <div className="grid md:grid-cols-2">
              <SettingInput name="stripeSecretKey" label="Secret Key" />
              <SettingInput
                name="stripePublishableKey"
                label="Publishable Key"
              />
            </div>

            <SectionHeader icon={RiCoinsLine} title="CoinPayments" />
            <div className="grid md:grid-cols-2 gap-4">
              <SettingInput name="coinPaymentsPublicKey" label="Public Key" />
              <SettingInput name="coinPaymentsPrivateKey" label="Private Key" />
            </div>

            <SectionHeader icon={FaGoogle} title="Social Auth: Google" />
            <div className="grid md:grid-cols-2 gap-4">
              <SettingInput name="googleClientId" label="Client ID" />
              <SettingInput name="googleClientSecret" label="Client Secret" />
            </div>

            <SectionHeader icon={FaLinkedin} title="Social Auth: LinkedIn" />
            <div className="grid md:grid-cols-2 gap-4">
              <SettingInput name="linkedinClientId" label="Client ID" />
              <SettingInput name="linkedinClientSecret" label="Client Secret" />
            </div>

            <SectionHeader icon={TbApi} title="Service APIs" />
            <SettingInput name="debounceApi" label="Debounce API Key" />
            <div className="grid md:grid-cols-2 gap-4">
              <SettingInput name="telegramBotUsername" label="Bot Username" />
              <SettingInput name="telegramBotToken" label="Bot Token" />
            </div>

            <SectionHeader
              icon={MdOutlinePayment}
              title="Alternative Payment Gateways"
            />
            <div className="grid md:grid-cols-2 gap-4">
              <SettingInput
                name="payProGlobalEncryptionKey"
                label="PayPro Encryption Key"
              />
              <SettingInput name="payProGlobalIV" label="PayPro IV" />
              <SettingInput
                name="heleketMerchantId"
                label="Heleket Merchant ID"
              />
              <SettingInput
                name="heleketPaymentApiUrl"
                label="Heleket API URL"
              />
            </div>

            {/* SMTP settings stored in database (editable from admin panel) */}
            <SectionHeader icon={TbCloudDataConnection} title="SMTP" />
            <div className="grid md:grid-cols-2 gap-4">
              <SettingInput name="smtpHost" label="SMTP Host" />
              <SettingInput name="smtpPort" label="SMTP Port" type="number" />
              <SettingInput name="smtpUser" label="SMTP Username" />
              <SettingInput name="smtpPass" label="SMTP Password" type="password" />
              <SettingInput name="smtpFrom" label="SMTP sender email" />
              <SettingInput
                name="smtpSecure"
                label="Use SSL / Secure"
                type="checkbox"
              />
            </div>

            <SectionHeader icon={FiSettings} title="UI Content" />
            <SettingInput
              name="loginHeroStat"
              label="Login Hero Statistics Text"
            />

            {/* SLIDER SECTION */}
            <div className="mt-6 p-6 bg-blue-50/30 dark:bg-purple-900/10 rounded-2xl border border-blue-100 dark:border-purple-900/30">
              <div className="flex justify-between items-end mb-6">
                <div>
                  <h3 className="text-xl font-bold text-gray-800 dark:text-gray-100">
                    Login Carousel
                  </h3>
                  <p className="text-sm text-gray-500">
                    Manage customer testimonials or features shown on login.
                  </p>
                </div>
              </div>

              <div className="bg-white dark:bg-gray-900 p-6 rounded-xl border border-gray-200 dark:border-gray-700 mb-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-gray-400 uppercase mb-2">
                        Quote Content
                      </label>
                      <textarea
                        value={newSlide.quote}
                        onChange={(e) =>
                          setNewSlide((p) => ({ ...p, quote: e.target.value }))
                        }
                        rows={4}
                        className="w-full bg-gray-50 dark:bg-gray-800 border-none rounded-xl p-4 text-sm focus:ring-2 focus:ring-purple-500 outline-none"
                        placeholder="Enter the slide message..."
                      />
                    </div>
                  </div>
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-gray-400 uppercase mb-2">
                          Name
                        </label>
                        <input
                          value={newSlide.name}
                          onChange={(e) =>
                            setNewSlide((p) => ({ ...p, name: e.target.value }))
                          }
                          className="w-full bg-gray-50 dark:bg-gray-800 border-none rounded-lg p-2 text-sm focus:ring-2 focus:ring-purple-500 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-400 uppercase mb-2">
                          Title
                        </label>
                        <input
                          value={newSlide.title}
                          onChange={(e) =>
                            setNewSlide((p) => ({
                              ...p,
                              title: e.target.value,
                            }))
                          }
                          className="w-full bg-gray-50 dark:bg-gray-800 border-none rounded-lg p-2 text-sm focus:ring-2 focus:ring-purple-500 outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-gray-400 uppercase mb-2">
                        Image Upload
                      </label>
                      <div className="flex items-center gap-4">
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleUploadImage(e.target.files[0])}
                          className="text-xs file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-purple-50 file:text-purple-700 hover:file:bg-purple-100 cursor-pointer"
                        />
                        {newSlide.image && (
                          <img
                            src={newSlide.image}
                            className="h-10 w-10 rounded-full border-2 border-purple-200 shadow-sm object-cover"
                            alt="Preview"
                          />
                        )}
                      </div>
                    </div>
                  </div>
                </div>
                <div className="mt-6 flex gap-2">
                  <button
                    onClick={handleAddSlide}
                    className="flex items-center gap-2 bg-gradient-to-r from-blue-500 to-purple-600 text-white px-6 py-2 rounded-lg font-bold text-sm hover:opacity-90 transition-all shadow-lg shadow-purple-200 dark:shadow-none"
                  >
                    {editingIndex !== null ? (
                      <>
                        <FiSave /> Update Slide
                      </>
                    ) : (
                      <>
                        <FiPlus /> Add New Slide
                      </>
                    )}
                  </button>
                  {editingIndex !== null && (
                    <button
                      onClick={() => {
                        setEditingIndex(null);
                        setNewSlide({
                          quote: "",
                          name: "",
                          title: "",
                          image: "",
                        });
                      }}
                      className="bg-gray-200 text-gray-600 px-6 py-2 rounded-lg font-bold text-sm hover:bg-gray-300"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>

              <div className="text-xs font-bold text-purple-600 py-1 uppercase tracking-tighter">
                <p className="flex justify-end">{slides.length} Slides Total</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-2">
                {slides.map((slide, idx) => (
                  <div
                    key={idx}
                    className="group relative bg-white dark:bg-gray-950 border border-gray-200 dark:border-gray-800 p-5 rounded-xl transition-all hover:shadow-md hover:border-purple-200 dark:hover:border-purple-900/50"
                  >
                    <div className="flex justify-between mb-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={slide.image || "https://via.placeholder.com/40"}
                          className="h-10 w-10 rounded-full object-cover bg-gray-100 border border-purple-100"
                          alt="Slide avatar"
                        />
                        <div>
                          <h4 className="font-bold text-sm text-gray-800 dark:text-gray-100">
                            {slide.name}
                          </h4>
                          <p className="text-xs text-gray-400">{slide.title}</p>
                        </div>
                      </div>
                      <div className="flex gap-1">
                        <button
                          onClick={() => {
                            setEditingIndex(idx);
                            setNewSlide(slide);
                          }}
                          className="p-2 text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg"
                        >
                          <FiEdit2 size={14} />
                        </button>
                        <button
                          onClick={() => handleRemoveSlide(idx)}
                          className="p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-lg"
                        >
                          <FiTrash2 size={14} />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-gray-600 dark:text-gray-400 italic line-clamp-2">
                      "{slide.quote}"
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </AdminComponent>
  );
}
