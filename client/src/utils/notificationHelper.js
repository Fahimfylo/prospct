import useStore from "../store/store";

/**
 * Notification helper function to add notifications with consistent formatting
 * @param {Object} options - Notification options
 * @param {string} options.title - Notification title
 * @param {string} options.message - Notification message
 * @param {string} options.type - Notification type (success, error, info)
 * @param {string} options.category - Notification category (export, database, search, credit)
 */
export const addNotification = ({ title, message, type = "success", category }) => {
  const { addNotification: storeAddNotification, incrementUnread } = useStore.getState();
  
  storeAddNotification({
    title,
    message,
    type,
    category,
  });
  
  incrementUnread();
};

/**
 * Pre-configured notification helpers for common actions
 */
export const notifyExport = (count, format) => {
  addNotification({
    title: "Export completed",
    message: `${count} item(s) exported to ${format}`,
    type: "success",
    category: "export",
  });
};

export const notifySave = (count, listNames) => {
  addNotification({
    title: "Items saved successfully",
    message: `${count} item(s) saved to ${listNames.length > 0 ? listNames.join(", ") : "your lists"}`,
    type: "success",
    category: "database",
  });
};

export const notifyListCreated = (name) => {
  addNotification({
    title: "List created",
    message: `List "${name}" created successfully`,
    type: "success",
    category: "database",
  });
};

export const notifyListDeleted = () => {
  addNotification({
    title: "List deleted",
    message: "List has been deleted successfully",
    type: "success",
    category: "database",
  });
};

export const notifyFolderCreated = (name) => {
  addNotification({
    title: "Folder created",
    message: `Folder "${name}" created successfully`,
    type: "success",
    category: "database",
  });
};

export const notifyFolderDeleted = () => {
  addNotification({
    title: "Folder deleted",
    message: "Folder has been deleted successfully",
    type: "success",
    category: "database",
  });
};

export const notifyContactDeleted = (count) => {
  addNotification({
    title: "Contact deleted",
    message: `${count} contact(s) deleted successfully`,
    type: "success",
    category: "database",
  });
};

export const notifySearchDeleted = (type, count) => {
  addNotification({
    title: `${type} search deleted`,
    message: `${count} ${type.toLowerCase()} search(es) deleted successfully`,
    type: "success",
    category: "search",
  });
};

export const notifySearchSaved = (name) => {
  addNotification({
    title: "Search saved",
    message: `Search saved as "${name}"`,
    type: "success",
    category: "search",
  });
};

export const notifyRecentToSaved = (name) => {
  addNotification({
    title: "Search converted",
    message: `Recent search converted to saved search "${name}"`,
    type: "success",
    category: "search",
  });
};
