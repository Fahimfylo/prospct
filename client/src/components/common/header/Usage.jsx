"use client";

import {
  AreaChart,
  Area,
  XAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from "recharts";
import { useState, useEffect } from "react";
import axios from "axios";
import Cookies from "js-cookie";
import API_CONFIG from "../../../utils/apiConstant";

export default function UsageChart({
  selectedDate,
  planName,
  emailCredits = { current: 0, max: 0 },
  phoneCredits = { current: 0, max: 0 },
}) {
  const totalCredits =
    (emailCredits.current || 0) + (phoneCredits.current || 0);
  const maxCredits = (emailCredits.max || 0) + (phoneCredits.max || 0);

  const [chartData, setChartData] = useState([]);

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const token = localStorage.getItem("userAccessToken") || Cookies.get("userAccessToken");
        const headers = { Authorization: `Bearer ${token}` };
        const res = await axios.get(`${API_CONFIG.API_ENDPOINT}/api/credits/history`, {
          headers,
          params: { endDate: selectedDate.toISOString() },
        });
        setChartData(res.data);
      } catch (err) {
        console.error("Failed to fetch credit history:", err);
      }
    };
    fetchHistory();
  }, [selectedDate, emailCredits.current, phoneCredits.current]);

  // 🔥 auto stats
  const total = totalCredits;
  const todayEmail = chartData[chartData.length - 1]?.email ?? 0;
  const todayPhone = chartData[chartData.length - 1]?.phone ?? 0;
  const yesterdayEmail = chartData[chartData.length - 2]?.email ?? 0;
  const yesterdayPhone = chartData[chartData.length - 2]?.phone ?? 0;
  
  const avg = chartData.length > 0 
    ? Math.round(chartData.reduce((acc, d) => acc + (d.email || 0) + (d.phone || 0), 0) / chartData.length) 
    : 0;
    
  const peak = chartData.length > 0 
    ? Math.max(...chartData.map((d) => (d.email || 0) + (d.phone || 0))) 
    : 0;

  return (
    <div className="w-full bg-white">
      {/* Header Info */}
      <div className="flex justify-between items-start mb-8">
        <div>
          <p className="text-sm font-medium text-gray-400">
            Total credits remaining
          </p>
          <h2 className="text-5xl font-bold text-gray-900">
            {total.toLocaleString()}
          </h2>
          {planName && (
            <p className="text-sm text-gray-500 mt-1">
              Plan : <span className="font-semibold">{planName}</span>
            </p>
          )}
        </div>
        <div className="text-right space-y-1">
          {emailCredits && (
            <div className="flex items-center justify-end gap-3">
              <span className="text-[11px] font-medium text-gray-400 uppercase tracking-tight">
                Email credits
              </span>
              <span className="text-sm font-bold text-gray-900">
                {emailCredits.current} / {emailCredits.max}
              </span>
            </div>
          )}
          {phoneCredits && (
            <div className="flex items-center justify-end gap-3">
              <span className="text-[11px] font-medium text-gray-400 uppercase tracking-tight">
                Phone credits
              </span>
              <span className="text-sm font-bold text-gray-900">
                {phoneCredits.current} / {phoneCredits.max}
              </span>
            </div>
          )}
          <div className="flex items-center justify-end gap-3">
            <span className="text-[11px] font-medium text-gray-400 uppercase tracking-tight">
              Selected Date
            </span>
            <span className="text-sm font-bold text-gray-900">
              {todayEmail.toLocaleString()} / {todayPhone.toLocaleString()}
            </span>
          </div>
          <div className="flex items-center justify-end gap-3">
            <span className="text-[11px] font-medium text-gray-400 uppercase tracking-tight">
              Previous Day
            </span>
            <span className="text-sm font-semibold text-gray-500">
              {yesterdayEmail.toLocaleString()} /{" "}
              {yesterdayPhone.toLocaleString()}
            </span>
          </div>
        </div>
      </div>

      {/* Chart Container — UNCHANGED */}
      <div className="h-[250px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={chartData}
            margin={{ top: 10, right: 10, left: 10, bottom: 0 }}
          >
            <defs>
              <linearGradient id="emailGradient" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.15} />
                <stop offset="100%" stopColor="#3b82f6" stopOpacity={0.05} />
              </linearGradient>
              <linearGradient id="phoneGradient" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#38bdf8" stopOpacity={0.15} />
                <stop offset="100%" stopColor="#38bdf8" stopOpacity={0.05} />
              </linearGradient>

              <linearGradient id="emailLine" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#3b82f6" />
                <stop offset="100%" stopColor="#3b82f6" />
              </linearGradient>
              <linearGradient id="phoneLine" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#38bdf8" />
                <stop offset="100%" stopColor="#38bdf8" />
              </linearGradient>
            </defs>

            <CartesianGrid
              vertical={false}
              stroke="#f3f4f6"
              strokeDasharray="3 3"
            />

            <XAxis
              dataKey="date"
              axisLine={false}
              tickLine={false}
              tick={{ fill: "#9ca3af", fontSize: 11 }}
              dy={10}
              interval={0}
            />

            <Tooltip
              contentStyle={{
                backgroundColor: "#fff",
                border: "1px solid #f3f4f6",
                borderRadius: "12px",
                boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.05)",
              }}
            />
            <Legend
              verticalAlign="top"
              align="right"
              iconType="circle"
              wrapperStyle={{ paddingBottom: 10 }}
            />

            <Area
              type="monotone"
              dataKey="email"
              name="Email credits"
              stroke="url(#emailLine)"
              strokeWidth={3}
              fillOpacity={1}
              fill="url(#emailGradient)"
              animationDuration={1500}
            />
            <Area
              type="monotone"
              dataKey="phone"
              name="Phone credits"
              stroke="url(#phoneLine)"
              strokeWidth={3}
              fillOpacity={1}
              fill="url(#phoneGradient)"
              animationDuration={1500}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Bottom Stats — UNCHANGED */}
      <div className="mt-6 pt-4 border-t border-gray-50 flex justify-between items-center text-sm">
        <div className="flex gap-6">
          <div className="flex flex-col">
            <span className="text-[11px] text-gray-400 font-medium">
              AVG. DAILY
            </span>
            <b className="text-gray-900">{avg.toLocaleString()}</b>
          </div>
          <div className="flex flex-col">
            <span className="text-[11px] text-gray-400 font-medium">PEAK</span>
            <b className="text-gray-900">{peak.toLocaleString()}</b>
          </div>
        </div>
      </div>
    </div>
  );
}
