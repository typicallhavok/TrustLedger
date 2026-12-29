"use client";

import { ArrowLeft, File, FileText, Film, Image as ImageIcon, Lock, Plus, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { AddEvidence } from "@/components/add-evidence";
import { RecordDrawer } from "@/components/record-drawer";
import { useSession } from "@/components/shell";
import { Badge, Empty } from "@/components/ui";
import { listEvidence, type Item } from "@/lib/evidence";
import { errorText, short, size, when } from "@/lib/format";
import { getCase, setCaseStatus, type Case } from "@/lib/store";

function icon(type = "") {
  if (type.startsWith("image/")) return ImageIcon;
  if (type.startsWith("video/")) return Film;
  if (type.startsWith("text/") || type === "application/pdf") return FileText;
  return File;
}

export default function CasePage() {
  const { id } = useParams<{ id: string }>();
  const session = useSession();
  const [record, setRecord] = useState<Case | null>();
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<Item | null>(null);
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    setItems(null);
    setError("");
    try {
      setItems(await listEvidence(id));
    } catch (e) {
      setError(errorText(e));
      setItems([]);
    }
  }, [id]);

  const closeAdd = useCallback(() => setAdding(false), []);
  const closeRecord = useCallback(() => setSelected(null), []);

  useEffect(() => {
    const found = getCase(id) ?? null;
    setRecord(found);
    if (found) load();
  }, [id, load]);

  if (record === undefined) return null;
  if (record === null)
    return (
      <Empty icon={<File size={22} />} title="Case not found">
        <Link href="/" className="text-brand underline">
          Back to cases
        </Link>
      </Empty>
    );

  const open = record.status === "open";

  return (
    <>
      <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft size={14} /> Cases
      </Link>

      <header className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">{record.title}</h1>
            <Badge tone={open ? "good" : "plain"}>{record.status}</Badge>
          </div>
          <p className="mt-1 text-sm text-muted">
            <span className="font-mono">{record.id}</span> · {record.type} · opened {when(record.dateCreated)} by{" "}
            {record.createdBy}
          </p>
          {record.description && <p className="mt-3 max-w-2xl text-sm">{record.description}</p>}
        </div>
        <div className="flex gap-2">
          {session.isAdmin && (
            <button
              className="btn"
              onClick={() => {
                setCaseStatus(id, open ? "closed" : "open", session.email);
                setRecord(getCase(id));
              }}
            >
              {open ? "Close case" : "Reopen case"}
            </button>
          )}
          {open && (
            <button className="btn btn-primary" onClick={() => setAdding(true)}>
              <Plus size={16} /> Add evidence
            </button>
          )}
        </div>
      </header>

      <div className="mt-8 flex items-center justify-between">
        <h2 className="font-semibold">Evidence</h2>
        <button className="btn" onClick={load} disabled={!items}>
          <RefreshCw size={14} className={items ? "" : "animate-spin"} /> Refresh
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-3 rounded-lg bg-bad-soft px-4 py-3 text-sm text-bad">
          Couldn&apos;t load evidence: {error}
        </p>
      )}

      <div className="card mt-3 overflow-x-auto">
        {!items ? (
          <p className="px-4 py-12 text-center text-sm text-muted">Loading…</p>
        ) : items.length === 0 ? (
          <Empty icon={<FileText size={22} />} title="No evidence yet">
            {open ? "Add a file, photo or video." : "Reopen the case to add evidence."}
          </Empty>
        ) : (
          <table className="w-full min-w-160">
            <thead className="border-b border-line">
              <tr>
                <th className="th">File</th>
                <th className="th">Collected</th>
                <th className="th">CID</th>
                <th className="th">Ledger</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((item) => {
                const Icon = icon(item.record?.fileType);
                return (
                  <tr key={item.cid} className="relative hover:bg-paper/60">
                    <td className="td">
                      <div className="flex items-center gap-3">
                        <Icon size={18} className="shrink-0 text-muted" />
                        <div>
                          <button className="text-left font-medium break-all after:absolute after:inset-0" onClick={() => setSelected(item)}>
                            {item.name}
                          </button>
                          <p className="flex items-center gap-1 text-xs text-muted">
                            {size(item.record?.fileSize ?? item.size)}
                            {item.record?.passwordProtected && <Lock size={11} aria-label="Encrypted" />}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="td text-muted">
                      {item.record ? when(item.record.collectionTimestamp * 1000) : "–"}
                    </td>
                    <td className="td font-mono text-xs text-muted">{short(item.cid)}</td>
                    <td className="td">
                      {item.record ? <Badge tone="good">Recorded</Badge> : <Badge tone="bad">Missing</Badge>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {adding && (
        <AddEvidence
          caseId={id}
          user={session.email}
          onClose={closeAdd}
          onAdded={() => {
            setAdding(false);
            load();
          }}
        />
      )}
      {selected && items && (
        <RecordDrawer
          key={selected.cid}
          item={selected}
          items={items}
          session={session}
          onSelect={setSelected}
          onClose={closeRecord}
        />
      )}
    </>
  );
}
