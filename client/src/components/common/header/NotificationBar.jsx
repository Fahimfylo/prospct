import { useEffect, useRef } from "react";
import { Bell, X, CheckCircle, AlertTriangle, Download, Search, Rocket, Database, RefreshCw } from "lucide-react";
import useStore from "../../../store/store";

function NotificationBar({
  toggleNotificationBar,
  isNotificationVisible,
  inline = false,
}) {
  const barRef = useRef(null);
  const { notifications, removeNotification, clearNotifications, resetUnread, notificationPrefs } = useStore();

  // Filter notifications based on user preferences
  const filteredNotifications = notifications.filter((note) => {
    if (!note.category) return true; // Always show uncategorized notifications
    return notificationPrefs.inApp.bell !== false; // Show all notifications if bell is enabled
  });

  // Clear unread count when notification bar is opened
  useEffect(() => {
    if (isNotificationVisible) {
      resetUnread();
    }
  }, [isNotificationVisible, resetUnread]);

  useEffect(() => {
    if (inline) return; // Inline mode does not close on outside clicks

    function handleClickOutside(event) {
      if (barRef.current && !barRef.current.contains(event.target)) {
        toggleNotificationBar();
      }
    }

    // Add event listener for clicks outside the notification bar
    document.addEventListener("mousedown", handleClickOutside);

    // Cleanup event listener on component unmount
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [toggleNotificationBar, inline]);

  const getCategoryIcon = (category) => {
    switch (category) {
      case "export": return <Download className="w-5 h-5 text-indigo-600" />;
      case "search": return <Search className="w-5 h-5 text-blue-600" />;
      case "onboarding": return <Rocket className="w-5 h-5 text-purple-600" />;
      case "database": return <Database className="w-5 h-5 text-teal-600" />;
      case "credit": return <RefreshCw className="w-5 h-5 text-amber-600" />;
      default: return null;
    }
  };

  const getIcon = (type, category) => {
    const catIcon = getCategoryIcon(category);
    if (catIcon) return catIcon;
    if (type === "success") return <CheckCircle className="w-5 h-5 text-green-600" />;
    if (type === "error") return <AlertTriangle className="w-5 h-5 text-red-600" />;
    return <Bell className="w-5 h-5 text-sky-600" />;
  };

  const baseContainerClass = inline
    ? "relative w-full max-w-3xl mx-auto mt-6"
    : "fixed top-0 z-50 right-0 h-screen w-[420px] bg-white shadow-lg transition transform duration-300 ease-in-out";

  return (
    <section
      ref={barRef}
      className={`${baseContainerClass} ${
        inline
          ? ""
          : isNotificationVisible
          ? "translate-x-0"
          : "translate-x-full"
      }`}
    >
      <div className={inline ? "flex flex-col" : "relative flex flex-col h-full"}>
        <div
          className={`${
            inline ? "rounded-t-lg" : ""
          } bg-sky-600 text-white text-lg font-semibold px-6 py-[10px] flex items-center justify-between`}
        >
          <div className="flex items-center gap-3">
            <Bell />
            <span>Notifications</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="text-xs text-white opacity-80 hover:opacity-100"
              onClick={clearNotifications}
            >
              Clear all
            </button>
            <X
              className="text-xl cursor-pointer"
              onClick={() => toggleNotificationBar(false)}
            />
          </div>
        </div>

        <ul className="flex-1 overflow-y-auto">
          {filteredNotifications.length === 0 ? (
            <li className="px-6 py-6 text-sm text-gray-600">No notifications yet.</li>
          ) : (
            filteredNotifications.map((note) => (
              <li
                key={note.id}
                className="flex items-start px-6 py-4 border-b border-gray-200 hover:bg-gray-50"
              >
                <div className="flex items-start justify-center w-8 h-8 mr-4 rounded-full bg-blue-50">
                  {getIcon(note.type, note.category)}
                </div>
                <div className="flex-1">
                  <div className="flex justify-between mb-1 text-sm text-gray-800">
                    <div className="font-semibold">{note.title || "Notification"}</div>
                    <div className="text-xs text-gray-500">
                      {new Date(note.timestamp).toLocaleString()}
                    </div>
                  </div>
                  {note.message && (
                    <div className="text-xs text-gray-600">{note.message}</div>
                  )}
                </div>
                <button
                  type="button"
                  className="text-xs text-gray-400 hover:text-gray-600 ml-2"
                  onClick={() => removeNotification(note.id)}
                >
                  Dismiss
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
    </section>
  );
}

export default NotificationBar;
