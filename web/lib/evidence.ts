// Ties IPFS (the bytes) to the ledger (the proof)
import { decrypt, encrypt, sha256 } from "./crypto";
import * as ipfs from "./ipfs";

export type EvidenceRecord = {
  cid: string;
  name: string;
  description: string;
  caseId: string;
  collectedBy: string;
  collectionTimestamp: number;
  location: { latitude: number; longitude: number };
  fileSize: number;
  fileType: string;
  checksum: string;
  passwordProtected: boolean;
  previousCid?: string;
  recordedAt?: number;
  txId?: string;
};

export type Item = { cid: string; name: string; size: number; record: EvidenceRecord | null };

export async function getRecord(cid: string): Promise<EvidenceRecord | null> {
  const response = await fetch(`/api/ledger/evidence/${cid}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error((await response.json().catch(() => null))?.error ?? "Ledger unreachable");
  return response.json();
}

export async function listEvidence(caseId: string): Promise<Item[]> {
  const files = await ipfs.list(caseId);
  return Promise.all(files.map(async (file) => ({ ...file, record: await getRecord(file.cid) })));
}

export type NewEvidence = {
  file: File;
  caseId: string;
  collectedBy: string;
  description: string;
  collectedAt: Date;
  location: { latitude: number; longitude: number };
  password: string;
};

export async function addEvidence(input: NewEvidence, onStep: (step: string) => void): Promise<string> {
  const { file, caseId, password } = input;

  onStep("Fingerprinting");
  const original = await file.arrayBuffer();
  const checksum = await sha256(original);

  if (password) onStep("Encrypting");
  const stored = password ? new Blob([await encrypt(original, password)]) : file;

  onStep("Storing on IPFS");
  const cid = await ipfs.add(stored);

  onStep("Recording on the ledger");
  const record: EvidenceRecord = {
    cid,
    name: file.name,
    description: input.description,
    caseId,
    collectedBy: input.collectedBy,
    collectionTimestamp: Math.floor(input.collectedAt.getTime() / 1000),
    location: input.location,
    fileSize: file.size,
    fileType: file.type || "application/octet-stream",
    checksum,
    passwordProtected: Boolean(password),
  };
  const response = await fetch("/api/ledger/evidence", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(record),
  });

  if (response.status === 409) {
    // Already on the ledger: fine only if an earlier attempt for this case never got listed
    const existing = await getRecord(cid);
    if (existing?.caseId !== caseId) {
      throw new Error(`This exact file is already recorded under ${existing?.caseId ?? "another case"}`);
    }
    if ((await ipfs.list(caseId)).some((f) => f.cid === cid)) {
      throw new Error("This exact file is already in this case");
    }
  } else if (!response.ok) {
    throw new Error((await response.json().catch(() => null))?.error ?? "The ledger rejected the record");
  }

  await ipfs.link(caseId, cid, file.name);
  return cid;
}

/** Fetches a file from IPFS and decrypts it if needed */
export async function openEvidence(record: EvidenceRecord, password: string): Promise<Blob> {
  const stored = await ipfs.read(record.caseId, record.cid, record.name);
  const data = record.passwordProtected ? await decrypt(stored, password) : stored;
  return new Blob([data], { type: record.fileType });
}

/** Re-hashes the stored file and compares it with the fingerprint on the ledger */
export async function verifyEvidence(record: EvidenceRecord, password: string): Promise<boolean> {
  const file = await openEvidence(record, password);
  return (await sha256(await file.arrayBuffer())) === record.checksum;
}
