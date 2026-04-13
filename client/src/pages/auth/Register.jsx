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
import Cookies from "js-cookie";

import API_CONFIG from "../../utils/apiConstant";
import { GoogleLogin } from "@react-oauth/google";
import useStore from "../../store/store";
import CountrySelector from "../../components/common/header/CountrySelector";
import { countries } from "../../components/common/header/CountrySelector";

const BASE_URL = API_CONFIG.API_ENDPOINT;

export default function Register() {
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from;
  const { setIsLoggedIn, setUser, setAdminIsLoggedIn, setAdmin } = useStore();
  const [step, setStep] = useState(1); // To manage the step-based field appearance
  const [formData, setFormData] = useState({
    email: "",
    company: "",
    firstName: "",
    lastName: "",
    phone: "",
    password: "",
    countryCode: "bd",
  });

  const [loading, setLoading] = useState(false);
  const [errMsg, setErrMsg] = useState("");

  const [customTexts, setCustomTexts] = useState({
    loginHeroStat: "200,00+",
    loginSwiperSlides: [],
  });

  const registerMutation = useMutation({
    mutationFn: registerUser,
    onSuccess: (data) => {
      // Because we use an API helper, the response might be nested or direct
      // Usually axios responses have `.data`
      const result = data.data || data;

      if (result.needsVerification && result.tempToken) {
        toast.info("Please verify your email to continue.");
        navigate("/verify-email", {
          state: {
            tempToken: result.tempToken,
            user: result.user,
            isRegistration: true, // Optional flag if the Verify page needs to know
            from,
          },
        });
      } else {
        toast.success("Account created successfully");
        navigate(from || "/dashboard");
      }
    },
    onError: (error) => {
      const msg = error.response?.data?.message || "Registration failed";
      toast.error(msg);
      setErrMsg(msg);
      console.log("Error", error);
    },
  });

  // Destructure isLoading from registerMutation
  const { isPending } = registerMutation;
  //console.log(isPending);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    // Step control logic
    if (name === "email" && isWorkEmail(value)) setStep(2);
    else if (name === "company" && value.trim() !== "") setStep(3);
    else if (name === "firstName" && value.trim() !== "") setStep(4);
    else if (name === "lastName" && value.trim() !== "") setStep(5);
    else if (name === "phone" && isPhoneValid(value)) setStep(6);
  };

  useEffect(() => {
    const fetchCustomTexts = async () => {
      try {
        const res = await axios.get(`${BASE_URL}/api/admin/settings/public`);
        setCustomTexts((prev) => ({
          ...prev,
          ...res.data,
        }));
      } catch (err) {
        console.error("Failed to fetch custom register texts", err);
      }
    };

    fetchCustomTexts();
  }, []);

  const handleSignUp = (e) => {
    e.preventDefault();
    // Get the dial code from the selected country
    const selectedCountry = countries.find(c => c.code === formData.countryCode);
    const dialCode = selectedCountry ? selectedCountry.dial : "+880";

    console.log("📤 Sending registration data:", {
      ...formData,
      countryCode: dialCode,
    });

    registerMutation.mutate({
      ...formData,
      countryCode: dialCode,
    });
  };

  const handleGoogleSignIn = async (response) => {
    setLoading(true);
    setErrMsg("");

    try {
      const res = await axios.post(`${BASE_URL}/api/auth/google-auth`, {
        token: response.credential,
        isRegistration: true,
      });

      const { accessToken, user, needsVerification, tempToken } = res.data;

      if (res.status === 200) {
        // New Google user - redirect to OTP verification
        if (needsVerification && tempToken) {
          toast.info("Please verify your email to complete registration.");
          navigate("/verify-email", { state: { tempToken, user } });
          return;
        }

        // Existing user - log them in
        localStorage.setItem("accessToken", accessToken);
        setUser(user);
        setIsLoggedIn(true);
        toast.success("Welcome back");
        navigate("/dashboard");
      }
    } catch (error) {
      setErrMsg(error.response?.data?.message || "Google sign-in failed");
      toast.error(error.response?.data?.message || "Google sign-in failed");
      console.error("Error during Google sign-in:", error);
    } finally {
      setLoading(false);
    }
  };

  const validateForm = () => {
    const { email, company, firstName, lastName, phone, password } = formData;
    return (
      email.trim() &&
      company.trim() &&
      firstName.trim() &&
      lastName.trim() &&
      isPhoneValid(phone) &&
      password.trim()
    );
  };

  const isWorkEmail = (email) => {
    // Basic email validation pattern - NO domain restrictions
    const emailPattern = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    return emailPattern.test(email);
  };

  const isPasswordValid = (password) => {
    const passwordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[a-zA-Z\d]{8,}$/;
    return passwordPattern.test(password);
  };

  const isPhoneValid = (phone) => {
    // Accept 7-15 digits for international phone numbers
    const phonePattern = /^\d{7,15}$/;
    return phonePattern.test(phone);
  };

  return (
    <div className=" lg:flex">
      <div className="bg-[#f8f8f8] pb-8 h-full lg:w-4/6 ">
        <div className="px-4 py-4 md:px-12">
          <a href="https://prospct.io">
            <img
              width={130}
              height={50}
              loading="lazy"
              src="/logo/logo-3.png"
              className="mr-4"
              alt="Company logo"
            />
          </a>
        </div>
        <div className="flex justify-center">
          <div className="w-full px-4 sm:w-auto sm:px-0">
            <div className="mt-8 text-4xl font-bold text-gray-800 ">
              Create a free account
            </div>
            <div className="mt-2 mb-8 text-lg text-gray-800 ">
              Get free contact details of decision-makers
            </div>
            <form onSubmit={handleSignUp}>
              {step >= 1 && (
                <div className="mb-4">
                  <label
                    htmlFor="email"
                    className="block text-sm text-gray-700"
                  >
                    Enter your work email
                  </label>
                  <input
                    type="email"
                    id="email"
                    name="email"
                    placeholder="example@domain.com"
                    value={formData.email}
                    onChange={handleChange}
                    className="w-full sm:w-[400px] px-4 py-2 mt-2 border border-gray-300 rounded-sm focus:outline-none focus:ring-1 focus:ring-blue-500 placeholder:text-sm"
                    required
                  />
                  {!isWorkEmail(formData.email) && formData.email && (
                    <p className="mt-1 text-xs text-red-500">
                      Please enter a valid email address.
                    </p>
                  )}
                </div>
              )}

              {step >= 2 && (
                <div className="mb-4">
                  <label
                    htmlFor="company"
                    className="block text-sm text-gray-700"
                  >
                    Enter your company
                  </label>
                  <input
                    type="text"
                    id="company"
                    name="company"
                    placeholder="Company"
                    value={formData.company}
                    onChange={handleChange}
                    className="w-full sm:w-[400px] px-4 py-2 mt-2 border border-gray-300 rounded-sm focus:outline-none focus:ring-1 focus:ring-blue-500 placeholder:text-sm"
                    required
                  />
                </div>
              )}
              {step >= 3 && (
                <div className="flex justify-between mb-4">
                  <div>
                    <label
                      htmlFor="first-name"
                      className="block text-sm text-gray-700"
                    >
                      First name
                    </label>
                    <input
                      type="text"
                      id="first-name"
                      name="firstName"
                      placeholder="First name"
                      value={formData.firstName}
                      onChange={handleChange}
                      className="w-full sm:w-[190px] px-4 py-2 mt-2 border border-gray-300 rounded-sm focus:outline-none focus:ring-1 focus:ring-blue-500 placeholder:text-sm"
                      required
                    />
                  </div>
                  <div className="ml-2 ">
                    <label
                      htmlFor="last-name"
                      className="block text-sm text-gray-700"
                    >
                      Last name
                    </label>
                    <input
                      type="text"
                      id="last-name"
                      name="lastName"
                      placeholder="Last name"
                      value={formData.lastName}
                      onChange={handleChange}
                      className="w-full sm:w-[190px] px-4 py-2 mt-2 border border-gray-300 rounded-sm focus:outline-none focus:ring-1 focus:ring-blue-500 placeholder:text-sm"
                      required
                    />
                  </div>
                </div>
              )}
              {step >= 5 && (
                <div className="mb-4 ">
                  <label
                    htmlFor="phone-number"
                    className="block text-sm text-gray-700"
                  >
                    Enter your phone number
                  </label>
                  <div className="flex items-center my-2 gap-2">
                    <CountrySelector
                      value={formData.countryCode}
                      onChange={(code) => {
                        setFormData((prev) => ({ ...prev, countryCode: code }));
                      }}
                    />
                    <input
                      type="text"
                      id="phone-number"
                      name="phone"
                      placeholder="Phone number"
                      value={formData.phone}
                      onChange={handleChange}
                      className="w-full px-4 h-10 border border-gray-300 rounded-sm focus:outline-none focus:ring-1 focus:ring-blue-500 placeholder:text-sm"
                      required
                    />
                  </div>
                  {!isPhoneValid(formData.phone) && formData.phone && (
                    <p className="mt-1 text-xs text-red-500">
                      Phone number must be 7-15 digits.
                    </p>
                  )}
                </div>
              )}
              {step >= 6 && (
                <div className="mb-6">
                  <label
                    htmlFor="password"
                    className="block text-sm text-gray-700"
                  >
                    Password
                  </label>
                  <input
                    type="password"
                    id="password"
                    name="password"
                    placeholder="Password"
                    value={formData.password}
                    onChange={handleChange}
                    className="w-full sm:w-[400px] px-4 py-2 mt-2 border border-gray-300 rounded-sm focus:outline-none focus:ring-1 focus:ring-blue-500 placeholder:text-sm"
                    required
                  />
                  {!isPasswordValid(formData.password) && formData.password && (
                    <p className="mt-1 text-xs text-red-500">
                      Password must include an uppercase letter, lowercase
                      letter,
                      <br /> number, and be at least 8 characters long.
                    </p>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={!validateForm() || isPending}
                className={`w-full sm:w-[400px] py-2 rounded-sm transition duration-300 text-[15px] ${
                  validateForm() || isPending
                    ? "bg-blue-500 text-white hover:bg-blue-600"
                    : "bg-gray-300 text-white cursor-not-allowed"
                }`}
              >
                {isPending ? (
                  <span className="flex items-center justify-center">
                    Signing up <BeatLoader color="white" size={16} />
                  </span>
                ) : (
                  "Sign up"
                )}
              </button>
            </form>
            <div className="relative my-4 text-xs text-center text-gray-600">
              Or sign up with Google
            </div>
            <GoogleLogin
              onSuccess={handleGoogleSignIn}
              onError={() => {
                console.error("Login Failed");
              }}
              size="large"
              width="500px"
              logo_alignment="center"
              text="continue_with"
            />
            <div className="text-[15px] mt-3">
              Already have an account?{" "}
              <Link to="/login" state={{ from }} className="ml-1 text-blue-500 hover:underline">
                Sign in
              </Link>
            </div>
          </div>
        </div>
      </div>
      <div className="relative right-0 h-full py-10 text-center bg-blue-600 lg:fixed lg:w-2/6">
        <div className="px-8 text-center">
          <h2>
            <span className="text-4xl font-bold text-center lg:mt-24 text-gray-50">
              Prospct is trusted by
            </span>
            <br />
            <div className="pt-4">
              {" "}
              <span className="text-center font-bold bg-gradient-to-r from-[#ffd500] to-[#f9f900] bg-clip-text text-transparent text-5xl pt-4">
                {customTexts.loginHeroStat}
              </span>
            </div>
          </h2>
        </div>
        <div className="flex items-center justify-center text-sm">
          <span className="flex items-center justify-center w-20 p-1 mt-3 text-white bg-blue-700 rounded-sm">
            <FaUser size="12" />
            <span className="ml-2">users</span>
          </span>
        </div>
        <div className="mt-8 mb-10 sm:mt-0 xl:mt-8">
          <LoginSwiperSlider slides={customTexts.loginSwiperSlides} />
        </div>
        <div className="absolute bottom-0 flex items-center justify-center w-full pb-8">
          <img
          width={150}
          height={70}
          src="/images/review.svg"
          loading="lazy"
          alt="Company logo"
        />
        <img
          width={150}
          height={70}
          src="/images/review.svg"
          loading="lazy"
          alt="Company logo"
        />
        </div>
      </div>
    </div>
  );
}
