import { useState } from "react";
import axios from "axios";
import Cookies from "js-cookie";
import ClipLoader from "react-spinners/ClipLoader";
import { toast } from "react-toastify";
import useCreditDeduction from "../../hooks/useCreditDeduction";
import API_CONFIG from "../../utils/apiConstant";

const BASE_URL = API_CONFIG.API_ENDPOINT;

function SingleVerification() {
  const { deductCredit } = useCreditDeduction();

  const [emailInput, setEmailInput] = useState("");
  const [verifiedEmails, setVerifiedEmails] = useState([]);
  const [isVerifying, setIsVerifying] = useState(false);

  // Limit the email list to 20
  const emailList = emailInput
    .split(/[\s,;]+/)
    .filter((email) => email.length > 0)
    .slice(0, 20); // Limit to the first 20 emails

  // Handle input change
  const handleInputChange = (e) => {
    const inputEmails = e.target.value.split(/[\s,;]+/);
    if (inputEmails.length <= 20) {
      setEmailInput(e.target.value);
    } else {
      // Optional: Provide feedback to the user if they exceed the 20 email limit
      alert("You can only verify a maximum of 20 emails at a time.");
    }
  };

  const getStatusAndClass = (status) => {
    switch (status) {
      case "1":
        return { label: "Syntax", className: "bg-blue-100 text-blue-800" };
      case "2":
        return { label: "Spam", className: "bg-orange-100 text-orange-800" };
      case "3":
        return {
          label: "Disposable",
          className: "bg-purple-100 text-purple-800",
        };
      case "4":
        return {
          label: "Accept-All",
          className: "bg-yellow-500 text-white",
        };
      case "5":
        return { label: "Valid", className: "bg-green-500 text-white" };
      case "6":
        return { label: "Invalid", className: "bg-red-100 text-red-800" };
      case "7":
        return { label: "Unknown", className: "bg-yellow-100 text-yellow-800" };
      case "8":
        return { label: "Role", className: "bg-pink-100 text-pink-800" };
      default:
        return { label: "Unknown", className: "bg-gray-100 text-gray-800" };
    }
  };

  // Handle the verification process
  const handleVerifyEmails = async (e) => {
    e.preventDefault();

    if (emailList.length === 0) {
      toast.error("Please enter at least one email to verify");
      return;
    }

    setIsVerifying(true);
    const verificationDate = new Date().toLocaleString();

    toast.info(`Verifying ${emailList.length} email(s)...`);

    // Immediately show emails with "Loading..." status
    const newVerificationEntries = emailList.map((email) => ({
      email,
      status: "loading", // Set status to loading
      date: verificationDate, // Unique timestamp for each batch
    }));

    setVerifiedEmails((prev) =>
      [...prev, ...newVerificationEntries].sort(
        (a, b) => new Date(b.date) - new Date(a.date)
      )
    );

    try {
      const token = Cookies.get("userAccessToken") || localStorage.getItem("userAccessToken");

      const response = await axios.post(
        `${BASE_URL}/api/email-verify/single`,
        { emailList: emailList },
        {
          headers: {
            accept: "application/json",
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (response.status === 200) {
        const verificationResults = response.data.results;

        // Deduct credits (error toast handled by hook if insufficient)
        try {
          await deductCredit({ type: "verification", quantity: verificationResults.length });
        } catch (error) {
          // Error is already handled by useCreditDeduction
          throw error;
        }

        // Update only the emails from the current batch using timestamp
        setVerifiedEmails((prev) =>
          prev.map((item) => {
            const result = verificationResults.find(
              (res) =>
                res.email === item.email &&
                item.status === "loading" && // Check if it's still loading
                item.date === verificationDate // Ensure only current batch is updated
            );

            if (result) {
              return { ...item, status: result.status };
            }
            return item;
          })
        );

        // Count results by status
        const validCount = verificationResults.filter(r => r.status === "5").length;
        const invalidCount = verificationResults.filter(r => r.status === "6").length;

        if (validCount > 0) {
          toast.success(`${validCount} email(s) are valid!`);
        }
        if (invalidCount > 0) {
          toast.error(`${invalidCount} email(s) are invalid`);
        }

        // Clear input after successful verification
        setEmailInput("");
      } else {
        toast.error("Failed to verify emails. Please try again.");
      }
    } catch (error) {
      // console.error("Error verifying emails:", error);
      toast.error(error.response?.data?.message || "An error occurred during verification.");

      // Remove loading entries on error
      setVerifiedEmails((prev) =>
        prev.filter((item) => item.date !== verificationDate)
      );
    } finally {
      setIsVerifying(false);
    }
  };

  // Function to generate CSV
  const handleExportCSV = () => {
    const csvHeader = "Email,Status,Date\n";
    const csvRows = verifiedEmails
      .map((email) => {
        const { label } = getStatusAndClass(email.status);
        return `${email.email},${label},${email.date}`;
      })
      .join("\n");

    const csvContent = csvHeader + csvRows;

    // Create a Blob with the CSV content
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });

    // Create a download link
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `verified_emails_${Date.now()}.csv`);

    // Append the link to the document and trigger the download
    document.body.appendChild(link);
    link.click();

    // Clean up and remove the link
    document.body.removeChild(link);
  };

  return (
    <div className="w-full p-8 mt-3 mb-5 bg-white border border-gray-200 rounded-md shadow-lg lg:flex ">
      <div className="flex flex-col flex-1 pr-5">
        <form onSubmit={handleVerifyEmails}>
          <div className="mb-2 text-xl font-medium text-center text-gray-800 lg:text-start">
            Single Email Verifier
          </div>
          <p className="mb-4 text-sm font-light text-center text-gray-600 lg:text-start">
            Enter email to verify. One verified email costs one email
            verification credit. Enter up to 20 emails, separated by delimiters
            (space, commas, semicolons, or line breaks).
          </p>
          <div className="mb-4">
            <textarea
              className="w-full h-[198px] mt-5 mb-5 p-2 border border-gray-300 rounded-md resize-none text-sm text-gray-700 leading-6 transition-all"
              value={emailInput}
              onChange={handleInputChange}
            />
          </div>
          <button
            className="w-full h-10 font-semibold text-white bg-blue-500 rounded-sm hover:bg-blue-700 flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
            disabled={isVerifying || emailList.length === 0}
          >
            {isVerifying ? (
              <>
                <ClipLoader size={16} color="#ffffff" className="mr-2" />
                Verifying...
              </>
            ) : (
              "Verify emails"
            )}
          </button>
        </form>
      </div>
      {verifiedEmails.length > 0 ? (
        <div className="px-4 pt-5 text-sm flex-2 md:pt-0 ">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold">Verification history</h2>
            <button
              className="px-4 py-1 text-white bg-blue-500 rounded hover:bg-blue-700"
              onClick={handleExportCSV}
            >
              Export
            </button>
          </div>

          <div className="overflow-y-auto max-h-80 flex-2">
            <table className="min-w-full bg-white border border-gray-200">
              <thead className="bg-gray-100">
                <tr>
                  <th className="px-4 py-2 text-left text-gray-600 uppercase">
                    Email
                  </th>
                  <th className="px-4 py-2 text-left text-gray-600 uppercase">
                    Status
                  </th>
                  <th className="px-4 py-2 text-left text-gray-600 uppercase">
                    Date
                  </th>
                </tr>
              </thead>
              <tbody>
                {verifiedEmails.map((result, index) => {
                  const { label, className } = getStatusAndClass(result.status);
                  return (
                    <tr key={index} className="border-t ">
                      <td className="px-4 py-2">{result.email}</td>
                      <td className="flex items-center justify-center px-4 py-1">
                        {result.status === "loading" ? (
                          <ClipLoader
                            size={15}
                            color={"#123abc"}
                            loading={true}
                          />
                        ) : (
                          <span
                            className={`px-4 py-1 text-sm  rounded ${className}`}
                          >
                            {label}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2">{result.date}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="flex-col items-center justify-center flex-1 hidden pl-5 lg:flex">
          <div className="mb-5 w-72">
            <img
              src="/pros/verify-magnify.svg"
              alt="Magnify"
              className="w-full"
            />
          </div>
          <div className="mb-2 text-xl font-medium text-gray-900">
            No verified emails
          </div>
          <p className="text-sm text-gray-600">
            Paste at least 1 email in the form to verify and get instant results
          </p>
        </div>
      )}
    </div>
  );
}

export default SingleVerification;
