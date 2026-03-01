import React, { useState } from "react";
import { X, Copy, Mail, Check } from "lucide-react";

const InviteModal = ({ isOpen, onClose, inviteLink }) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopied(true);

      // Professional touch: Wait a moment so user sees the "Copied" state before closing
      setTimeout(() => {
        setCopied(false);
        onClose();
      }, 800);
    } catch (err) {
      console.error("Failed to copy!", err);
    }
  };

  const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=&su=Join%20our%20team&body=Click%20this%20link%20to%20join:%20${encodeURIComponent(inviteLink)}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="text-xl font-semibold text-slate-800 tracking-tight">Invite Team Member</h2>
          <button
            onClick={onClose}
            className="p-1 rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-6">
          {/* Input Group */}
          <div className="space-y-2 mb-6">
            <label className="text-xs font-bold uppercase tracking-wider text-blue-400">
              Shareable Link
            </label>
            <div className="flex items-center gap-2 p-1.5 bg-slate-50 border border-slate-200 rounded-lg focus-within:ring-2 focus-within:ring-blue-500/20 focus-within:border-blue-500 transition-all">
              <input
                type="text"
                value={inviteLink}
                readOnly
                className="flex-1 bg-transparent px-2 py-1 text-sm text-slate-600 outline-none"
              />
              <button
                onClick={handleCopy}
                className={`flex items-center gap-2 px-4 py-2 rounded-md font-medium text-sm transition-all ${copied
                  ? "bg-green-500 text-white"
                  : "bg-blue-500  text-white hover:bg-blue-600"
                  }`}
              >
                {copied ? <Check size={16} /> : <Copy size={16} />}
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
          </div>

          {/* Divider */}
          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-gray-100"></span></div>
            <div className="relative flex justify-center text-xs uppercase"><span className="bg-white text-blue-500 px-2">Or invite via</span></div>
          </div>

          {/* Email Button */}
          <a
            href={gmailUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-3 w-full px-4 py-3 border border-slate-200 rounded-lg font-semibold text-slate-700 hover:bg-slate-50 transition-colors group"
          >
            <Mail size={18} className="text-red-500 group-hover:scale-110 transition-transform" />
            Continue with Gmail
          </a>
        </div>
      </div>
    </div>
  );
};

export default InviteModal;