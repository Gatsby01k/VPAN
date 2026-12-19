export const validOpportunityContact = (contact: string) =>
  /^(?:[^\s@]+@[^\s@]+\.[^\s@]+|@[a-z][a-z0-9_]{4,31})$/i.test(contact);

/** Saves a request. `threadKey` is the requester's own key to the thread page of this request;
 *  `thread` says whether the server tied it, so older deployments degrade to a plain receipt. */
export async function saveOpportunity(
  payload: Record<string, unknown>,
  requestId: string,
  threadKey?: string,
) {
  const response = await fetch('/api/opportunities', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify({ ...payload, requestId, ...(threadKey ? { threadKey } : {}) }),
  });
  const result = await response.json();
  if (
    !response.ok ||
    result?.status !== 'received' ||
    !/^VN-\d{4}-[A-F0-9]{10}$/.test(result.reference || '')
  )
    throw new Error('Receipt unavailable');
  return { reference: result.reference as string, thread: result.thread === true };
}
