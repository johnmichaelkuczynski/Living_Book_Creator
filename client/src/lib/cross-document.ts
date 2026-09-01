const ACTIVE_SMALL_DOCUMENT_KEY = "activeSharedSmallDocumentId";
const ACTIVE_SUPER_SOURCE_KEY = "activeSharedSuperSourceId";
const SUPER_WORKSPACE_TOKEN_KEY = "superFunctionsWorkspaceToken";
const SUPER_API_ROOT = "/api/super-functions/tractatus";

async function superWorkspaceToken(): Promise<string> {
  const stored = window.localStorage.getItem(SUPER_WORKSPACE_TOKEN_KEY);
  if (stored && /^[a-f0-9]{64}$/i.test(stored)) return stored;
  const response = await fetch(`${SUPER_API_ROOT}/workspace`, {
    credentials: "include",
    headers: { Accept: "application/json" },
  });
  const payload = await response.json().catch(() => ({}));
  const token = response.headers.get("X-Super-Workspace");
  if (!response.ok || !token || !/^[a-f0-9]{64}$/i.test(token)) {
    throw new Error(payload.error || "Could not initialize the BIG DOC workspace.");
  }
  window.localStorage.setItem(SUPER_WORKSPACE_TOKEN_KEY, token);
  return token;
}

export function activeSmallDocumentId(): number | null {
  const id = Number(window.localStorage.getItem(ACTIVE_SMALL_DOCUMENT_KEY));
  return Number.isInteger(id) && id > 0 ? id : null;
}

export function activeSuperSourceId(): string | null {
  const id = window.localStorage.getItem(ACTIVE_SUPER_SOURCE_KEY);
  return id && /^[0-9a-f-]{36}$/i.test(id) ? id : null;
}

export function rememberSmallDocument(id: unknown) {
  const numericId = Number(id);
  if (Number.isInteger(numericId) && numericId > 0) {
    window.localStorage.setItem(ACTIVE_SMALL_DOCUMENT_KEY, String(numericId));
  }
}

export function rememberSuperSource(id: unknown) {
  if (typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id)) {
    window.localStorage.setItem(ACTIVE_SUPER_SOURCE_KEY, id);
  }
}

export function clearSharedDocumentSelection() {
  window.localStorage.removeItem(ACTIVE_SMALL_DOCUMENT_KEY);
  window.localStorage.removeItem(ACTIVE_SUPER_SOURCE_KEY);
}

async function uploadToSuper(file: File): Promise<string> {
  const token = await superWorkspaceToken();
  const body = new FormData();
  body.append("file", file);
  const response = await fetch(`${SUPER_API_ROOT}/sources`, {
    method: "POST",
    credentials: "include",
    headers: { Authorization: `Bearer ${token}` },
    body,
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || payload.message || "Could not prepare this document for BIG DOC.");
  const id = payload.source?.id || payload.document?.id;
  if (typeof id !== "string") throw new Error("BIG DOC did not return the prepared document.");
  rememberSuperSource(id);
  return id;
}

export function mirrorSmallFileToSuper(file: File) {
  return uploadToSuper(file);
}

export function mirrorSmallTextToSuper(title: string, content: string) {
  return uploadToSuper(new File([content], `${title.replace(/[^\w .()-]+/g, "").slice(0, 120) || "Pasted text"}.txt`, {
    type: "text/plain",
  }));
}

export async function mirrorSuperFileToSmall(file: File): Promise<number> {
  const body = new FormData();
  body.append("file", file);
  const response = await fetch("/api/upload", { method: "POST", body });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || "Could not prepare this document for SMALL DOC.");
  rememberSmallDocument(payload.id);
  return Number(payload.id);
}

export async function mirrorSuperTextToSmall(title: string, content: string): Promise<number> {
  const response = await fetch("/api/documents/create-from-text", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title, content }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || "Could not prepare this text for SMALL DOC.");
  rememberSmallDocument(payload.id);
  return Number(payload.id);
}