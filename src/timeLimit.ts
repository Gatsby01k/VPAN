/** A signal that ends a request after `ms`, or sooner if `outer` ends. AbortSignal.any does the
    same, but Safari has it only since 17.4 and an iPhone X stops at iOS 16: there the missing
    function threw while the page was starting and left it blank. */
export function timeLimit(ms: number, outer?: AbortSignal) {
  const limit = new AbortController();
  const late = setTimeout(
    () => limit.abort(new DOMException('The request took too long', 'TimeoutError')),
    ms,
  );
  limit.signal.addEventListener('abort', () => clearTimeout(late), { once: true });
  const stop = () => limit.abort(outer?.reason);
  if (outer?.aborted) stop();
  else outer?.addEventListener('abort', stop, { once: true });
  return limit.signal;
}
