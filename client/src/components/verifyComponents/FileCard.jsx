import { ImBin } from "react-icons/im";
import ClipLoader from "react-spinners/ClipLoader";

function FileCard({ onRemove, file, onVerify, isDeleting }) {
  const handleDownload = () => {
    const fileUrl = file.filePath; // Replace with the actual file URL
    location.href = fileUrl;
  };

  return (
    <div className="relative p-6 text-center bg-white border rounded-lg shadow-md hover:border-sky-500 group">
      {/* Cross Button (Top Right) */}
      <button
        className="absolute hidden p-1 text-gray-700 bg-gray-300 rounded top-2 right-2 group-hover:block hover:text-red-500 hover:cursor-pointer disabled:opacity-50"
        onClick={() => onRemove(file._id)}
        disabled={isDeleting}
        title="Delete file"
      >
        {isDeleting ? (
          <ClipLoader size={14} color="#ef4444" />
        ) : (
          <ImBin />
        )}
      </button>

      <p className="mb-1 text-sm text-center text-gray-600 break-all line-clamp-2 px-2" title={file.fileName}>
        {file.fileName}
      </p>
      <p className="text-xs text-gray-400">
        Added: {new Date(file.createdAt).toLocaleDateString()}
      </p>
      <div className="flex flex-col items-center mt-6">
        <div className="relative">
          <div className="flex items-center justify-center w-20 h-20 border-4 border-green-500 rounded-full">
            <p className="text-2xl font-bold">{file.totalEmails}</p>
          </div>
          <p className="mt-1 text-center text-gray-600">emails</p>
        </div>
      </div>
      <div className="mt-6">
        <div className="flex justify-between mb-1 text-sm text-gray-500">
          <span>Total</span>
          <span>{file.totalEmails > 0 ? file.totalEmails : "--"}</span>
        </div>
        <div className="flex justify-between mb-1 text-sm text-gray-500">
          <span>Billable</span>
          <span>{file.billableEmails > 0 ? file.billableEmails : "--"}</span>
        </div>
        <div className="flex justify-between mb-1 text-sm text-gray-500">
          <span>Duplicate</span>
          <span>{file.duplicateEmails > 0 ? file.duplicateEmails : "--"}</span>
        </div>
        <div className="flex justify-between text-sm text-gray-500">
          <span>Bad syntax</span>
          <span>{file.invalidEmails > 0 ? file.invalidEmails : "--"}</span>
        </div>
      </div>
      {/* Conditionally render buttons based on file status */}
      <div className="mt-6">
        {file.status === "unverified" && (
          <button
            className="w-full px-4 py-2 text-white bg-blue-500 rounded hover:bg-blue-700 flex items-center justify-center"
            onClick={() => onVerify(file)}
          >
            Verify emails
          </button>
        )}

        {file.status === "processing" && (
          <button
            className="w-full px-4 py-2 text-white bg-gray-500 rounded flex items-center justify-center"
            disabled
          >
            <ClipLoader size={16} color="#ffffff" className="mr-2" />
            Verifying...
          </button>
        )}

        {file.status === "completed" && (
          <button
            className="w-full px-4 py-2 text-white bg-green-500 rounded hover:bg-green-700"
            onClick={handleDownload}
          >
            Download results
          </button>
        )}
      </div>
    </div>
  );
}

export default FileCard;
