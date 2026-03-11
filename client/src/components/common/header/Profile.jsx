import PropTypes from "prop-types";
import { Image } from "lucide-react";
import { useRef, useState, useEffect } from "react";
import { updateUserProfile, uploadProfilePicture } from "../../../api/mutation";
import useStore from "../../../store/store";
import API_CONFIG from "../../../utils/apiConstant";

const Profile = ({ formData, onInputChange, onSubmit, userId }) => {
  const { user, setUser } = useStore();
  const resolvedUserId = userId || user?._id;
  const profilePicUrl = user?.profilePicture || "";
  const fileInputRef = useRef(null);

  const [isUploading, setIsUploading] = useState(false);
  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [message, setMessage] = useState({ type: "", text: "" });
  const [loading, setLoading] = useState(false);
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    if (user?.profilePicture) {
      setImageError(false); // Reset error state when a new URL arrives
      //console.log(`[Profile Sync] New Image Detected: ${user.profilePicture}`);
    }
  }, [user?.profilePicture]);

  const handleCancel = () => {
    onInputChange({ target: { name: "firstName", value: user?.firstName || "" } });
    onInputChange({ target: { name: "lastName", value: user?.lastName || "" } });
    onInputChange({ target: { name: "email", value: user?.email || "" } });
    onInputChange({ target: { name: "phoneNumber", value: user?.mobile || "" } });
    setMessage({ type: "", text: "" });
  };

  const handlePasswordChange = (e) => {
    const { name, value } = e.target;
    setPasswordData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const validatePasswords = () => {
    if (!passwordData.currentPassword) {
      setMessage({ type: "error", text: "Current password is required" });
      return false;
    }
    if (!passwordData.newPassword) {
      setMessage({ type: "error", text: "New password is required" });
      return false;
    }
    if (passwordData.newPassword.length < 6) {
      setMessage({ type: "error", text: "New password must be at least 6 characters" });
      return false;
    }
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setMessage({ type: "error", text: "Passwords do not match" });
      return false;
    }
    return true;
  };

  const handlePasswordUpdate = async (e) => {
    e.preventDefault();
    
    if (!validatePasswords()) return;

    setLoading(true);
    try {
      if (!resolvedUserId) {
        setMessage({ type: "error", text: "Unable to update password: missing user." });
        return;
      }

      await updateUserProfile(resolvedUserId, {
        password: passwordData.newPassword,
      });
      
      setMessage({ type: "success", text: "Password updated successfully" });
      setPasswordData({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setShowPasswordForm(false);
      
      setTimeout(() => setMessage({ type: "", text: "" }), 3000);
    } catch (error) {
      setMessage({ 
        type: "error", 
        text: error.response?.data?.message || "Error updating password" 
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRemovePhoto = async () => {
    if (!resolvedUserId) {
      setMessage({ type: "error", text: "Unable to remove photo: missing user." });
      return;
    }

    setLoading(true);
    try {
      const res = await updateUserProfile(resolvedUserId, {
        profilePicture: "",
      });
      if (res.user) {
        setUser(res.user);
      }
      setMessage({ type: "success", text: "Photo removed successfully" });
      setTimeout(() => setMessage({ type: "", text: "" }), 3000);
    } catch (error) {
      setMessage({
        type: "error",
        text: error.response?.data?.message || "Error removing photo",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleProfileUpdate = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (!resolvedUserId) {
        setMessage({ type: "error", text: "Unable to update profile: missing user." });
        return;
      }

      const payload = {
        firstName: formData.firstName,
        lastName: formData.lastName,
        email: formData.email,
        mobile: formData.phoneNumber,
        phoneNumber: formData.phoneNumber,
        bio: formData.bio || "",
      };

      //console.log("[Profile Update] Initial State:", user);
      //console.log("[Profile Update] Payload:", payload);

      const res = await updateUserProfile(resolvedUserId, payload);
      
      //console.log("[Profile Update] Success:", res);

      setMessage({ type: "success", text: "Profile updated successfully" });
      
      setTimeout(() => setMessage({ type: "", text: "" }), 3000);
      
      if (onSubmit) {
        onSubmit(e);
      }
    } catch (error) {
      //console.error("[Profile Update] Error:", error.response?.data || error);
      setMessage({ 
        type: "error", 
        text: error.response?.data?.message || "Error updating profile" 
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      {/* Message Alert */}
      {message.text && (
        <div className={`mx-4 mt-4 p-3 rounded ${message.type === "success" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
          {message.text}
        </div>
      )}

      <h2 className="px-4 py-5 text-xl font-medium text-gray-700">
        Basic info
      </h2>
      <form onSubmit={handleProfileUpdate}>
        <div className="px-4 py-6 border-t border-gray-300">
          <div className="flex items-center">
            <div>
              {profilePicUrl && !imageError ? (
                <img
                  // Adding the timestamp forces the browser to bypass its cache for the new file
                  // Prefix with API_ENDPOINT if profilePicUrl is a relative path
                  src={`${profilePicUrl.startsWith('http') ? profilePicUrl : API_CONFIG.API_ENDPOINT + profilePicUrl}${profilePicUrl.includes('?') ? '&' : '?'}t=${new Date().getTime()}`}
                  alt="Profile"
                  className="w-20 h-20 rounded-full object-cover"
                  onError={(e) => {
                    //console.error("[Profile Sync] Image load failed for URL:", profilePicUrl.startsWith('http') ? profilePicUrl : API_CONFIG.API_ENDPOINT + profilePicUrl);
                    setImageError(true);
                  }}
                />
              ) : (
                <Image className="w-20 h-20 text-gray-200 rounded-full" />
              )}
            </div>
            <div className="ml-4">
              <div className="font-semibold text-gray-700">Profile photo</div>
              <div className="mb-2 text-sm text-gray-600">
                Photo should be at least 300px × 300px
              </div>
              <div>
                <input
                  type="file"
                  accept="image/*"
                  ref={fileInputRef}
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;

                    setIsUploading(true);
                    try {
                      const res = await uploadProfilePicture(file);
                      if (res.user) {
                        setUser(res.user);
                      }
                      setMessage({ type: "success", text: "Profile photo updated successfully" });
                    } catch (err) {
                      console.error(err);
                      setMessage({ type: "error", text: "Failed to upload photo" });
                    } finally {
                      setIsUploading(false);
                      // reset input so same file can be selected again if needed
                      if (fileInputRef.current) fileInputRef.current.value = null;
                    }
                  }}
                />

                <button
                  type="button"
                  className="px-3 py-1 text-sm text-gray-800 transition duration-300 ease-out bg-gray-100 border border-gray-300 rounded hover:text-blue-500 hover:border-blue-500 hover:bg-white hover:ease-out"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                >
                  {isUploading ? "Uploading..." : "Upload photo"}
                </button>
                <button
                  type="button"
                  className="px-3 py-1 ml-2 text-sm text-red-600 transition duration-300 ease-out bg-white border border-red-500 rounded hover:bg-red-500 hover:text-white hover:ease-out"
                  onClick={handleRemovePhoto}
                  disabled={loading}
                >
                  Remove
                </button>
              </div>
            </div>
          </div>
          <div className="w-4/6">
            <div className="flex mt-4 ">
              <div className="flex-grow mr-6">
                <div className="mt-2 mb-1 text-sm text-gray-700">
                  First name
                </div>
                <input
                  className="w-full h-10 border border-gray-300 rounded hover:border hover:border-blue-500 focus:outline-none focus:border-blue-400 focus:ring-sblue-400 focus:shadow-sm px-5"
                  type="text"
                  name="firstName"
                  value={formData.firstName}
                  onChange={onInputChange}
                />
              </div>
              <div className="flex-grow">
                <div className="mt-2 mb-1 text-sm text-gray-700">Last name</div>
                <input
                  className="w-full h-10 border border-gray-300 rounded hover:border-blue-500 focus:outline-none focus:border-blue-400 focus:ring-sblue-400 focus:shadow-sm px-5"
                  type="text"
                  name="lastName"
                  value={formData.lastName}
                  onChange={onInputChange}
                />
              </div>
            </div>

            <div className="mt-4">
              <div className="mt-2 mb-1 text-sm text-gray-700">Email</div>
              <input
                className="w-full h-10 border border-gray-300 rounded hover:border-blue-500 focus:outline-none focus:border-blue-400 focus:ring-sblue-400 focus:shadow-sm px-5"
                type="email"
                name="email"
                value={formData.email}
                onChange={onInputChange}
              />
            </div>

            <div className="mt-4">
              <div className="mt-2 mb-1 text-sm text-gray-700">
                Phone number
              </div>
              <input
                className="w-full h-10 border border-gray-300 rounded hover:border-blue-500 focus:outline-none focus:border-blue-400 focus:ring-sblue-400 focus:shadow-sm px-5"
                type="text"
                name="phoneNumber"
                value={formData.phoneNumber}
                onChange={onInputChange}
              />
            </div>

            <div className="flex items-center gap-4 mt-5">
              <button 
                type="submit" 
                disabled={loading}
                className="h-10 font-medium text-white transition duration-300 ease-in bg-blue-500 rounded w-28 hover:bg-blue-400 hover:ease-out disabled:bg-blue-300 disabled:cursor-not-allowed"
              >
                {loading ? "Saving..." : "Save"}
              </button>

              <button 
                type="button" 
                onClick={handleCancel}
                disabled={loading}
                className="h-10 font-medium text-gray-700 transition duration-300 ease-in bg-gray-200 rounded px-6 hover:bg-gray-300 hover:ease-out disabled:bg-gray-100 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Password Change Section */}
      <div className="px-4 py-5 border-t border-gray-300">
        <div 
          className="text-sm text-blue-600 cursor-pointer hover:underline"
          onClick={() => setShowPasswordForm(!showPasswordForm)}
        >
          {showPasswordForm ? "Cancel" : "Change password"}
        </div>
      </div>

      {showPasswordForm && (
        <form onSubmit={handlePasswordUpdate} className="px-4 py-6 border-t border-gray-300 bg-gray-50">
          <h3 className="mb-4 text-lg font-medium text-gray-700">Change Password</h3>
          
          <div className="w-4/6">
            <div className="mt-4">
              <div className="mt-2 mb-1 text-sm text-gray-700">Current Password</div>
              <input
                className="w-full h-10 border border-gray-300 rounded hover:border-blue-500 focus:outline-none focus:border-blue-400 focus:ring-sblue-400 focus:shadow-sm px-5"
                type="password"
                name="currentPassword"
                value={passwordData.currentPassword}
                onChange={handlePasswordChange}
                placeholder="Enter your current password"
              />
            </div>

            <div className="mt-4">
              <div className="mt-2 mb-1 text-sm text-gray-700">New Password</div>
              <input
                className="w-full h-10 border border-gray-300 rounded hover:border-blue-500 focus:outline-none focus:border-blue-400 focus:ring-sblue-400 focus:shadow-sm px-5"
                type="password"
                name="newPassword"
                value={passwordData.newPassword}
                onChange={handlePasswordChange}
                placeholder="Enter your new password"
              />
              <p className="mt-1 text-xs text-gray-500">Password must be at least 6 characters</p>
            </div>

            <div className="mt-4">
              <div className="mt-2 mb-1 text-sm text-gray-700">Confirm Password</div>
              <input
                className="w-full h-10 border border-gray-300 rounded hover:border-blue-500 focus:outline-none focus:border-blue-400 focus:ring-sblue-400 focus:shadow-sm px-5"
                type="password"
                name="confirmPassword"
                value={passwordData.confirmPassword}
                onChange={handlePasswordChange}
                placeholder="Confirm your new password"
              />
            </div>

            <div className="flex gap-3 mt-5">
              <button 
                type="submit"
                disabled={loading}
                className="h-10 font-medium text-white transition duration-300 ease-in bg-blue-500 rounded px-4 hover:bg-blue-400 hover:ease-out disabled:bg-blue-300 disabled:cursor-not-allowed"
              >
                {loading ? "Updating..." : "Update Password"}
              </button>
              <button 
                type="button"
                onClick={() => setShowPasswordForm(false)}
                className="h-10 font-medium text-gray-700 transition duration-300 ease-in bg-gray-200 rounded px-4 hover:bg-gray-300"
              >
                Cancel
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="px-4 py-5 border-t border-gray-300">
        <div className="text-sm text-blue-600 cursor-pointer hover:underline">
          Delete account
        </div>
      </div>
    </div>
  );
};

Profile.propTypes = {
  formData: PropTypes.shape({
    firstName: PropTypes.string,
    lastName: PropTypes.string,
    email: PropTypes.string,
    phoneNumber: PropTypes.string,
  }).isRequired,
  onInputChange: PropTypes.func.isRequired,
  onSubmit: PropTypes.func,
  userId: PropTypes.string.isRequired,
};

export default Profile;
