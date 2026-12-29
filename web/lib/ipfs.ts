// Minimal Kubo RPC client, reached through /api/ipfs. Case folders live in MFS.

async function rpc(command: string, args: string[], options: Record<string, string> = {}, body?: FormData) {
  const query = new URLSearchParams(options);
  args.forEach((arg) => query.append("arg", arg));

  const response = await fetch(`/api/ipfs/${command}?${query}`, { method: "POST", body });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.Message ?? `IPFS error ${response.status}`);
  }
  return response;
}

export async function add(data: Blob): Promise<string> {
  const form = new FormData();
  form.append("file", data);
  const response = await rpc("add", [], { "cid-version": "1", pin: "true" }, form);
  return (await response.json()).Hash;
}

const folder = (caseId: string) => `/cases/${caseId}`;
const entryName = (cid: string, name: string) => `${cid}~${name.replace(/[/\\]/g, "_")}`;

// Drains the empty reply so the browser doesn't report the request as aborted
async function ensureFolder(caseId: string) {
  await (await rpc("files/mkdir", [folder(caseId)], { parents: "true" })).text();
}

export async function link(caseId: string, cid: string, name: string) {
  await ensureFolder(caseId);
  await (await rpc("files/cp", [`/ipfs/${cid}`, `${folder(caseId)}/${entryName(cid, name)}`])).text();
}

export async function list(caseId: string): Promise<{ cid: string; name: string; size: number }[]> {
  await ensureFolder(caseId);
  const response = await rpc("files/ls", [folder(caseId)], { long: "true" });
  const body: { Entries: { Name: string; Size: number }[] | null } = await response.json();
  return (body.Entries ?? []).map(({ Name, Size }) => {
    const split = Name.indexOf("~");
    return { cid: Name.slice(0, split), name: Name.slice(split + 1), size: Size };
  });
}

export async function read(caseId: string, cid: string, name: string): Promise<Uint8Array<ArrayBuffer>> {
  const response = await rpc("files/read", [`${folder(caseId)}/${entryName(cid, name)}`]);
  return new Uint8Array(await response.arrayBuffer());
}
