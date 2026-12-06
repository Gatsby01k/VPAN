export const validOpportunityContact = (contact: string) =>
  /^(?:[^\s@]+@[^\s@]+\.[^\s@]+|@[a-z][a-z0-9_]{4,31})$/i.test(contact);

export async function saveOpportunity(payload: Record<string, unknown>, requestId: string) {
  const response = await fetch('/api/opportunities', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify({ ...payload, requestId }),
  });
  const result = await response.json();
  if (
    !response.ok ||
    result?.status !== 'received' ||
    !/^VN-\d{4}-[A-F0-9]{10}$/.test(result.reference || '')
  )
    throw new Error('Receipt unavailable');
  return result.reference as string;
}
