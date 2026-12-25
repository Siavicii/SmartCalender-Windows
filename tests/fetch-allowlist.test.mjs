// Electron fetch allowlist tests.
// Run from the repo root with: node --test tests/fetch-allowlist.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const src = fs.readFileSync(path.join(here, "..", "electron", "main.js"), "utf8");
const start = src.indexOf("// [fetch-allowlist:start]");
const end = src.indexOf("// [fetch-allowlist:end]");
assert.notEqual(start, -1); assert.notEqual(end, -1);
const ctx = { URL };
vm.createContext(ctx);
vm.runInContext(src.slice(start, end) + ";Object.assign(this,{isAllowedFetchUrl});", ctx);
const { isAllowedFetchUrl } = ctx;

test("known data hosts and user worker are allowed over https", () => {
  assert.equal(isAllowedFetchUrl("https://raw.githubusercontent.com/Siavicii/SmartCalender-Android/main/holidays.json"), true);
  assert.equal(isAllowedFetchUrl("https://call5.tgju.org/ajax.json"), true);
  assert.equal(isAllowedFetchUrl("https://my-worker.example.workers.dev/ask"), true);
});

test("everything else is refused", () => {
  assert.equal(isAllowedFetchUrl("http://raw.githubusercontent.com/x"), false);
  assert.equal(isAllowedFetchUrl("https://169.254.169.254/latest/meta-data/"), false);
  assert.equal(isAllowedFetchUrl("https://localhost:8080/admin"), false);
  assert.equal(isAllowedFetchUrl("https://evil.example.com/"), false);
  assert.equal(isAllowedFetchUrl("https://raw.githubusercontent.com.evil.com/"), false);
  assert.equal(isAllowedFetchUrl("file:///etc/passwd"), false);
  assert.equal(isAllowedFetchUrl(""), false);
});

test("all windows run sandboxed", () => {
  assert.equal((src.match(/sandbox: true/g) || []).length, 3);
  assert.ok(!src.includes("sandbox: false"));
});
