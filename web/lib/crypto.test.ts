import assert from "node:assert/strict";
import { test } from "node:test";
import { decrypt, encrypt, sha256 } from "./crypto.ts";

const bytes = (s: string) => new TextEncoder().encode(s);

test("sha256 returns hex", async () => {
  assert.equal(
    await sha256(bytes("abc")),
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );
});

test("decrypt restores what encrypt sealed", async () => {
  const sealed = await encrypt(bytes("chain of custody"), "hunter2");
  assert.equal(new TextDecoder().decode(await decrypt(sealed, "hunter2")), "chain of custody");
});

test("a wrong password is rejected", async () => {
  const sealed = await encrypt(bytes("secret"), "right");
  await assert.rejects(decrypt(sealed, "wrong"), /Wrong password/);
});
