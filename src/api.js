export async function request(path, data) {
  const response = await fetch(new URL(`./api/${path}`, location.href), data === undefined ? undefined : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('The Tidebyte server is unavailable.');
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error ?? 'The server could not complete the request.');
  return payload;
}
