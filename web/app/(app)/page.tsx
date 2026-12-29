"use client";

import { FolderPlus, Plus, Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useSession } from "@/components/shell";
import { Badge, Drawer, Empty, Field } from "@/components/ui";
import { day } from "@/lib/format";
import * as ipfs from "@/lib/ipfs";
import { createCase, getCases, type Case } from "@/lib/store";

const filters = ["all", "open", "closed"] as const;

export default function CasesPage() {
  const router = useRouter();
  const session = useSession();
  const [cases, setCases] = useState<Case[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof filters)[number]>("all");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const stored = getCases();
    setCases(stored);
    stored.forEach(async ({ id }) => {
      const files = await ipfs.list(id).catch(() => null);
      if (files) setCounts((current) => ({ ...current, [id]: files.length }));
    });
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const get = (name: string) => String(form.get(name)).trim();
    const created = createCase(
      { title: get("title"), type: get("type"), description: get("description") },
      session.email,
    );
    router.push(`/cases/${created.id}`);
  }

  const needle = query.toLowerCase();
  const shown = cases.filter(
    (c) =>
      (filter === "all" || c.status === filter) &&
      [c.title, c.id, c.type].some((value) => value.toLowerCase().includes(needle)),
  );
  const open = cases.filter((c) => c.status === "open").length;
  const items = Object.values(counts).reduce((total, n) => total + n, 0);

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Cases</h1>
          <p className="mt-1 text-sm text-muted">
            {open} open · {cases.length - open} closed · {items} evidence {items === 1 ? "item" : "items"}
          </p>
        </div>
        {session.isAdmin && (
          <button className="btn btn-primary" onClick={() => setCreating(true)}>
            <Plus size={16} /> New case
          </button>
        )}
      </header>

      <div className="mt-6 flex flex-wrap gap-3">
        <div className="relative min-w-56 flex-1">
          <Search size={16} className="absolute left-3 top-2.5 text-muted" />
          <input
            className="input pl-9"
            placeholder="Search by title, ID or type"
            aria-label="Search cases"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="flex rounded-lg border border-line bg-surface p-0.5">
          {filters.map((value) => (
            <button
              key={value}
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
              className={`rounded-md px-3 text-sm capitalize ${filter === value ? "bg-brand-soft text-brand-dark" : "text-muted"}`}
            >
              {value}
            </button>
          ))}
        </div>
      </div>

      <div className="card mt-4 overflow-x-auto">
        {shown.length === 0 ? (
          <Empty icon={<FolderPlus size={22} />} title={cases.length ? "No matching cases" : "No cases yet"}>
            {!cases.length &&
              (session.isAdmin ? "Create the first case to start collecting evidence." : "An administrator opens cases.")}
          </Empty>
        ) : (
          <table className="w-full min-w-160">
            <thead className="border-b border-line">
              <tr>
                <th className="th">Case</th>
                <th className="th">Type</th>
                <th className="th">Opened</th>
                <th className="th">Evidence</th>
                <th className="th">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {shown.map((c) => (
                <tr key={c.id} className="relative hover:bg-paper/60">
                  <td className="td">
                    {/* stretched link: the whole row is clickable */}
                    <Link href={`/cases/${c.id}`} className="font-medium after:absolute after:inset-0">
                      {c.title}
                    </Link>
                    <p className="font-mono text-xs text-muted">{c.id}</p>
                  </td>
                  <td className="td">{c.type}</td>
                  <td className="td text-muted">{day(c.dateCreated)}</td>
                  <td className="td tabular-nums">{counts[c.id] ?? "–"}</td>
                  <td className="td">
                    <Badge tone={c.status === "open" ? "good" : "plain"}>{c.status}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {creating && (
        <Drawer title="New case" onClose={() => setCreating(false)}>
          <form onSubmit={submit} className="space-y-4">
            <Field label="Title">
              <input name="title" required pattern=".*\S.*" autoFocus className="input" />
            </Field>
            <Field label="Type">
              <input name="type" required pattern=".*\S.*" list="case-types" placeholder="Fraud, theft…" className="input" />
              <datalist id="case-types">
                {["Fraud", "Theft", "Assault", "Cybercrime", "Homicide"].map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </Field>
            <Field label="Description">
              <textarea name="description" rows={4} className="input" />
            </Field>
            <button className="btn btn-primary w-full">Create case</button>
          </form>
        </Drawer>
      )}
    </>
  );
}
