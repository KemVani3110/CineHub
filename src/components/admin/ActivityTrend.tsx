"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export type ActivityDay = { date: string; users: number; admins: number };

const series = {
  users: { label: "User events", color: "var(--color-teal-300)" },
  admins: { label: "Admin actions", color: "var(--color-indigo-300)" },
};

function dayLabel(date: string) {
  return date.slice(5).replace("-", "/");
}

export function ActivityTrend({ items }: { items: ActivityDay[] }) {
  return (
    <div className="min-w-0 space-y-3">
      <div className="flex flex-wrap gap-4 text-xs text-slate-300">
        {Object.values(series).map(({ label, color }) => (
          <span key={label}>
            <span aria-hidden="true" className="mr-1.5 inline-block size-2 rounded-full" style={{ background: color }} />
            {label}
          </span>
        ))}
      </div>
      {/* EvilCharts line chart composition, using CineHub's colors and sizing. */}
      <ResponsiveContainer width="100%" height={176} minWidth={0}>
        <LineChart data={items} margin={{ top: 8, right: 12, bottom: 0, left: 0 }} accessibilityLayer aria-label="Daily user events and admin actions">
          <CartesianGrid vertical={false} stroke="var(--color-slate-800)" />
          <XAxis dataKey="date" tickFormatter={dayLabel} minTickGap={18} tickMargin={9} tickLine={false} axisLine={false} tick={{ fill: "var(--color-slate-400)", fontSize: 11 }} />
          <YAxis allowDecimals={false} width={36} tickLine={false} axisLine={false} tick={{ fill: "var(--color-slate-400)", fontSize: 11 }} />
          <Tooltip
            labelFormatter={(date) => String(date)}
            cursor={{ stroke: "var(--color-slate-600)" }}
            isAnimationActive={false}
            contentStyle={{ background: "var(--color-slate-950)", border: "1px solid var(--color-slate-700)", borderRadius: 8, fontSize: 12 }}
            labelStyle={{ color: "var(--color-slate-100)" }}
          />
          {Object.entries(series).map(([key, { label, color }]) => (
            <Line key={key} dataKey={key} name={label} stroke={color} strokeWidth={2} dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
          ))}
        </LineChart>
      </ResponsiveContainer>
      <table className="sr-only">
        <caption>Daily activity in Vietnam time</caption>
        <thead>
          <tr><th scope="col">Date</th><th scope="col">User events</th><th scope="col">Admin actions</th></tr>
        </thead>
        <tbody>
          {items.map(({ date, users, admins }) => (
            <tr key={date}><th scope="row">{date}</th><td>{users}</td><td>{admins}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
