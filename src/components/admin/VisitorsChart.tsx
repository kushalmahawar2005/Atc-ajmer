"use client";

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { DayPoint } from "@/lib/admin/visitors";

/** 30-day visitors (filled) and page views (line) for the dashboard. */
export default function VisitorsChart({ data }: { data: DayPoint[] }) {
  return (
    <div style={{ width: "100%", height: 260 }}>
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id="visitorsFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#075f7f" stopOpacity={0.28} />
              <stop offset="100%" stopColor="#075f7f" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={24} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={false} width={40} />
          <Tooltip
            contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 }}
            formatter={(value, name) => [value, name === "visitors" ? "Visitors" : "Page views"]}
          />
          <Area type="monotone" dataKey="views" stroke="#94a3b8" strokeWidth={1.5} fill="none" />
          <Area type="monotone" dataKey="visitors" stroke="#075f7f" strokeWidth={2} fill="url(#visitorsFill)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
