import { QueryClient, QueryFunction } from "@tanstack/react-query";

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    const text = (await res.text()) || res.statusText;
    throw new Error(`${res.status}: ${text}`);
  }
}

let workspaceInitialization: Promise<string> | null = null;

async function ensureAnonymousWorkspace(forceNew = false): Promise<string> {
  if (workspaceInitialization) return workspaceInitialization;
  workspaceInitialization = (async () => {
    const existingToken = forceNew ? null : localStorage.getItem("sessionToken");
    const response = await fetch("/api/session", {
      method: "POST",
      headers: existingToken ? { Authorization: `Bearer ${existingToken}` } : undefined,
      credentials: "include",
    });
    await throwIfResNotOk(response);
    const data = await response.json();
    if (!data?.sessionToken) throw new Error("Anonymous workspace initialization returned no token");
    localStorage.setItem("sessionToken", data.sessionToken);
    return String(data.sessionToken);
  })().finally(() => {
    workspaceInitialization = null;
  });
  return workspaceInitialization;
}

export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
): Promise<Response> {
  let sessionToken = localStorage.getItem("sessionToken");
  if (!sessionToken && url !== "/api/session") sessionToken = await ensureAnonymousWorkspace();

  const request = (token: string | null) => fetch(url, {
    method,
    headers: {
      ...(data ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: data ? JSON.stringify(data) : undefined,
    credentials: "include",
  });

  let res = await request(sessionToken);
  if (res.status === 401 && url !== "/api/session") {
    localStorage.removeItem("sessionToken");
    sessionToken = await ensureAnonymousWorkspace(true);
    res = await request(sessionToken);
  }

  await throwIfResNotOk(res);
  return res;
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    const res = await fetch(queryKey[0] as string, {
      credentials: "include",
    });

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: Infinity,
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});
