// Outbound email for sign-in codes. Production sends through Resend's HTTP API when
// RESEND_API_KEY and ACCOUNT_MAIL_FROM are set; a development server prints the subject (which
// carries the code) to its own console; anywhere else sign-in by email reports itself unavailable.
const fail = (message, status) => Object.assign(new Error(message), { status });

export function createMailer({
  apiKey = process.env.RESEND_API_KEY?.trim() || '',
  from = process.env.ACCOUNT_MAIL_FROM?.trim() || '',
  fetcher = fetch,
  console: log = false,
} = {}) {
  if (apiKey && from)
    return async ({ to, subject, text, html }) => {
      const response = await fetcher('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from, to: [to], subject, text, html }),
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) throw fail('The mail provider refused the message.', 502);
    };
  if (log)
    return async ({ to, subject }) => {
      process.stdout.write(`[workspace mail, development only] ${to}: ${subject}\n`);
    };
  return null;
}
