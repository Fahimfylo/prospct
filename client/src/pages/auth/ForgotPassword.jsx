import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import { forgotPassword } from "../../api/mutation";

// Optional: If you use Lucide-react icons (standard for professional CMS)
// import { Mail, ArrowLeft, CheckCircle2, Loader2 } from "lucide-react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      await forgotPassword(email);
      setSubmitted(true);
      toast.success("Reset instructions sent to your inbox");
    } catch (error) {
      const message = error.response?.data?.message || "Something went wrong";
      toast.error(
        error.response?.status === 429
          ? "Too many requests. Slow down!"
          : message,
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center px-6 py-12">
      {/* Brand Header */}
      <div className="mb-10 transition-all hover:opacity-80">
        <Link to="/">
          <img src="/logo/logo-3.png" alt="CMS Logo" className="h-10 w-auto" />
        </Link>
      </div>

      <div className="w-full max-w-[440px]">
        <div className="bg-white border border-slate-200 rounded-2xl shadow-xl shadow-slate-200/50 overflow-hidden">
          <div className="p-8 md:p-10">
            {!submitted ? (
              <>
                <header className="mb-8">
                  <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
                    Reset your password
                  </h1>
                  <p className="mt-2 text-slate-500 text-[15px]">
                    Enter your email and we'll send you a link to get back into
                    your account.
                  </p>
                </header>

                <form onSubmit={handleSubmit} className="space-y-6">
                  <div>
                    <label
                      htmlFor="email"
                      className="block text-sm font-medium text-slate-700 mb-1.5"
                    >
                      Work Email
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                        <svg
                          className="h-5 w-5 text-slate-400"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="1.5"
                            d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                          />
                        </svg>
                      </div>
                      <input
                        type="email"
                        id="email"
                        required
                        className="block w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-slate-900 text-sm placeholder:text-slate-400"
                        placeholder="name@company.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || !email}
                    className="w-full flex items-center justify-center py-2.5 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white text-sm font-semibold rounded-lg transition-all shadow-sm shadow-blue-200"
                  >
                    {loading ? (
                      <>
                        <svg
                          className="animate-spin -ml-1 mr-2 h-4 w-4 text-white"
                          fill="none"
                          viewBox="0 0 24 24"
                        >
                          <circle
                            className="opacity-25"
                            cx="12"
                            cy="12"
                            r="10"
                            stroke="currentColor"
                            strokeWidth="4"
                          />
                          <path
                            className="opacity-75"
                            fill="currentColor"
                            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                          />
                        </svg>
                        Sending Request...
                      </>
                    ) : (
                      "Send Reset Link"
                    )}
                  </button>
                </form>
              </>
            ) : (
              <div className="text-center animate-in fade-in zoom-in duration-300">
                <div className="mx-auto w-14 h-14 bg-green-50 rounded-full flex items-center justify-center mb-6">
                  <svg
                    className="w-7 h-7 text-green-600"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                </div>
                <h1 className="text-2xl font-semibold text-slate-900 mb-2">
                  Check your inbox
                </h1>
                <p className="text-slate-500 text-[15px] mb-8 leading-relaxed">
                  We've sent a recovery link to{" "}
                  <span className="font-medium text-slate-900">{email}</span>.
                  Please click the link to reset your password.
                </p>
                <Link
                  to="/login"
                  className="block w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg transition-all"
                >
                  Return to Login
                </Link>
                <button
                  onClick={() => setSubmitted(false)}
                  className="mt-4 text-sm text-slate-500 hover:text-slate-800 font-medium transition-colors"
                >
                  Didn't get the email? Try again
                </button>
              </div>
            )}
          </div>

          {/* Footer Link - Only show if not submitted */}
          {!submitted && (
            <div className="bg-slate-50 border-t border-slate-100 p-6 text-center">
              <Link
                to="/login"
                className="inline-flex items-center text-sm font-medium text-blue-600 hover:text-blue-700 transition-colors"
              >
                <svg
                  className="w-4 h-4 mr-2"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M10 19l-7-7m0 0l7-7m-7 7h18"
                  />
                </svg>
                Back to sign in
              </Link>
            </div>
          )}
        </div>

        {/* Help text */}
        <p className="mt-8 text-center text-sm text-slate-400">
          Need help?{" "}
          <a
            href="#"
            className="underline decoration-slate-300 hover:text-slate-600"
          >
            Contact Support
          </a>
        </p>
      </div>
    </div>
  );
}
