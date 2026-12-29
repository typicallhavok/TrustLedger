"use client";

import { Check, Copy, Download, Eye, ShieldAlert, ShieldCheck } from "lucide-react";
import { useState, type ReactNode } from "react";
import toast from "react-hot-toast";
import { Badge, Drawer, Field } from "@/components/ui";
import { openEvidence, verifyEvidence, type Item } from "@/lib/evidence";
import { errorText, size, when } from "@/lib/format";
import { log, type Activity, type Session } from "@/lib/store";

function Hash({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      title="Copy"
      className="flex items-start gap-2 text-left font-mono text-xs break-all hover:text-brand"
      onClick={async () => {
        await navigator.clipboard.writeText(value);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
    >
      {value}
      {copied ? <Check size={13} className="shrink-0" /> : <Copy size={13} className="shrink-0 text-muted" />}
    </button>
  );
}

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="grid grid-cols-[7.5rem_1fr] gap-3 py-2.5 text-sm">
    <dt className="text-muted">{label}</dt>
    <dd className="min-w-0">{children}</dd>
  </div>
);

export function RecordDrawer({ item, items, session, onSelect, onClose }: {
  item: Item;
  items: Item[];
  session: Session;
  onSelect: (item: Item) => void;
  onClose: () => void;
}) {
  const { record } = item;
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [intact, setIntact] = useState<boolean | null>(null);

  async function run(action: Activity["action"], task: () => Promise<boolean | void>) {
    const entry = { user: session.email, action, target: item.name, caseId: record!.caseId };
    setBusy(true);
    try {
      const ok = (await task()) !== false;
      log({ ...entry, ok, detail: ok ? undefined : "Fingerprint does not match the ledger" });
    } catch (error) {
      log({ ...entry, ok: false, detail: errorText(error) });
      toast.error(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  const verify = () =>
    run("verified", async () => {
      const ok = await verifyEvidence(record!, password);
      setIntact(ok);
      return ok;
    });

  const view = () => {
    // Opened before the await so the browser doesn't treat it as a pop-up
    const tab = window.open("", "_blank");
    if (!tab) return toast.error("Allow pop-ups to view files");
    return run("viewed", async () => {
      try {
        const file = await openEvidence(record!, password);
        const inline = /^(image|video|audio)\/(?!svg)|^application\/pdf|^text\/plain/.test(file.type);
        // Other types could run scripts in our origin, so they are shown as plain text
        const url = URL.createObjectURL(inline ? file : new Blob([file], { type: "text/plain" }));
        tab.location.href = url;
      } catch (error) {
        tab.close();
        throw error;
      }
    });
  };

  const download = () =>
    run("downloaded", async () => {
      const url = URL.createObjectURL(await openEvidence(record!, password));
      const link = Object.assign(document.createElement("a"), { href: url, download: item.name });
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

  const previous = items.find((i) => i.cid === record?.previousCid);
  const locked = record?.passwordProtected && !password;
  const placed = record && (record.location.latitude || record.location.longitude);

  return (
    <Drawer title="Custody record" onClose={onClose}>
      <p className="font-medium break-all">{item.name}</p>
      <div className="mt-2 flex gap-2">
        {record ? <Badge tone="good">On ledger</Badge> : <Badge tone="bad">Not on ledger</Badge>}
        {record?.passwordProtected && <Badge tone="warn">Encrypted</Badge>}
      </div>

      {!record ? (
        <p className="mt-5 text-sm text-muted">
          This file is in storage but has no ledger record, so its integrity can&apos;t be proven.
        </p>
      ) : (
        <>
          {intact !== null && (
            <div
              role="status"
              className={`mt-5 flex gap-3 rounded-lg p-4 text-sm ${intact ? "bg-brand-soft text-brand-dark" : "bg-bad-soft text-bad"}`}
            >
              {intact ? <ShieldCheck className="shrink-0" /> : <ShieldAlert className="shrink-0" />}
              <div>
                <p className="font-semibold">{intact ? "Integrity verified" : "Integrity check failed"}</p>
                <p>
                  {intact
                    ? "The stored file matches the fingerprint on the ledger."
                    : "The stored file differs from the fingerprint on the ledger."}
                </p>
              </div>
            </div>
          )}

          <div className="mt-5 space-y-2">
            {record.passwordProtected && (
              <Field label="File password">
                <input type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} />
              </Field>
            )}
            <button className="btn btn-primary w-full" disabled={busy || locked} onClick={verify}>
              <ShieldCheck size={16} /> Verify integrity
            </button>
            <div className="grid auto-cols-fr grid-flow-col gap-2">
              <button className="btn" disabled={busy || locked} onClick={view}>
                <Eye size={15} /> View
              </button>
              {session.isAdmin && (
                <button className="btn" disabled={busy || locked} onClick={download}>
                  <Download size={15} /> Download
                </button>
              )}
            </div>
          </div>

          <dl className="mt-6 divide-y divide-line border-t border-line">
            {record.description && <Row label="Description">{record.description}</Row>}
            <Row label="Collected by">{record.collectedBy}</Row>
            <Row label="Collected">{when(record.collectionTimestamp * 1000)}</Row>
            {record.recordedAt && <Row label="Recorded">{when(record.recordedAt * 1000)}</Row>}
            <Row label="Location">
              {placed ? (
                <a
                  className="text-brand underline"
                  target="_blank"
                  rel="noreferrer"
                  href={`https://www.openstreetmap.org/?mlat=${record.location.latitude}&mlon=${record.location.longitude}&zoom=16`}
                >
                  {record.location.latitude.toFixed(5)}, {record.location.longitude.toFixed(5)}
                </a>
              ) : (
                "Not captured"
              )}
            </Row>
            <Row label="Size">{size(record.fileSize)}</Row>
            <Row label="SHA-256">
              <Hash value={record.checksum} />
            </Row>
            <Row label="IPFS CID">
              <Hash value={record.cid} />
            </Row>
            {record.txId && (
              <Row label="Transaction">
                <Hash value={record.txId} />
              </Row>
            )}
            {previous && (
              <Row label="Replaces">
                <button
                  className="text-brand underline"
                  onClick={() => {
                    setIntact(null);
                    setPassword("");
                    onSelect(previous);
                  }}
                >
                  Earlier version
                </button>
              </Row>
            )}
          </dl>
        </>
      )}
    </Drawer>
  );
}
