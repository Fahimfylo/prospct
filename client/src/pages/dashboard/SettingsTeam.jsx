import { useState, useEffect, useCallback } from "react";
import { Trash2, Loader2 } from "lucide-react";
import axios from "axios";
import Cookies from "js-cookie";
import API_CONFIG from "../../utils/apiConstant";
import { toast } from "react-toastify";
import useStore from "../../store/store";

const SettingsTeam = () => {
  const { user, refreshUser } = useStore();
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [team, setTeam] = useState(null);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [workspaceName, setWorkspaceName] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [showInviteSuccess, setShowInviteSuccess] = useState(false);
  const [removing, setRemoving] = useState(null);
  const [removingAll, setRemovingAll] = useState(false);

  // Fetch user data if not available
  useEffect(() => {
    if (!user) {
      refreshUser();
    }
  }, [user, refreshUser]);

  const getAuthHeaders = () => {
    const token =
      localStorage.getItem("userAccessToken") || Cookies.get("userAccessToken");
    return { Authorization: `Bearer ${token}` };
  };

  const fetchTeam = useCallback(async () => {
    try {
      const res = await axios.get(`${API_CONFIG.API_ENDPOINT}/api/team`, {
        headers: getAuthHeaders(),
      });
      const teamData = res.data?.[0] || null;
      setTeam(teamData);
      setMembers(teamData?.members || []);
      if (teamData) {
        setWorkspaceName(teamData.name || "");
      }
    } catch (err) {
      console.error("Failed to fetch team:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTeam();
  }, [fetchTeam]);

  const handleSaveWorkspaceName = async () => {
    if (!workspaceName.trim()) return;
    setSavingName(true);
    try {
      if (team) {
        // Update existing team name
        await axios.patch(
          `${API_CONFIG.API_ENDPOINT}/api/team/${team._id}/name`,
          { name: workspaceName.trim() },
          { headers: getAuthHeaders() },
        );
        toast.success("Workspace name updated");
      } else {
        // Create team if none exists
        const res = await axios.post(
          `${API_CONFIG.API_ENDPOINT}/api/team`,
          { name: workspaceName.trim() },
          { headers: getAuthHeaders() },
        );
        toast.success("Workspace created");
        setTeam(res.data);
      }
      fetchTeam();
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to save workspace name");
    } finally {
      setSavingName(false);
    }
  };

  const handleSendInvite = async (e) => {
    e.preventDefault();
    if (!email) return;
    setSending(true);
    try {
      const res = await axios.post(
        `${API_CONFIG.API_ENDPOINT}/api/invite/send`,
        { email },
        { headers: getAuthHeaders() },
      );
      if (res.data.emailSent) {
        setShowInviteSuccess(true);
        toast.success("Invitation sent successfully");
      } else {
        toast.warning("Invite created but email could not be sent. Share the link manually.");
      }
      setEmail("");
      fetchTeam();
      setTimeout(() => setShowInviteSuccess(false), 5000);
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to send invite");
    } finally {
      setSending(false);
    }
  };

  const handleRemoveMember = async (memberEmail) => {
    if (!team) return;
    if (!confirm(`Remove ${memberEmail} from the team?`)) return;
    setRemoving(memberEmail);
    try {
      const encodedEmail = encodeURIComponent(memberEmail);
      await axios.delete(
        `${API_CONFIG.API_ENDPOINT}/api/team/member/${team._id}/${encodedEmail}`,
        { headers: getAuthHeaders() },
      );
      toast.success("Member removed");
      fetchTeam();
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to remove member");
    } finally {
      setRemoving(null);
    }
  };

  const handleRemoveAllMembers = async () => {
    if (!team) return;
    if (!confirm("Remove all members from your team?")) return;
    setRemovingAll(true);
    try {
      await axios.delete(
        `${API_CONFIG.API_ENDPOINT}/api/team/members/${team._id}/all`,
        { headers: getAuthHeaders() },
      );
      toast.success("All members removed");
      fetchTeam();
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to remove all members");
    } finally {
      setRemovingAll(false);
    }
  };

  return (
    <div className="w-full max-w-5xl mx-auto bg-white border border-gray-200 rounded-sm shadow-sm font-sans min-h-[600px] flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-gray-100">
        <h1 className="text-xl text-gray-800">Team</h1>
      </div>

      <div className="p-6">
        {/* Workspace Name Section */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Workspace name
          </label>
          <div className="flex gap-3">
            <input
              type="text"
              value={workspaceName}
              onChange={(e) => setWorkspaceName(e.target.value)}
              placeholder={`${user?.firstName || "User"}'s Team`}
              className="w-full max-w-sm px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm"
            />
            <button
              onClick={handleSaveWorkspaceName}
              disabled={savingName}
              className="px-8 py-2 bg-[#1e90ff] text-white text-sm font-medium rounded-md hover:bg-blue-600 transition-colors disabled:opacity-50"
            >
              {savingName ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                "Update"
              )}
            </button>
          </div>
        </div>

        {/* Invitation Section */}
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Share your subscription limit and leads with your team
          </label>
          <form onSubmit={handleSendInvite} className="flex gap-3 mb-1">
            <input
              type="email"
              placeholder="colleague@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={`w-full max-w-sm px-3 py-2 border rounded-md focus:outline-none text-sm transition-colors ${
                showInviteSuccess ? "border-green-500" : "border-gray-300"
              }`}
            />
            <button
              type="submit"
              disabled={!email || sending}
              className="px-8 py-2 bg-[#1e90ff] text-white text-sm font-medium rounded-md hover:bg-blue-600 transition-colors"
            >
              {sending ? "Sending..." : "Add to your team"}
            </button>
          </form>
          {showInviteSuccess && (
            <p className="text-green-500 text-sm italic mt-1">
              Invitation was sent successfully
            </p>
          )}
        </div>
      </div>

      {/* Conditional Content: Table or Empty State */}
      <div className="flex-1 flex flex-col">
        {loading ? (
          <div className="flex-1 flex items-center justify-center py-20">
            <Loader2 className="animate-spin text-gray-300" size={40} />
          </div>
        ) : members.length > 0 ? (
          <>
            <div className="border-t border-gray-200">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-white">
                    <th className="px-6 py-4 text-sm font-medium text-gray-600 border-b border-gray-100">
                      Full name
                    </th>
                    <th className="px-6 py-4 text-sm font-medium text-gray-600 border-b border-gray-100">
                      Email
                    </th>
                    <th className="px-6 py-4 text-sm font-medium text-gray-600 border-b border-gray-100">
                      Status
                    </th>
                    <th className="px-6 py-4 border-b border-gray-100"></th>
                  </tr>
                </thead>
                <tbody>
                  {members.map((member, idx) => (
                    <tr key={idx} className="hover:bg-gray-50 group">
                      <td className="px-6 py-5 text-sm text-gray-600">
                        {member.firstName
                          ? `${member.firstName} ${member.lastName}`
                          : "—"}
                      </td>
                      <td className="px-6 py-5 text-sm text-gray-600">
                        {member.email}
                      </td>
                      <td className="px-6 py-5 text-sm text-gray-500">
                        {member.status === "pending"
                          ? "Not confirmed"
                          : "Confirmed"}
                      </td>
                      <td className="px-6 py-5 text-right">
                        <button
                          className="text-gray-300 hover:text-red-500 transition-colors disabled:opacity-50"
                          disabled={removing === member.email}
                          onClick={() => handleRemoveMember(member.email)}
                        >
                          {removing === member.email ? (
                            <Loader2 size={18} className="animate-spin" />
                          ) : (
                            <Trash2 size={18} />
                          )}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="p-6">
              <button
              className="px-4 py-2 border border-red-300 text-red-500 text-sm rounded-md hover:bg-red-50 disabled:opacity-50"
              disabled={removingAll}
              onClick={handleRemoveAllMembers}
            >
              {removingAll ? (
                <Loader2 size={16} className="animate-spin inline mr-2" />
              ) : null}
              {removingAll ? "Removing..." : "Remove all from your team"}
            </button>
            </div>
          </>
        ) : (
          /* Empty State Illustration */
          <div className="flex-1 flex flex-col items-center justify-center py-20">
            <div className="relative mb-6">
              {/* Magnifying Glass SVG Icon */}
              <svg
                width="160"
                height="120"
                viewBox="0 0 160 120"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="opacity-60"
              >
                <circle
                  cx="80"
                  cy="50"
                  r="25"
                  stroke="#E2E8F0"
                  strokeWidth="3"
                />
                <path
                  d="M98 68L115 85"
                  stroke="#E2E8F0"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <rect
                  x="30"
                  y="80"
                  width="40"
                  height="4"
                  rx="2"
                  fill="#F1F5F9"
                />
                <rect
                  x="100"
                  y="40"
                  width="30"
                  height="4"
                  rx="2"
                  fill="#F1F5F9"
                />
                <rect
                  x="40"
                  y="20"
                  width="20"
                  height="4"
                  rx="2"
                  fill="#F1F5F9"
                />
              </svg>
            </div>
            <h2 className="text-xl font-semibold text-[#001529]">
              There aren't any data
            </h2>
          </div>
        )}
      </div>
    </div>
  );
};

export default SettingsTeam;
