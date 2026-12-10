export async function opsFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/ops/${path}`, { cache: "no-store", ...init });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(body?.error?.message ?? `Request failed (${response.status}).`);
  }
  return body.data as T;
}
