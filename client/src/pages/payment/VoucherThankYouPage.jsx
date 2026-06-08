import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle, XCircle, Loader2, Copy, ExternalLink, ArrowLeft } from "lucide-react";
import { submitVoucherRequest, setVoucherApiUrl, setVoucherApiKey } from "../../lib/voucherApi";

const STORAGE_KEY = "voucher_payload";

export default function VoucherThankYouPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [voucher, setVoucher] = useState(null);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const apiUrl = searchParams.get("apiUrl");
    const apiKey = searchParams.get("apiKey");
    if (apiUrl) setVoucherApiUrl(apiUrl);
    if (apiKey) setVoucherApiKey(apiKey);

    const stored = sessionStorage.getItem(STORAGE_KEY);

    if (!stored) {
      setError("No voucher request data found.");
      return;
    }

    let payload;
    try {
      payload = JSON.parse(stored);
    } catch {
      setError("Invalid voucher request data.");
      sessionStorage.removeItem(STORAGE_KEY);
      return;
    }

    const invoiceNumber =
      payload?.payment?.invoice_number || payload?.invoice_number;
    if (!invoiceNumber) {
      setError("Missing invoice number in voucher request.");
      sessionStorage.removeItem(STORAGE_KEY);
      return;
    }

    submitVoucherRequest(payload)
      .then((res) => {
        setVoucher(res.voucher);
        sessionStorage.removeItem(STORAGE_KEY);
      })
      .catch((err) => {
        setError(err.message);
      });
  }, []);

  const handleCopy = () => {
    if (voucher?.code) {
      navigator.clipboard.writeText(voucher.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col">
      <div className="flex items-center px-6 py-3 bg-slate-800 border-b border-slate-700">
        <button
          onClick={() => navigate("/dashboard")}
          className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors text-sm"
        >
          <ArrowLeft size={16} />
          Back to Dashboard
        </button>
      </div>

      <div className="flex-1 flex items-center justify-center p-4">
        <div className="bg-slate-800 rounded-2xl shadow-xl p-8 max-w-lg w-full border border-slate-700">
          {!voucher && !error ? (
            <div className="text-center py-8">
              <Loader2 size={40} className="animate-spin text-blue-400 mx-auto mb-4" />
              <h2 className="text-xl font-semibold text-white mb-2">Processing Your Voucher...</h2>
              <p className="text-slate-400 text-sm">Please wait while we generate your voucher code.</p>
            </div>
          ) : error ? (
            <div className="text-center py-8">
              <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
                <XCircle size={32} className="text-red-400" />
              </div>
              <h2 className="text-xl font-semibold text-white mb-2">Voucher Generation Failed</h2>
              <p className="text-slate-400 text-sm mb-6">{error}</p>
              <button
                onClick={() => navigate("/plans-and-billings")}
                className="px-6 py-2.5 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition font-medium"
              >
                Return to Billing
              </button>
            </div>
          ) : (
            <div className="text-center py-4">
              <div className="w-16 h-16 bg-green-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
                <CheckCircle size={32} className="text-green-400" />
              </div>
              <h2 className="text-2xl font-bold text-white mb-2">Thank You!</h2>
              <p className="text-slate-400 text-sm mb-8">
                Your special deal voucher has been generated successfully.
              </p>

              <div className="bg-slate-900/50 rounded-xl p-6 mb-6 border border-slate-700">
                <p className="text-xs text-slate-500 uppercase tracking-wider mb-2">Your Voucher Code</p>
                <div className="flex items-center justify-center gap-3">
                  <code className="text-2xl font-mono font-bold text-green-400 tracking-wider">
                    {voucher.code}
                  </code>
                  <button
                    onClick={handleCopy}
                    className="p-2 hover:bg-slate-700 rounded-lg transition-colors text-slate-400 hover:text-white"
                    title="Copy code"
                  >
                    <Copy size={18} />
                  </button>
                </div>
                {copied && <p className="text-xs text-green-400 mt-1">Copied!</p>}
              </div>

              <div className="flex flex-col gap-3">
                <a
                  href={voucher.redeem_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-blue-500 text-white rounded-xl hover:bg-blue-600 transition font-medium"
                >
                  Redeem Now
                  <ExternalLink size={16} />
                </a>
                <button
                  onClick={() => navigate("/dashboard")}
                  className="text-slate-400 hover:text-white text-sm transition-colors"
                >
                  Go to Dashboard
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
