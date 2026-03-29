import React, { useState, useEffect } from "react";
import AdminComponent from "../AdminComponent";
import { getTotalUsers, getTotalCompletedTransactions,  getSubscriptionData } from "./apiService.js"; // Importing API functions

export default function AdminDashboard() {
  const [totalUsers, setTotalUsers] = useState(null);
  const [totalCompletedTransactions, setTotalCompletedTransactions] = useState(null);
  const [totalAmount, setTotalAmount] = useState(null);
  const [subscriptionData, setSubscriptionData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [usersData, transactionsData,  subscriptionData] = await Promise.all([
          getTotalUsers(),
          getTotalCompletedTransactions(),
          getSubscriptionData()
        ]);

        setTotalUsers(usersData.totalUsers);
        setTotalCompletedTransactions(transactionsData.totalCount);
        setTotalAmount(transactionsData.totalAmount);

        setSubscriptionData(subscriptionData);
      } catch (error) {
        setError(error.message);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  return (
    <AdminComponent>
      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative mb-4" role="alert">
          <strong className="font-bold">Error:!</strong>
          <span className="block sm:inline ml-2">{error}</span>
        </div>
      )}
      <div className="flex flex-wrap mb-5">
        <div className="total mr-4 my-4 text-white bg-gradient-to-br from-blue-500 to-sky-600 font-semibold rounded-md text-lg px-6 py-2 h-16 text-center inline-flex justify-center items-center shadow-md shadow-gray-300 dark:shadow-gray-800 hover:scale-[1.02] transition-transform w-48">
          <span className="text-sm mr-3">Total Users:</span> {loading ? "Loading..." : totalUsers !== null ? totalUsers : "N/A"}
        </div>
        <div className="total mr-4 my-4 text-white bg-gradient-to-br from-sky-500 to-blue-600 font-semibold rounded-md text-lg px-6 py-2 h-16 text-center inline-flex justify-center items-center shadow-md shadow-gray-300 dark:shadow-gray-800 hover:scale-[1.02] transition-transform w-48">
          <span className="text-sm mr-3">Completed Transactions:</span> {loading ? "Loading..." : totalCompletedTransactions !== null ? `$${totalCompletedTransactions}` : "N/A"}
        </div>
        <div className="total mr-4 my-4 text-white bg-gradient-to-br from-blue-500 to-sky-600 font-semibold rounded-md text-lg px-6 py-2 h-16 text-center inline-flex justify-center items-center shadow-md shadow-gray-300 dark:shadow-gray-800 hover:scale-[1.02] transition-transform w-48">
          <span className="text-sm mr-3">Total Amount:</span> {loading ? "Loading..." : totalAmount !== null ? `$${totalAmount}` : "N/A"}
        </div>
        <div className="total mr-4 my-4 text-white bg-gradient-to-br from-sky-500 to-blue-600 font-semibold rounded-md text-lg px-6 py-2 h-16 text-center inline-flex justify-center items-center shadow-md shadow-gray-300 dark:shadow-gray-800 hover:scale-[1.02] transition-transform w-48">
          <span className="text-sm mr-3">Free users:</span> {loading ? "Loading..." : subscriptionData?.free !== undefined ? `${subscriptionData.free}` : "N/A"}
        </div>
        <div className="total mr-4 my-4 text-white bg-gradient-to-br from-blue-500 to-sky-600 font-semibold rounded-md text-lg px-6 py-2 h-16 text-center inline-flex justify-center items-center shadow-md shadow-gray-300 dark:shadow-gray-800 hover:scale-[1.02] transition-transform w-48">
          <span className="text-sm mr-3">Basic :</span> {loading ? "Loading..." : subscriptionData?.basic !== undefined ? `${subscriptionData.basic}` : "N/A"}
        </div>
        <div className="total mr-4 my-4 text-white bg-gradient-to-br from-sky-500 to-blue-600 font-semibold rounded-md text-lg px-6 py-2 h-16 text-center inline-flex justify-center items-center shadow-md shadow-gray-300 dark:shadow-gray-800 hover:scale-[1.02] transition-transform w-48">
          <span className="text-sm mr-3">Professional :</span> {loading ? "Loading..." : subscriptionData?.professional !== undefined ? `${subscriptionData.professional}` : "N/A"}
        </div>
        <div className="total mr-4 my-4 text-white bg-gradient-to-br from-blue-500 to-sky-600 font-semibold rounded-md text-lg px-6 py-2 h-16 text-center inline-flex justify-center items-center shadow-md shadow-gray-300 dark:shadow-gray-800 hover:scale-[1.02] transition-transform w-48">
          <span className="text-sm mr-3">Premium :</span> {loading ? "Loading..." : subscriptionData?.premium !== undefined ? `${subscriptionData.premium}` : "N/A"}
        </div>
        <div className="total mr-4 my-4 text-white bg-gradient-to-br from-sky-500 to-blue-600 font-semibold rounded-md text-lg px-6 py-2 h-16 text-center inline-flex justify-center items-center shadow-md shadow-gray-300 dark:shadow-gray-800 hover:scale-[1.02] transition-transform w-48">
          <span className="text-sm mr-3">Custom:</span> {loading ? "Loading..." : subscriptionData?.custom !== undefined ? `${subscriptionData.custom}` : "N/A"}
        </div>
      </div>
      {/* Add additional components to display subscriptionData */}
    </AdminComponent>
  );
}
