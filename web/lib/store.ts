// Demo-grade state kept in the browser: accounts, cases and the activity log.
// Evidence itself lives on IPFS and the ledger.
import { sha256 } from "./crypto";

export type Session = { email: string; isAdmin: boolean };

export type Case = {
  id: string;
  title: string;
  type: string;
  description: string;
  status: "open" | "closed";
  createdBy: string;
  dateCreated: string;
};

export type Activity = {
  at: string;
  user: string;
  action: "added" | "viewed" | "downloaded" | "verified" | "case opened" | "case closed" | "case reopened";
  target: string;
  caseId: string;
  ok: boolean;
  detail?: string;
};

type Account = { email: string; hash: string };

const ADMIN_PIN = process.env.NEXT_PUBLIC_ADMIN_PIN ?? "adminAlpha";

function load<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "") as T;
  } catch {
    return fallback;
  }
}

const save = (key: string, value: unknown) => localStorage.setItem(key, JSON.stringify(value));

const hashPassword = (email: string, password: string) =>
  sha256(new TextEncoder().encode(`${email}:${password}`));

export async function register(email: string, password: string) {
  const accounts = load<Account[]>("tl.accounts", []);
  if (accounts.some((a) => a.email === email)) throw new Error("That account already exists");
  save("tl.accounts", [...accounts, { email, hash: await hashPassword(email, password) }]);
}

export async function signIn(email: string, password: string, pin: string) {
  const hash = await hashPassword(email, password);
  const found = load<Account[]>("tl.accounts", []).find((a) => a.email === email && a.hash === hash);
  if (!found) throw new Error("Wrong email or password");
  if (pin && pin !== ADMIN_PIN) throw new Error("Wrong admin PIN");
  save("tl.session", { email, isAdmin: pin === ADMIN_PIN });
}

export const getSession = () => load<Session | null>("tl.session", null);
export const signOut = () => localStorage.removeItem("tl.session");

export const getCases = () => load<Case[]>("tl.cases", []);
export const getCase = (id: string) => getCases().find((c) => c.id === id);

export function createCase(input: Pick<Case, "title" | "type" | "description">, user: string): Case {
  const created: Case = {
    ...input,
    id: `CASE-${Date.now().toString().slice(-6)}`,
    status: "open",
    createdBy: user,
    dateCreated: new Date().toISOString(),
  };
  save("tl.cases", [created, ...getCases()]);
  log({ user, action: "case opened", target: created.title, caseId: created.id, ok: true });
  return created;
}

export function setCaseStatus(id: string, status: Case["status"], user: string) {
  save("tl.cases", getCases().map((c) => (c.id === id ? { ...c, status } : c)));
  const action = status === "closed" ? "case closed" : "case reopened";
  log({ user, action, target: getCase(id)?.title ?? id, caseId: id, ok: true });
}

export const getActivity = () => load<Activity[]>("tl.activity", []);
export const clearActivity = () => localStorage.removeItem("tl.activity");

export function log(entry: Omit<Activity, "at">) {
  save("tl.activity", [{ ...entry, at: new Date().toISOString() }, ...getActivity()].slice(0, 500));
}
