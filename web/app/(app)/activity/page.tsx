"use client";

import { Activity as ActivityIcon, Download, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useSession } from "@/components/shell";
import { Badge, Empty } from "@/components/ui";
import { when } from "@/lib/format";
import { clearActivity, getActivity, type Activity } from "@/lib/store";

export default function ActivityPage() {
  const session = useSession();
  const [entries, setEntries] = useState<Activity[]>([]);
  const [user, setUser] = useState("");
  const [action, setAction] = useState("");

  useEffect(() => setEntries(getActivity()), []);

  if (!session.isAdmin) return <Empty icon={<ActivityIcon size={22} />} title="Administrators only" />;

  const shown = entries.filter((e) => (!user || e.user === user) && (!action || e.action === action));
  const options = (values: string[]) =>
    [...new Set(values)].sort().map((value) => <option key={value}>{value}</option>);

  function exportJson() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(shown, null, 2)], { type: "application/json" }));
    Object.assign(document.createElement("a"), { href: url, download: "activity.json" }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Activity</h1>
          <p className="mt-1 text-sm text-muted">Access log kept in this browser. The ledger holds the custody record.</p>
        </div>
        <div className="flex gap-2">
          <button className="btn" onClick={exportJson} disabled={!shown.length}>
            <Download size={15} /> Export
          </button>
          <button
            className="btn"
            disabled={!entries.length}
            onClick={() => {
              if (!confirm("Clear the activity log in this browser?")) return;
              clearActivity();
              setEntries([]);
            }}
          >
            <Trash2 size={15} /> Clear
          </button>
        </div>
      </header>

      <div className="mt-6 flex flex-wrap gap-3">
        <select className="input w-auto" aria-label="Filter by user" value={user} onChange={(e) => setUser(e.target.value)}>
          <option value="">All users</option>
          {options(entries.map((e) => e.user))}
        </select>
        <select className="input w-auto" aria-label="Filter by action" value={action} onChange={(e) => setAction(e.target.value)}>
          <option value="">All actions</option>
          {options(entries.map((e) => e.action))}
        </select>
      </div>

      <div className="card mt-4 overflow-x-auto">
        {!shown.length ? (
          <Empty icon={<ActivityIcon size={22} />} title="Nothing logged yet" />
        ) : (
          <table className="w-full min-w-160">
            <thead className="border-b border-line">
              <tr>
                <th className="th">When</th>
                <th className="th">User</th>
                <th className="th">Action</th>
                <th className="th">Target</th>
                <th className="th">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {shown.map((e, i) => (
                <tr key={i}>
                  <td className="td whitespace-nowrap text-muted">{when(e.at)}</td>
                  <td className="td">{e.user}</td>
                  <td className="td whitespace-nowrap">{e.action}</td>
                  <td className="td">
                    <p className="min-w-40 wrap-anywhere">{e.target}</p>
                    <Link href={`/cases/${e.caseId}`} className="whitespace-nowrap font-mono text-xs text-muted hover:text-brand">
                      {e.caseId}
                    </Link>
                  </td>
                  <td className="td">
                    <Badge tone={e.ok ? "good" : "bad"}>{e.ok ? "ok" : "failed"}</Badge>
                    {e.detail && <p className="mt-1 max-w-56 text-xs text-muted">{e.detail}</p>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
