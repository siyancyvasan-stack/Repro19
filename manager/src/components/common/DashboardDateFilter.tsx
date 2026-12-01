import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarDays } from 'lucide-react';

export type DashboardRange = { key: string; label: string; from: string; to: string; query: string };

const startOfDay = (date: Date) => { const value = new Date(date); value.setHours(0, 0, 0, 0); return value; };
const endOfDay = (date: Date) => { const value = new Date(date); value.setHours(23, 59, 59, 999); return value; };
const inputDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export const resolveDashboardRange = (key: string, customFrom?: string, customTo?: string, selectedDate?: string): DashboardRange | null => {
  const now = new Date(); let from = startOfDay(now); let to = now; let label = 'Today';
  if (key === 'yesterday') { from.setDate(from.getDate() - 1); to = endOfDay(from); label = 'Yesterday'; }
  if (key === 'last7') { from.setDate(from.getDate() - 6); label = 'Last 7 Days'; }
  if (key === 'last30') { from.setDate(from.getDate() - 29); label = 'Last 30 Days'; }
  if (key === 'thisMonth') { from = new Date(now.getFullYear(), now.getMonth(), 1); label = 'This Month'; }
  if (key === 'lastMonth') { from = new Date(now.getFullYear(), now.getMonth() - 1, 1); to = endOfDay(new Date(now.getFullYear(), now.getMonth(), 0)); label = 'Last Month'; }
  if (key === 'selectedDate') {
    if (!selectedDate) return null;
    const date = new Date(`${selectedDate}T00:00:00`);
    if (Number.isNaN(date.getTime()) || date > endOfDay(now)) return null;
    from = startOfDay(date); to = endOfDay(date);
    label = new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'long', day: 'numeric' }).format(date);
  }
  if (key === 'custom') {
    if (!customFrom || !customTo) return null;
    from = startOfDay(new Date(`${customFrom}T00:00:00`)); to = endOfDay(new Date(`${customTo}T00:00:00`)); label = 'Custom Range';
    if (from > to) return null;
  }
  const query = new URLSearchParams({ from: from.toISOString(), to: to.toISOString() }).toString();
  return { key, label, from: from.toISOString(), to: to.toISOString(), query };
};

export const DashboardDateFilter = ({ onChange }: { onChange: (range: DashboardRange) => void }) => {
  const [params, setParams] = useSearchParams();
  const initialKey = params.get('range') ?? 'today';
  const [value, setValue] = useState(initialKey);
  const [from, setFrom] = useState(params.get('fromDate') ?? '');
  const [to, setTo] = useState(params.get('toDate') ?? '');
  const [selectedDate, setSelectedDate] = useState(params.get('date') ?? inputDate(new Date()));
  const [error, setError] = useState('');

  const apply = (key: string, customFrom = from, customTo = to, date = selectedDate) => {
    setValue(key);
    const range = resolveDashboardRange(key, customFrom, customTo, date);
    if (!range) { setError('Choose a valid start and end date.'); return; }
    setError('');
    const next = new URLSearchParams(params); next.set('range', key);
    if (key === 'custom') { next.set('fromDate', customFrom); next.set('toDate', customTo); }
    else { next.delete('fromDate'); next.delete('toDate'); }
    if (key === 'selectedDate') next.set('date', date);
    else next.delete('date');
    if (key === 'today') setSelectedDate(inputDate(new Date()));
    setParams(next, { replace: true }); onChange(range);
  };

  useEffect(() => { const range = resolveDashboardRange(initialKey, from, to, selectedDate) ?? resolveDashboardRange('today')!; onChange(range); }, []);

  return (
    <div
      className="inline-flex items-center rounded-xl border border-slate-200/90 bg-white shadow-xs divide-x divide-slate-200/80 shrink-0 h-10 overflow-hidden"
      role="group"
      aria-label="Dashboard date range"
    >
      <label className="sr-only" htmlFor="dashboard-range">
        Dashboard date range
      </label>
      <select
        id="dashboard-range"
        value={value}
        onChange={(event) => apply(event.target.value)}
        className="h-full border-0 bg-transparent px-3 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-50/70 transition focus:outline-none cursor-pointer"
      >
        <option value="today">Today</option>
        <option value="selectedDate">Selected Date</option>
        <option value="yesterday">Yesterday</option>
        <option value="last7">Last 7 Days</option>
        <option value="last30">Last 30 Days</option>
        <option value="thisMonth">This Month</option>
        <option value="lastMonth">Last Month</option>
        <option value="custom">Custom Range</option>
      </select>
      <label
        className="relative flex h-full items-center"
        title="Choose a dashboard date"
      >
        <span className="sr-only">Choose dashboard date</span>
        <CalendarDays
          aria-hidden="true"
          className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-indigo-600"
        />
        <input
          aria-label="Dashboard date"
          type="date"
          value={selectedDate}
          max={inputDate(new Date())}
          onChange={(event) => {
            const date = event.target.value;
            setSelectedDate(date);
            if (date) apply("selectedDate", from, to, date);
          }}
          className="h-full border-0 bg-transparent py-1 pl-8 pr-2.5 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-50/70 transition focus:outline-none cursor-pointer"
        />
      </label>
      {value === "custom" && (
        <div className="flex items-center divide-x divide-slate-200/80 h-full">
          <input
            aria-label="Start date"
            type="date"
            value={from}
            max={to || inputDate(new Date())}
            onChange={(e) => setFrom(e.target.value)}
            className="h-full border-0 bg-transparent px-2.5 text-xs sm:text-sm font-medium focus:outline-none"
          />
          <input
            aria-label="End date"
            type="date"
            value={to}
            min={from}
            max={inputDate(new Date())}
            onChange={(e) => setTo(e.target.value)}
            className="h-full border-0 bg-transparent px-2.5 text-xs sm:text-sm font-medium focus:outline-none"
          />
          <button
            type="button"
            onClick={() => apply("custom")}
            className="h-full bg-indigo-600 px-3 text-xs sm:text-sm font-bold text-white hover:bg-indigo-700 transition"
          >
            Apply
          </button>
        </div>
      )}
      {error && (
        <span role="alert" className="px-2 text-xs font-semibold text-rose-700">
          {error}
        </span>
      )}
    </div>
  );
};
