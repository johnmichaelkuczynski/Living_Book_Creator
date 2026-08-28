import { AsyncLocalStorage } from "node:async_hooks";

type AuthStore = { userId: number };
const authStorage = new AsyncLocalStorage<AuthStore>();

export function runAsUser<T>(userId: number, callback: () => T): T {
  return authStorage.run({ userId }, callback);
}

export function currentUserId(): number {
  const userId = authStorage.getStore()?.userId;
  if (!userId) throw new Error("Authenticated user context is required");
  return userId;
}

export function optionalUserId(): number | undefined {
  return authStorage.getStore()?.userId;
}