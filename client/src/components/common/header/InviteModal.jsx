// components/InviteModal.jsx
import React from "react";
import { X } from "lucide-react";

const InviteModal = ({ isOpen, onClose, inviteLink }) => {
  if (!isOpen) return null;

  // Gmail redirect URL
  const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=&su=Join%20our%20team&body=Click%20this%20link%20to%20join:%20${encodeURIComponent(inviteLink)}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-white rounded-lg shadow-lg w-96 p-6 relative">
        <button
          onClick={onClose}
          className="absolute top-3 right-3 text-gray-500 hover:text-gray-700"
        >
          <X size={20} />
        </button>

        <h2 className="text-lg font-semibold mb-4">Invite Member</h2>

        <div className="mb-4">
          <label className="text-sm text-gray-500">Shareable Lin\</label>
          <div className="flex mt-1">
            <input
              type="text"
              value={inviteLink}
              readOnly
              className="flex-1 px-3 py-2 border border-gray-300 rounded-l-sm focus:outline-none"
            />
            <button
              onClick={() => navigator.clipboard.writeText(inviteLink)}
              className="bg-blue-500 text-white px-3 py-2 rounded-r-sm hover:bg-blue-400"
            >
              Copy
            </button>
          </div>
        </div>

        <div>
          <a
            href={gmailUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 px-4 py-2 bg-red-500 text-white rounded hover:bg-red-400"
          >
            <img src="/images/gmail-icon.png" alt="Gmail" className="w-5 h-5" />
            Send via Gmail
          </a>
        </div>
      </div>JoinTeam
    </div>
  );
};

export default InviteModal;
