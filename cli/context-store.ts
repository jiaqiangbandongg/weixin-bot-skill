import fs from "node:fs";
import path from "node:path";
import { resolveStateDir } from "../src/storage/state-dir.js";

type ContextStore = Record<string, Record<string, { token: string; updatedAt: string }>>;

function storePath(): string {
  return path.join(resolveStateDir(), "openclaw-weixin", "context-tokens.json");
}

function readStore(): ContextStore {
  try {
    return JSON.parse(fs.readFileSync(storePath(), "utf-8"));
  } catch {
    return {};
  }
}

function writeStore(store: ContextStore): void {
  const p = storePath();
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(store, null, 2), "utf-8");
}

export function saveContextToken(accountId: string, userId: string, token: string): void {
  const store = readStore();
  if (!store[accountId]) store[accountId] = {};
  store[accountId][userId] = { token, updatedAt: new Date().toISOString() };
  writeStore(store);
}

export function loadContextToken(accountId: string, userId: string): string | undefined {
  return readStore()[accountId]?.[userId]?.token;
}
