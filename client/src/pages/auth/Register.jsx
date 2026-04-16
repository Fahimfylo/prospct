/* eslint-disable no-unused-vars */
import { useState, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { Link, useNavigate, useLocation } from "react-router-dom";
import LoginSwiperSlider from "../../components/authComponents/LoginSwiperSlider";
import { FaUser } from "react-icons/fa";
import { registerUser } from "../../api/mutation";
import { toast } from "react-toastify";
import BeatLoader from "react-spinners/BeatLoader";
import axios from "axios";

import API_CONFIG from "../../utils/apiConstant";
import { GoogleLogin } from "@react-oauth/google";
import useStore from "../../store/store";
import CountrySelector, {
  countries,
} from "../../components/common/header/CountrySelector";

const BASE_URL = API_CONFIG.API_ENDPOINT;

export default function Register() {
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from;

  const { setIsLoggedIn, setUser } = useStore();

  const [step, setStep] = useState(1);

  const [formData, setFormData] = useState({
    email: "",
    company: "",
    firstName: "",
    lastName: "",
    phone: "",
    password: "",
    countryCode: "bd",
  });

  // ===============================
  // ✅ NEW INVITE SYSTEM (relationToken)
  // ===============================
  const searchParams = new URLSearchParams(location.search);
  const relationToken = searchParams.get("relationToken");
  const relationEmail = searchParams.get("relationEmail");

  const isInvited = Boolean(relationToken && relationEmail);

  const [inviteInfo, setInviteInfo] = useState(null);
  const [inviteLoading, setInviteLoading] = useState(isInvited);

  const [loading, setLoading] = useState(false);
  const [errMsg, setErrMsg] = useState("");

  const [customTexts, setCustomTexts] = useState({
    loginHeroStat: "200,00+",
    loginSwiperSlides: [],
  });

  // ===============================
  // REGISTER MUTATION
  // ===============================
  const registerMutation = useMutation({
    mutationFn: registerUser,
    onSuccess: (data) => {
      const result = data.data || data;

      if (result.needsVerification && result.tempToken) {
        toast.info("Please verify your email to continue.");
        navigate("/verify-email", {
          state: {
            tempToken: result.tempToken,
            user: result.user,
            isRegistration: true,
            from,
          },
        });
      } else if (result.isMember) {
        // Team member registration - log in directly
        localStorage.setItem("memberAccessToken", result.accessToken);
        toast.success(result.message || "Account created successfully");
        navigate(from || "/dashboard");
      } else {
        // Regular success — log in directly
        if (result.accessToken) {
          localStorage.setItem("userAccessToken", result.accessToken);
          if (result.user) setUser(result.user);
          setIsLoggedIn(true);
        }
        toast.success(result.message || "Account created successfully");
        navigate(from || "/dashboard");
      }
    },
    onError: (error) => {
      const msg = error.response?.data?.message || "Registration failed";
      toast.error(msg);
      setErrMsg(msg);
    },
  });

  const { isPending } = registerMutation;

  // ===============================
  // VALIDATIONS (UNCHANGED)
  // ===============================
  const isWorkEmail = (email) =>
    /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email);

  const isPasswordValid = (password) =>
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[a-zA-Z\d]{8,}$/.test(password);

  const isPhoneValid = (phone) => /^\d{7,15}$/.test(phone);

  // ===============================
  // STEP SYSTEM (YOUR ORIGINAL STYLE PRESERVED)
  // ===============================
  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({ ...prev, [name]: value }));

    if (name === "email" && isWorkEmail(value)) {
      setStep(isInvited ? 3 : 2);
    } else if (name === "company" && value.trim() !== "") {
      setStep(3);
    } else if (name === "firstName" && value.trim() !== "") {
      setStep(4);
    } else if (name === "lastName" && value.trim() !== "") {
      setStep(isInvited ? 6 : 5);
    } else if (name === "phone" && isPhoneValid(value)) {
      setStep(6);
    }
  };

  // ===============================
  // CUSTOM TEXTS (UNCHANGED FEATURE)
  // ===============================
  useEffect(() => {
    const fetchCustomTexts = async () => {
      try {
        const res = await axios.get(`${BASE_URL}/api/admin/settings/public`);
        setCustomTexts((prev) => ({ ...prev, ...res.data }));
      } catch (err) {
        console.error("Failed to fetch custom register texts", err);
      }
    };

    fetchCustomTexts();
  }, []);

  // ===============================
  // INVITE VERIFY (UPDATED ONLY)
  // ===============================
  useEffect(() => {
    if (!isInvited) return;

    const verifyInvite = async () => {
      try {
        const res = await axios.post(`${BASE_URL}/api/invite/verify`, {
          relationToken,
        });

        setInviteInfo(res.data);

        setFormData((prev) => ({
          ...prev,
          email: relationEmail,
          company: res.data.invitedBy?.company || "",
        }));

        setStep(3);
      } catch (err) {
        toast.error("Invalid or expired invite link");
        navigate("/register", { replace: true });
      } finally {
        setInviteLoading(false);
      }
    };

    verifyInvite();
  }, [isInvited, relationToken, relationEmail, navigate]);

  // ===============================
  // SUBMIT
  // ===============================
  const handleSignUp = (e) => {
    e.preventDefault();

    const selectedCountry = countries.find(
      (c) => c.code === formData.countryCode,
    );

    const dialCode = selectedCountry ? selectedCountry.dial : "+880";

    registerMutation.mutate({
      ...formData,
      countryCode: isInvited ? undefined : dialCode,
      relationToken: relationToken || undefined,
    });
  };

  // ===============================
  // VALIDATION GATE (UNCHANGED LOGIC)
  // ===============================
  const validateForm = () => {
    const basic =
      isWorkEmail(formData.email) &&
      formData.firstName &&
      formData.lastName &&
      isPasswordValid(formData.password);

    if (isInvited) return basic;

    return basic && formData.company && isPhoneValid(formData.phone);
  };

  // ===============================
  // GOOGLE LOGIN (UNCHANGED)
  // ===============================
  const handleGoogleSignIn = async (response) => {
    setLoading(true);
    setErrMsg("");

    try {
      const res = await axios.post(`${BASE_URL}/api/auth/google-auth`, {
        token: response.credential,
        isRegistration: true,
      });

      const { accessToken, user, needsVerification, tempToken } = res.data;

      if (needsVerification && tempToken) {
        toast.info("Please verify your email to complete registration.");
        navigate("/verify-email", { state: { tempToken, user } });
        return;
      }

      localStorage.setItem("userAccessToken", accessToken);
      setUser(user);
      setIsLoggedIn(true);

      toast.success("Welcome back");
      navigate("/dashboard");
    } catch (error) {
      setErrMsg(error.response?.data?.message || "Google sign-in failed");
      toast.error(error.response?.data?.message || "Google sign-in failed");
    } finally {
      setLoading(false);
    }
  };

  // ===============================
  // UI
  // ===============================
  return (
    <div className="lg:flex">
      <div className="bg-[#f8f8f8] pb-8 h-full lg:w-4/6">
        <div className="px-4 py-4 md:px-12">
          <a href="https://prospct.io">
            <img src="/logo/logo-3.png" width={130} alt="logo" />
          </a>
        </div>

        <div className="flex justify-center">
          <div className="w-full px-4 sm:w-auto sm:px-0">
            <h1 className="mt-8 text-4xl font-bold">Create a free account</h1>

            {/* Invite UI */}
            {inviteLoading && (
              <div className="p-4 mt-4 bg-blue-50 border rounded">
                <BeatLoader size={8} color="#3b82f6" />
                <span className="ml-2 text-sm">Verifying invite...</span>
              </div>
            )}

            {inviteInfo && !inviteLoading && (
              <div className="p-4 mt-4 bg-green-50 border rounded">
                Invited by <b>{inviteInfo.invitedBy.firstName}</b>
              </div>
            )}

            <form onSubmit={handleSignUp}>
              {/* EMAIL */}
              <input
                name="email"
                value={formData.email}
                onChange={handleChange}
                readOnly={isInvited}
                className="w-full p-2 border mt-4"
                placeholder="Email"
              />

              {/* COMPANY */}
              {!isInvited && step >= 2 && (
                <input
                  name="company"
                  value={formData.company}
                  onChange={handleChange}
                  className="w-full p-2 border mt-4"
                  placeholder="Company"
                />
              )}

              {/* NAME */}
              {step >= 3 && (
                <div className="flex gap-2 mt-4">
                  <input
                    name="firstName"
                    onChange={handleChange}
                    placeholder="First Name"
                    className="w-full border p-2"
                  />
                  <input
                    name="lastName"
                    onChange={handleChange}
                    placeholder="Last Name"
                    className="w-full border p-2"
                  />
                </div>
              )}

              {/* PHONE */}
              {!isInvited && step >= 5 && (
                <input
                  name="phone"
                  onChange={handleChange}
                  placeholder="Phone"
                  className="w-full border p-2 mt-4"
                />
              )}

              {/* PASSWORD */}
              {step >= 6 && (
                <input
                  type="password"
                  name="password"
                  onChange={handleChange}
                  placeholder="Password"
                  className="w-full border p-2 mt-4"
                />
              )}

              <button
                disabled={!validateForm() || isPending}
                className="w-full mt-4 p-2 bg-blue-500 text-white"
              >
                {isPending ? "Loading..." : "Sign up"}
              </button>
            </form>

            <GoogleLogin onSuccess={handleGoogleSignIn} />
          </div>
        </div>
      </div>

      {/* RIGHT PANEL (UNCHANGED FEATURE) */}
      <div className="lg:w-2/6 bg-blue-600 text-white p-10">
        <h2 className="text-3xl font-bold">
          Prospct is trusted by {customTexts.loginHeroStat}
        </h2>

        <LoginSwiperSlider slides={customTexts.loginSwiperSlides} />

        <div className="flex gap-2 mt-10">
          <FaUser />
          users
        </div>
      </div>
    </div>
  );
}
