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
import { useMemo } from "react";

// --------- Credit-driven data --------------

// Create two 10-day series (email + phone credits) that trend downward toward the current values.
// Adds a bit of random jitter so the line isn't perfectly straight.
const generateCreditSeries = (
  baseDate,
  emailCurrent,
  emailMax,
  phoneCurrent,
  phoneMax,
) => {
  const data = [];
  const today = new Date();

  const randomBetween = (min, max) =>
    Math.floor(Math.random() * (max - min + 1) + min);

  // If the current and max values are close, bump up jitter so the line isn't a straight
  // horizontal segment. This still clamps the values to a valid range.
  const emailRange = emailMax - emailCurrent;
  const phoneRange = phoneMax - phoneCurrent;

  // Ensure the chart has visible curvature even when the range is small.
  // We cap the jitter so it doesn't become wildly noisy, but use a percentage
  // of the max credit value to keep the variation meaningful at larger scales.
  const jitterRangeEmail = Math.max(
    3,
    Math.min(
      200,
      Math.round(Math.max(Math.abs(emailRange) * 0.2, emailMax * 0.03)),
    ),
  );
  const jitterRangePhone = Math.max(
    3,
    Math.min(
      200,
      Math.round(Math.max(Math.abs(phoneRange) * 0.2, phoneMax * 0.03)),
    ),
  );

  for (let i = 9; i >= 0; i--) {
    const d = new Date(baseDate);
    d.setDate(d.getDate() - i);

    // ✅ clamp future dates to today
    if (d > today) continue;

    const t = i / 9; // 1 -> oldest, 0 -> latest

    const emailBase = emailCurrent + emailRange * t;
    const phoneBase = phoneCurrent + phoneRange * t;

    const emailJitter = randomBetween(-jitterRangeEmail, jitterRangeEmail);
    const phoneJitter = randomBetween(-jitterRangePhone, jitterRangePhone);

    const emailValue = Math.max(
      0,
      Math.min(emailMax, Math.round(emailBase + emailJitter)),
    );
    const phoneValue = Math.max(
      0,
      Math.min(phoneMax, Math.round(phoneBase + phoneJitter)),
    );

    data.push({
      date: d.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "2-digit",
      }),
      email: emailValue,
      phone: phoneValue,
    });
  }

  // Ensure last point matches the real current totals (so the chart ends at the true values)
  if (data.length > 0) {
    data[data.length - 1].email = emailCurrent;
    data[data.length - 1].phone = phoneCurrent;
  }

  // Pad missing days (future) with the earliest known values to keep 10 points
  while (data.length < 10) {
    const firstDate = new Date(data[0]?.date || today);
    firstDate.setDate(firstDate.getDate() - 1);

    data.unshift({
      date: firstDate.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "2-digit",
      }),
      email: data[0]?.email ?? emailCurrent,
      phone: data[0]?.phone ?? phoneCurrent,
    });
  }

  return data;
};

export default function UsageChart({
  selectedDate,
  planName,
  emailCredits = { current: 0, max: 0 },
  phoneCredits = { current: 0, max: 0 },
}) {
  const totalCredits =
    (emailCredits.current || 0) + (phoneCredits.current || 0);
  const maxCredits = (emailCredits.max || 0) + (phoneCredits.max || 0);

  const chartData = useMemo(
    () =>
      generateCreditSeries(
        selectedDate,
        emailCredits.current || 0,
        emailCredits.max || 0,
        phoneCredits.current || 0,
        phoneCredits.max || 0,
      ),
    [
      selectedDate,
      emailCredits.current,
      emailCredits.max,
      phoneCredits.current,
      phoneCredits.max,
    ],
  );

  // 🔥 auto stats
  const total = totalCredits;
  const todayEmail = chartData[chartData.length - 1]?.email ?? 0;
  const todayPhone = chartData[chartData.length - 1]?.phone ?? 0;
  const yesterdayEmail = chartData[chartData.length - 2]?.email ?? 0;
  const yesterdayPhone = chartData[chartData.length - 2]?.phone ?? 0;
  const avg = Math.round(total / chartData.length);
  const peak = Math.max(
    ...chartData.map((d) => (d.email || 0) + (d.phone || 0)),
  );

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
              Today
            </span>
            <span className="text-sm font-bold text-gray-900">
              {todayEmail.toLocaleString()} / {todayPhone.toLocaleString()}
            </span>
          </div>
          <div className="flex items-center justify-end gap-3">
            <span className="text-[11px] font-medium text-gray-400 uppercase tracking-tight">
              Yesterday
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
