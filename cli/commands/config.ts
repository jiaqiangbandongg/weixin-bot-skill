import {
  listIndexedWeixinAccountIds,
  loadWeixinAccount,
  clearWeixinAccount,
  DEFAULT_BASE_URL,
  CDN_BASE_URL,
} from "../../src/auth/accounts.js";
import { resolveStateDir } from "../../src/storage/state-dir.js";
import { stderr, jsonOut, parseArgs, getActiveAccount } from "../helpers.js";

export async function statusCommand(argv: string[]): Promise<void> {
  const { flags } = parseArgs(argv);
  const preferredId = typeof flags.account === "string" ? flags.account : undefined;
  const acct = getActiveAccount(preferredId);

  if (!acct) {
    jsonOut({ loggedIn: false });
    return;
  }

  jsonOut({
    loggedIn: true,
    accountId: acct.accountId,
    baseUrl: acct.baseUrl,
    userId: acct.userId || undefined,
  });
}

export async function accountsCommand(_argv: string[]): Promise<void> {
  const ids = listIndexedWeixinAccountIds();
  const accounts = ids.map((id) => {
    const data = loadWeixinAccount(id);
    return {
      accountId: id,
      hasToken: Boolean(data?.token),
      baseUrl: data?.baseUrl || DEFAULT_BASE_URL,
      userId: data?.userId || undefined,
      savedAt: data?.savedAt || undefined,
    };
  });
  jsonOut(accounts);
}

export async function logoutCommand(argv: string[]): Promise<void> {
  const { flags } = parseArgs(argv);
  const preferredId = typeof flags.account === "string" ? flags.account : undefined;

  if (preferredId) {
    clearWeixinAccount(preferredId);
    jsonOut({ ok: true, accountId: preferredId });
    stderr(`Logged out account: ${preferredId}`);
    return;
  }

  // Logout all accounts
  const ids = listIndexedWeixinAccountIds();
  if (ids.length === 0) {
    jsonOut({ ok: true, message: "No accounts to logout" });
    return;
  }

  for (const id of ids) {
    clearWeixinAccount(id);
  }
  jsonOut({ ok: true, accounts: ids });
  stderr(`Logged out ${ids.length} account(s).`);
}

export async function configCommand(_argv: string[]): Promise<void> {
  const stateDir = resolveStateDir();
  const ids = listIndexedWeixinAccountIds();
  const activeAccount = getActiveAccount();

  jsonOut({
    stateDir,
    defaultBaseUrl: DEFAULT_BASE_URL,
    cdnBaseUrl: CDN_BASE_URL,
    registeredAccounts: ids.length,
    activeAccountId: activeAccount?.accountId || null,
  });
}
