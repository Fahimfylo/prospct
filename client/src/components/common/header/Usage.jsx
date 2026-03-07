"use client";

import {
  AreaChart,
  Area,
  XAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { useMemo } from "react";

// --------- Fake data --------------

// 🔥 generate realistic 10 days based on selected date
const generateFakeData = (baseDate) => {
  const data = [];
  const today = new Date(); // today

  for (let i = 9; i >= 0; i--) {
    const d = new Date(baseDate);
    d.setDate(d.getDate() - i);

    // ✅ clamp future dates to today
    if (d > today) continue;

    const day = d.getDay();
    const value =
      day === 0 || day === 6
        ? Math.floor(Math.random() * 400 + 200)
        : Math.floor(Math.random() * 900 + 600);

    data.push({
      date: d.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "2-digit",
      }),
      sales: value,
    });
  }

  // if we have less than 10 days (because some were future), pad the start with empty sales
  while (data.length < 10) {
    const firstDate = new Date(data[0]?.date || today);
    firstDate.setDate(firstDate.getDate() - 1);

    data.unshift({
      date: firstDate.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "2-digit",
      }),
      sales: 0,
    });
  }

  return data;
};

export default function UsageChart({ selectedDate, planName, emailCredits = {current:0,max:0}, phoneCredits = {current:0,max:0} }) {
  const chartData = useMemo(
    () => generateFakeData(selectedDate),
    [selectedDate],
  );

  // 🔥 auto stats
  const total = chartData.reduce((s, d) => s + d.sales, 0);
  const today = chartData[chartData.length - 1].sales;
  const yesterday = chartData[chartData.length - 2].sales;
  const avg = Math.round(total / chartData.length);
  const peak = Math.max(...chartData.map((d) => d.sales));

  return (
    <div className="w-full bg-white">
      {/* Header Info */}
      <div className="flex justify-between items-start mb-8">
        <div>
          <p className="text-sm font-medium text-gray-400">Total Revenue</p>
          <h2 className="text-3xl font-bold text-gray-900">
            ${total.toLocaleString()}
          </h2>
          {planName && (
            <p className="text-xs text-gray-500 mt-1">
              Plan: {planName}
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
              Today
            </span>
            <span className="text-sm font-bold text-gray-900">
              ${today.toLocaleString()}
            </span>
          </div>
          <div className="flex items-center justify-end gap-3">
            <span className="text-[11px] font-medium text-gray-400 uppercase tracking-tight">
              Yesterday
            </span>
            <span className="text-sm font-semibold text-gray-500">
              ${yesterday.toLocaleString()}
            </span>
          </div>
        </div>

        <div className="text-right space-y-1">
          <div className="flex items-center justify-end gap-3">
            <span className="text-[11px] font-medium text-gray-400 uppercase tracking-tight">
              Today
            </span>
            <span className="text-sm font-bold text-gray-900">
              ${today.toLocaleString()}
            </span>
          </div>
          <div className="flex items-center justify-end gap-3">
            <span className="text-[11px] font-medium text-gray-400 uppercase tracking-tight">
              Yesterday
            </span>
            <span className="text-sm font-semibold text-gray-500">
              ${yesterday.toLocaleString()}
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
              <linearGradient id="chartGradient" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.15} />
                <stop offset="100%" stopColor="#a855f7" stopOpacity={0.15} />
              </linearGradient>

              <linearGradient id="lineGradient" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#3b82f6" />
                <stop offset="100%" stopColor="#a855f7" />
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

            <Area
              type="monotone"
              dataKey="sales"
              stroke="url(#lineGradient)"
              strokeWidth={3}
              fillOpacity={1}
              fill="url(#chartGradient)"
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
            <b className="text-gray-900">${avg}</b>
          </div>
          <div className="flex flex-col">
            <span className="text-[11px] text-gray-400 font-medium">PEAK</span>
            <b className="text-gray-900">${peak}</b>
          </div>
        </div>
      </div>
    </div>
  );
}
