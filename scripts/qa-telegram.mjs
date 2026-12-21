// A stand-in for the Telegram Bot API in tests and in the disposable QA environment. It answers
// like the real one to the few methods the desk uses and contacts nobody.
export const botToken = '123456789:disposable_bot_for_checks_only';
export const chatId = 42;

export function createBot(onMessage = () => {}) {
  const bot = {
    messages: [],
    // Set to answer the next messages differently: return a Response or throw.
    answer: null,
    fetcher: async (url, init) => {
      const method = new URL(url).pathname.split('/').at(-1);
      const body = JSON.parse(init.body);
      const ok = (result) => Response.json({ ok: true, result });
      if (method === 'getMe') return ok({ is_bot: true, username: 'disposable_bot' });
      if (method === 'getUpdates') return ok(started);
      const special = await bot.answer?.(body);
      if (special) return special;
      bot.messages.push(body);
      onMessage(body);
      return ok({ message_id: bot.messages.length });
    },
    /* Pairs the chat the way a person does: a code from the desk, then Start in the bot. */
    async pair(request) {
      const { code } = await request('start', {});
      const chat = { type: 'private', id: chatId };
      started = [{ message: { chat, from: { id: chatId }, text: '/start ' + code } }];
      return request('confirm', { code });
    },
  };
  let started = [];
  return bot;
}
