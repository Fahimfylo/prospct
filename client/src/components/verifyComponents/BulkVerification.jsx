import { useEffect, useRef, useState } from "react";
import { IoDocumentTextOutline, IoClose } from "react-icons/io5";
import axios from "axios";
import Cookies from "js-cookie";
import { toast } from "react-toastify";
import API_CONFIG from "../../utils/apiConstant";
import FileCard from "./FileCard";
import io from "socket.io-client"; // Import Socket.io client
import ClipLoader from "react-spinners/ClipLoader";
import useCreditDeduction from "../../hooks/useCreditDeduction";

const BASE_URL = API_CONFIG.API_ENDPOINT;

function BulkVerification() {
  const { deductCredit } = useCreditDeduction();

  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadedFiles, setUploadedFiles] = useState([]);
  const fileInputRef = useRef(null);
  const socketRef = useRef(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isDeleting, setIsDeleting] = useState(null); // Track which file is being deleted

  // Connect to WebSocket server on component mount
  useEffect(() => {
    // Initialize socket connection
    socketRef.current = io(BASE_URL, {
      query: {
        token: Cookies.get("userAccessToken"), // Send token for authentication if needed
      },
    });

    socketRef.current.on("connect", () => {
      //console.log("Socket connected:", socketRef.current.id);
    });

    // Clean up socket on unmount
    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    };
  }, []);

  // Fetch uploaded files from the database on mount
  useEffect(() => {
    const fetchFiles = async () => {
      setIsLoading(true);
      try {
        const response = await axios.get(`${BASE_URL}/api/email-verify/files`, {
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${Cookies.get("userAccessToken")}`,
          },
        });
        setUploadedFiles(response.data);
      } catch (error) {
        console.error("Error fetching files:", error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchFiles();
  }, []);

  const handleFileChange = (event) => {
    const selectedFile = event.target.files[0];
    if (selectedFile) {
      setSelectedFile(selectedFile);
    }
  };

  const handleBoxClick = () => {
    fileInputRef.current.click(); // Trigger file input click when box is clicked
  };

  const handleRemoveFile = () => {
    fileInputRef.current.value = null;
    setSelectedFile(null); // Remove the selected file
  };

  const handleRemoveUploadedFile = async (id) => {
    setIsDeleting(id);
    try {
      const token = Cookies.get("userAccessToken") || localStorage.getItem("userAccessToken");
      await axios.delete(`${BASE_URL}/api/email-verify/files/${id}`, {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      // Update the uploadedFiles state by filtering out the deleted file
      setUploadedFiles((prevFiles) =>
        prevFiles.filter((file) => file._id !== id)
      );
      toast.success("File deleted successfully");
    } catch (error) {
      console.error("Error removing file:", error);
      toast.error(error.response?.data?.message || "Failed to delete file. Please try again.");
    } finally {
      setIsDeleting(null);
    }
  };

  const handleFileUpload = async (e) => {
    e.preventDefault();

    if (!selectedFile) {
      toast.error("Please select a file to upload");
      return;
    }

    setIsUploading(true);
    try {
      // Prepare form data for file upload
      const formData = new FormData();
      formData.append("file", selectedFile);

      const token = Cookies.get("userAccessToken") || localStorage.getItem("userAccessToken");

      // Upload the file to the server
      const uploadResponse = await axios.post(
        `${BASE_URL}/api/email-verify/upload`,
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (uploadResponse.status === 200) {
        // Update the uploadedFiles state with the new file
        setUploadedFiles((prevFiles) => [
          ...prevFiles,
          uploadResponse.data.file,
        ]);

        toast.success(`File "${selectedFile.name}" uploaded successfully!`);

        // Clear the input field and reset the file state
        setSelectedFile(null);
        fileInputRef.current.value = null;
      } else {
        toast.error("File upload failed");
      }
    } catch (error) {
      console.error("Error uploading file:", error);
      toast.error(error.response?.data?.message || "An error occurred during the upload.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleBulkVerify = async (file) => {
    try {
      // Set the file status to "processing" right away
      setUploadedFiles((prevFiles) =>
        prevFiles.map((f) =>
          f._id === file._id ? { ...f, status: "processing" } : f
        )
      );

      toast.info(`Starting verification for "${file.fileName}"...`);

      const token = Cookies.get("userAccessToken") || localStorage.getItem("userAccessToken");

      const response = await axios.post(
        `${BASE_URL}/api/email-verify/bulk`,
        {
          filePath: `${BASE_URL}/${file.filePath}`,
          fileId: file._id,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      // Deduct credits based on email count in the file
      const emailCount = file.totalEmails || file.emailCount || response.data?.emailCount || 0;
      if (emailCount > 0) {
        try {
          await deductCredit({ type: "verification", quantity: emailCount });
        } catch (error) {
          // Error toast is handled by useCreditDeduction hook
          // Just re-throw to stop the flow
          throw error;
        }
      }

      // Join the room for this fileId to receive updates
      socketRef.current.emit("joinRoom", file._id);

      // Listen for status updates
      socketRef.current.on("verificationUpdate", (data) => {
        // Update the state of uploadedFiles based on the update received
        setUploadedFiles((prevFiles) =>
          prevFiles.map((f) =>
            f._id === file._id ? { ...f, status: data.status } : f
          )
        );

        // Show toast when verification is completed
        if (data.status === "completed") {
          toast.success(`Verification completed for "${file.fileName}"!`);
        } else if (data.status === "failed") {
          toast.error(`Verification failed for "${file.fileName}"`);
        }
      });
    } catch (error) {
      console.error("Error during bulk verification:", error);
      toast.error(error.response?.data?.message || "Failed to start verification. Please try again.");

      // Reset file status on error
      setUploadedFiles((prevFiles) =>
        prevFiles.map((f) =>
          f._id === file._id ? { ...f, status: "unverified" } : f
        )
      );
    }
  };

  return (
    <div className="relative flex items-center justify-center w-full p-8 bg-white border border-gray-200 rounded-md shadow-lg">
      {isLoading && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-opacity-50">
          <ClipLoader size={50} color="#123abc" />
        </div>
      )}
      <div className="grid w-full grid-cols-1 gap-8 xl:grid-cols-3 md:grid-cols-2">
        {/* Import list (left section) */}
        <div className="flex flex-col justify-between p-6 bg-white border rounded-lg shadow-md items-between w-72">
          <div>
            <p className="mb-1 font-semibold text-gray-600">Import list</p>
            <p className="text-sm text-gray-500">
              Upload file with emails to verify
            </p>
          </div>

          {/* Hidden file input */}
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            className="hidden"
            accept=".csv"
          />

          {/* Conditional rendering based on whether a file is selected */}
          {!selectedFile ? (
            <div
              onClick={handleBoxClick}
              className="flex flex-col items-center justify-center w-full h-48 p-6 mt-4 border-2 border-gray-300 border-dashed rounded-lg cursor-pointer hover:border-sky-400"
            >
              <IoDocumentTextOutline size={50} />
              <p className="mt-4 text-sm text-gray-600">
                Drop your file or{" "}
                <span className="text-sky-500">click here</span>
              </p>
              <p className="text-sm text-gray-400">
                File should be in .csv format
              </p>
            </div>
          ) : (
            <div className="relative flex flex-col items-center w-full h-40 p-4 mt-4 border-2 border-gray-300 rounded-lg cursor-pointer">
              <div className="flex flex-col items-center w-full">
                <IoDocumentTextOutline size={40} />
                <p className="mt-2 text-sm text-center text-gray-600 break-all line-clamp-2 px-2" title={selectedFile.name}>
                  {selectedFile.name}
                </p>
                <p className="text-xs text-gray-400 mt-1">
                  {(selectedFile.size / 1024).toFixed(1)} KB
                </p>
              </div>
              <button
                onClick={handleRemoveFile}
                className="absolute text-gray-400 top-2 right-2 hover:text-gray-600"
                disabled={isUploading}
              >
                <IoClose size={24} className="text-red-500" />
              </button>
            </div>
          )}

          <button
            className={`w-full px-4 py-2 mt-4 rounded flex items-center justify-center ${
              !selectedFile || isUploading
                ? "opacity-50 cursor-not-allowed bg-gray-200"
                : "bg-blue-500 rounded hover:bg-blue-700 text-white"
            }`}
            onClick={handleFileUpload}
            disabled={!selectedFile || isUploading}
          >
            {isUploading ? (
              <>
                <ClipLoader size={16} color="#ffffff" className="mr-2" />
                Uploading...
              </>
            ) : (
              "Upload"
            )}
          </button>
        </div>

        {/* File Card (Middle and Right section) */}
        {uploadedFiles.length > 0 &&
          uploadedFiles
            .slice()
            .reverse()
            .map((file, index) => (
              <FileCard
                key={index}
                file={file}
                onVerify={handleBulkVerify}
                onRemove={handleRemoveUploadedFile}
                isDeleting={isDeleting === file._id}
              />
            ))}
      </div>
    </div>
  );
}

export default BulkVerification;
