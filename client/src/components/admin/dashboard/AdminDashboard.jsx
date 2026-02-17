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
      <div className="flex flex-wrap mb-5">
        <div className="total mr-4 my-4 text-white bg-gradient-to-br from-blue-500 to-sky-600 font-semibold rounded-md text-lg px-6 py-2 h-16 text-center inline-flex justify-center items-center shadow-md shadow-gray-300 dark:shadow-gray-800 hover:scale-[1.02] transition-transform w-48">
          <span className="text-sm mr-3">Total Users:</span> {loading ? "Loading..." : totalUsers !== null ? totalUsers : "N/A"}
        </div>
        <div className="total mr-4 my-4 text-white bg-gradient-to-br from-sky-500 to-blue-600 font-semibold rounded-md text-lg px-6 py-2 h-16 text-center inline-flex justify-center items-center shadow-md shadow-gray-300 dark:shadow-gray-800 hover:scale-[1.02] transition-transform w-48">
          <span className="text-sm mr-3">Completed Transactions:</span> ${loading ? "Loading..." : totalCompletedTransactions !== null ? totalCompletedTransactions : "N/A"}
        </div>
        <div className="total mr-4 my-4 text-white bg-gradient-to-br from-blue-500 to-sky-600 font-semibold rounded-md text-lg px-6 py-2 h-16 text-center inline-flex justify-center items-center shadow-md shadow-gray-300 dark:shadow-gray-800 hover:scale-[1.02] transition-transform w-48">
          <span className="text-sm mr-3">Total Amount:</span> {loading ? "Loading..." : totalAmount !== null ? `$${totalAmount}` : "N/A"}
        </div>
        <div className="total mr-4 my-4 text-white bg-gradient-to-br from-sky-500 to-blue-600 font-semibold rounded-md text-lg px-6 py-2 h-16 text-center inline-flex justify-center items-center shadow-md shadow-gray-300 dark:shadow-gray-800 hover:scale-[1.02] transition-transform w-48">
          <span className="text-sm mr-3">Free users:</span> {loading ? "Loading..." : totalAmount !== null ? `${subscriptionData.free}` : "N/A"}
        </div>
        <div className="total mr-4 my-4 text-white bg-gradient-to-br from-blue-500 to-sky-600 font-semibold rounded-md text-lg px-6 py-2 h-16 text-center inline-flex justify-center items-center shadow-md shadow-gray-300 dark:shadow-gray-800 hover:scale-[1.02] transition-transform w-48">
          <span className="text-sm mr-3">Basic :</span> {loading ? "Loading..." : totalAmount !== null ? `${subscriptionData.basic}` : "N/A"}
        </div>
        <div className="total mr-4 my-4 text-white bg-gradient-to-br from-sky-500 to-blue-600 font-semibold rounded-md text-lg px-6 py-2 h-16 text-center inline-flex justify-center items-center shadow-md shadow-gray-300 dark:shadow-gray-800 hover:scale-[1.02] transition-transform w-48">
          <span className="text-sm mr-3">Professional :</span> {loading ? "Loading..." : totalAmount !== null ? `${subscriptionData.professional}` : "N/A"}
        </div>
        <div className="total mr-4 my-4 text-white bg-gradient-to-br from-blue-500 to-sky-600 font-semibold rounded-md text-lg px-6 py-2 h-16 text-center inline-flex justify-center items-center shadow-md shadow-gray-300 dark:shadow-gray-800 hover:scale-[1.02] transition-transform w-48">
          <span className="text-sm mr-3">Premium :</span> {loading ? "Loading..." : totalAmount !== null ? `${subscriptionData.premium}` : "N/A"}
        </div>
        <div className="total mr-4 my-4 text-white bg-gradient-to-br from-sky-500 to-blue-600 font-semibold rounded-md text-lg px-6 py-2 h-16 text-center inline-flex justify-center items-center shadow-md shadow-gray-300 dark:shadow-gray-800 hover:scale-[1.02] transition-transform w-48">
          <span className="text-sm mr-3">Custom:</span> {loading ? "Loading..." : totalAmount !== null ? `${subscriptionData.custom}` : "N/A"}
        </div>
      </div>
      {/* Add additional components to display subscriptionData */}
    </AdminComponent>
  );
}
