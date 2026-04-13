import { useEffect, useRef, useState } from "react";
import { IoDocumentTextOutline, IoClose } from "react-icons/io5";
import axios from "axios";
import Cookies from "js-cookie";
import API_CONFIG from "../../utils/apiConstant";
import FileCard from "./FileCard";
import io from "socket.io-client"; // Import Socket.io client
import ClipLoader from "react-spinners/ClipLoader";

const BASE_URL = API_CONFIG.API_ENDPOINT;

function BulkVerification() {
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadedFiles, setUploadedFiles] = useState([]);
  const fileInputRef = useRef(null);
  const socketRef = useRef(null);
  const [isLoading, setIsLoading] = useState(false);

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
    try {
      await axios.delete(`${BASE_URL}/api/email-verify/files/${id}`, {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${Cookies.get("userAccessToken")}`,
        },
      });
      // Update the uploadedFiles state by filtering out the deleted file
      setUploadedFiles((prevFiles) =>
        prevFiles.filter((file) => file._id !== id)
      );
    } catch (error) {
      console.error("Error removing file:", error);
    }
  };

  const handleFileUpload = async (e) => {
    e.preventDefault();

    if (!selectedFile) {
      alert("Please select a file to upload");
      return;
    }

    try {
      // Prepare form data for file upload
      const formData = new FormData();
      formData.append("file", selectedFile);

      // Upload the file to the server
      const uploadResponse = await axios.post(
        `${BASE_URL}/api/email-verify/upload`,
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
            Authorization: `Bearer ${Cookies.get("userAccessToken")}`,
          },
        }
      );

      if (uploadResponse.status === 200) {
        //console.log("File uploaded successfully:", uploadResponse.data);

        // Update the uploadedFiles state with the new file
        setUploadedFiles((prevFiles) => [
          ...prevFiles,
          uploadResponse.data.file, // Adjust this according to your response structure
        ]);

        // Clear the input field and reset the file state
        setSelectedFile(null);
        fileInputRef.current.value = null; // Clear the input field
      } else {
        alert("File upload failed");
      }
    } catch (error) {
      console.error("Error uploading file:", error);
      alert("An error occurred during the upload.");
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

      const response = await axios.post(
        `${BASE_URL}/api/email-verify/bulk`,
        {
          filePath: `${BASE_URL}/${file.filePath}`,
          fileId: file._id,
        },
        {
          headers: {
            Authorization: `Bearer ${Cookies.get("userAccessToken")}`,
          },
        }
      );

      //console.log(response);
      // Join the room for this fileId to receive updates
      socketRef.current.emit("joinRoom", file._id);

      // Listen for status updates
      socketRef.current.on("verificationUpdate", (data) => {
        //console.log("Real-time update:", data);
        // Update the state of uploadedFiles based on the update received
        setUploadedFiles((prevFiles) =>
          prevFiles.map((f) =>
            f._id === file._id ? { ...f, status: data.status } : f
          )
        );
      });
    } catch (error) {
      console.log(error);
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
            <div className="relative flex items-center justify-between w-full h-40 p-4 mt-4 border-2 border-gray-300 rounded-lg cursor-pointer">
              <div className="flex items-center">
                <IoDocumentTextOutline size={50} />
                <p className="text-gray-600">{selectedFile.name}</p>
              </div>
              <button
                onClick={handleRemoveFile}
                className="absolute text-gray-400 top-2 right-2 hover:text-gray-600"
              >
                <IoClose size={24} className="text-red-500" />
              </button>
            </div>
          )}

          <button
            className={`w-full px-4 py-2 mt-4 rounded ${
              !selectedFile
                ? "opacity-50 cursor-not-allowed bg-gray-200"
                : "bg-blue-500 rounded hover:bg-blue-700 text-white"
            }`}
            onClick={handleFileUpload}
            disabled={!selectedFile}
          >
            Upload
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
              />
            ))}
      </div>
    </div>
  );
}

export default BulkVerification;
