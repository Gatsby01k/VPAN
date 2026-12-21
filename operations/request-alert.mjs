import { contactLinks, requestFacts } from '../shared/request.mjs';

/* A request as its owner reads it in Telegram: who wrote, the whole message, then everything else
   the desk knows. Nothing is shortened: what one message cannot hold goes on in the next.
   The sender's own words stand in a quote, so nothing written there can pass for a line of ours. */

// What one Telegram message holds. Marks are counted in the same UTF-16 units as here.
export const messageRoom = 4096;

// Telegram drops or replaces these itself, which would shift every mark after them.
const plain = (value) =>
  String(value ?? '')
    .toWellFormed()
    .replace(/\r\n?/g, '\n')
    .replace(/[\t\v\f\u0085\u2028\u2029]/g, ' ')
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/ +$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const age = (ms) => {
  const minutes = Math.floor(ms / 60000);
  if (!(minutes >= 10)) return '';
  if (minutes < 60) return minutes + ' мин';
  if (minutes < 48 * 60) return Math.floor(minutes / 60) + ' ч';
  return Math.floor(minutes / 1440) + ' дн.';
};

// These messages speak Russian, so the desk they open does too: a page takes its language from
// the address alone.
const deskLink = (site, reference) =>
  new URL('/admin?lang=ru' + (reference ? '#' + reference : ''), site).href;

// Why a message is sent: the request is new, it may have arrived already, or somebody checks.
const headings = {
  new: 'Новая заявка',
  repeated: 'Повторно: заявка',
  check: 'Проверка: последняя заявка',
};

/* Cuts a long text at a paragraph, a line or a word, and keeps each mark on its own words. */
function pages(text, marks, reference) {
  const result = [];
  let from = 0;
  while (from < text.length) {
    const heading = result.length ? `Заявка ${reference}, продолжение` : '';
    const offset = heading ? heading.length + 1 : 0;
    let to = Math.min(text.length, from + messageRoom - offset);
    if (to < text.length) {
      const cut = ['\n\n', '\n', ' ']
        .map((gap) => text.lastIndexOf(gap, to))
        .find((at) => at > from + messageRoom / 2);
      if (cut) to = cut;
      // Never between the two halves of an emoji.
      else if (/[\ud800-\udbff]/.test(text[to - 1])) to--;
    }
    result.push({
      text: (heading && heading + '\n') + text.slice(from, to),
      entities: [
        ...(heading ? [{ type: 'bold', offset: 0, length: heading.length }] : []),
        ...marks
          .filter((mark) => mark.offset < to && mark.offset + mark.length > from)
          .map(({ type, ...mark }) => {
            const start = Math.max(mark.offset, from);
            const end = Math.min(mark.offset + mark.length, to);
            return { type, offset: start - from + offset, length: end - start };
          }),
      ],
    });
    from = to;
    while (/\s/.test(text[from] ?? '')) from++;
  }
  return result;
}

export function requestAlert(request, { site, occasion = 'new', now = Date.now() }) {
  const { reference, profile } = request;
  let text = '';
  const marks = [];
  const add = (words, type) => {
    if (type) marks.push({ type, offset: text.length, length: words.length });
    text += words;
  };
  const line = (name, value) => {
    if (!value) return;
    add('\n');
    add(name + ':', 'bold');
    add(' ' + value);
  };

  add(headings[occasion] + ' ' + reference, 'bold');
  const late = age(now - Date.parse(request.created_at));
  const note = [
    occasion === 'repeated' && 'Первое уведомление могло не дойти.',
    late && `Пришла ${late} назад.`,
  ]
    .filter(Boolean)
    .join(' ');
  if (note) {
    add('\n');
    add(note, 'italic');
  }
  line('Контакт', plain(request.contacts).replaceAll(',', ', ') || 'не указан');
  if (request.company_name !== 'Company not yet supplied')
    line('Компания', plain(request.company_name));
  const message = plain(profile.message);
  add('\n');
  if (message) add(message, 'blockquote');
  else add('Сообщения не оставили.', 'italic');
  const facts = requestFacts(request, 'ru', new URL(site).origin);
  const wants = facts.find(({ id }) => id === 'wants')?.text ?? '';
  for (const fact of facts) {
    // Two lines that would only repeat what is already said.
    if (fact.id === 'topics' && wants.endsWith(fact.text)) continue;
    if (fact.id === 'queue' && profile.intake?.route === 'review') continue;
    line(fact.name, plain(fact.text));
  }

  const open = [{ text: 'Открыть заявку', url: deskLink(site, reference) }];
  // A button can open a chat; an email address in the text is already a link of its own.
  const chats = contactLinks(request.contacts).filter(({ href }) => href.startsWith('https:'));
  const messages = pages(text, marks, reference);
  // The buttons close the last message; only the first one makes a sound.
  messages.forEach((item, i) => {
    if (i || profile.intake?.route === 'context') item.silent = true;
  });
  messages.at(-1).buttons = [
    open,
    ...chats.map(({ contact, href }) => [{ text: 'Написать ' + contact, url: href }]),
  ];
  return {
    messages,
    // If Telegram refuses the text itself, the request must still be heard of.
    fallback: {
      text: `${headings[occasion]} ${reference}\nTelegram не принял её текст. Целиком она ждёт в Deal Desk.`,
      buttons: [open],
    },
  };
}

/* What a check sends while there is not a single request to show. */
export const emptyAlert = (site) => ({
  messages: [
    {
      text: 'Уведомления работают. Новые заявки будут приходить сюда целиком.',
      buttons: [[{ text: 'Открыть Deal Desk', url: deskLink(site) }]],
    },
  ],
});
