export async function api(path, options = {}) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new Error('Không kết nối được server. Kiểm tra mạng rồi thử lại.');
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok || data === null) {
    const err = new Error(data?.error || `Server lỗi (${res.status})`);
    err.fields = data?.errors;
    throw err;
  }
  return data;
}
