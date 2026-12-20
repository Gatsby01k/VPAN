import {
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type Ref,
} from 'react';
import {
  ArrowUpRight,
  Check,
  Copy,
  CornerDownRight,
  LockKeyhole,
  Store,
  Landmark,
  Handshake,
} from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { messageLimit, readMessage } from '../../shared/message.mjs';
import {
  countries,
  industries,
  label,
  scopeFromParams,
  providerFitReviews,
  paymentMethodLabel,
  companyTypes,
  capabilities,
} from '../network';
import { exampleFor, type Role } from '../examples';
import type { WheelPick } from '../edition/wheel-pick';
import { useLocale } from '../locale';
import { saveOpportunity, validOpportunityContact } from '../opportunitySubmission';
import { ThreadTag, tagDay } from '../edition/ThreadTag';
import { newThreadKey, rememberThread, threadPath } from '../threads';
import { useTelegramDelivery } from '../useDelivery';
import { telegramDraft } from '../telegram';
import { acquisition, allowsAttribution } from './acquisition';
import { NLink } from './NetworkLayout';
import './partner-message.css';

type Language = 'en' | 'ru' | 'pt';
function contextLine(search: string, language: Language) {
  const scope = scopeFromParams(new URLSearchParams(search));
  const names = (items: typeof industries, ids: string[]) =>
    items.filter((i) => ids.includes(i.id)).map((i) => label(i, language === 'ru' ? 'ru' : 'en'));
  return [
    ...names(countries, scope.countries),
    ...scope.methods,
    ...names(industries, [scope.industry]),
    ...names(companyTypes, [scope.companyType]),
    ...names(capabilities, scope.capabilities),
  ].join(' · ');
}

export type DraftHandle = { add: (text: string) => boolean };
export function PartnerMessage({
  marketLanguage,
  cover = false,
  draftRef,
}: {
  marketLanguage?: Language;
  cover?: boolean;
  draftRef?: Ref<DraftHandle>;
}) {
  const locale = useLocale();
  const language = marketLanguage || locale.language;
  const t = (en: string, ru: string, pt: string) => ({ en, ru, pt })[language];
  const { search } = useLocation();
  const manual = useTelegramDelivery();
  const [message, setMessage] = useState('');
  const [reply, setReply] = useState<string | null>(null);
  const [receipt, setReceipt] = useState('');
  // The key to this request's own page, once the server has tied it.
  const [thread, setThread] = useState({ key: '', day: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fallback, setFallback] = useState(false);
  const [copied, setCopied] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const confirmation = useRef<HTMLDivElement>(null);
  // The receipt is never shorter than the form it replaces, so the page does not jump.
  const formHeight = useRef(0);
  const retry = useRef({ payload: '', id: '', key: '' });
  const [initial, setInitial] = useState('');
  const context = marketLanguage
    ? t('Mozambique', 'Мозамбик', 'Moçambique')
    : contextLine(search, language);
  useEffect(() => {
    if (!context) return;
    const line = context + '\n';
    setInitial(line);
    setMessage((prev) => prev || line);
  }, [context]);
  useEffect(() => {
    if (receipt) confirmation.current?.focus();
  }, [receipt]);
  const text = message.trim();
  const hasBody = !!text && text !== initial.trim();
  const summary = useMemo(() => readMessage(message.slice(0, messageLimit)), [message]);
  const suggested = useMemo(() => {
    const hits = text.match(
      /(?<![\p{L}\p{N}_.+-])(?:[\w.+-]+@[\w.-]+\.[a-z]{2,}|@[a-z][a-z0-9_]{4,31})(?![\p{L}\p{N}_])/giu,
    );
    return hits?.length === 1 && hits[0].length <= 180 ? hits[0] : '';
  }, [text]);
  const contact = reply ?? suggested;
  const local = summary.countries.map((id) =>
    label(
      countries.find((c) => c.id === id),
      language === 'ru' ? 'ru' : 'en',
    ),
  );
  const hints = {
    market: t(
      'Which country should we focus on?',
      'В какой стране ищем партнёра?',
      'Em que país procura um parceiro?',
    ),
    goal: t(
      'What would you like a partner to do?',
      'Чем вам может помочь партнёр?',
      'O que espera de um parceiro?',
    ),
    entity: t(
      'Which legal entity would sign the agreement?',
      'Какое юрлицо будет заключать договор?',
      'Qual é a entidade que assinará o contrato?',
    ),
    '': '',
  };
  const question = hints[summary.intake.question];
  // What the brief already answers. Read from the words only: hints, never a qualification.
  const goals = summary.capabilities
    .filter((id) => id !== 'local-methods')
    .map((id) =>
      label(
        capabilities.find((c) => c.id === id),
        language === 'ru' ? 'ru' : 'en',
      ),
    );
  const replyReady = validOpportunityContact(contact.trim());
  const cues = [
    {
      id: 'market',
      on: local.length > 0,
      name: t('Market', 'Рынок', 'Mercado'),
      value: local.join(', '),
    },
    {
      id: 'method',
      on: summary.methods.length > 0,
      name: t('Method', 'Метод', 'Método'),
      value: summary.methods.map((m) => paymentMethodLabel(m, locale.language)).join(', '),
    },
    {
      id: 'goal',
      on: goals.length > 0,
      name: t('Goal', 'Задача', 'Objetivo'),
      value: goals.slice(0, 2).join(', '),
    },
    {
      id: 'reply',
      on: replyReady,
      name: t('Reply to', 'Контакт', 'Contacto'),
      value: t('Reply set', 'Контакт есть', 'Contacto indicado'),
    },
  ];
  const covered = cues.filter((cue) => cue.on).length;
  // Only untouched examples can be swapped by another example or by the wheel.
  const [example, setExample] = useState<{ body: string; role?: Role; market?: string }>({
    body: '',
  });
  const editableExample = !hasBody || message === example.body;
  const lastTerms = useRef('');
  const canSuggest = cover && language !== 'pt' && !initial && editableExample;
  const choose = (role: Role) => {
    if (!canSuggest || busy) return;
    const body = example.role === role ? '' : exampleFor(role, language, example.market);
    setExample({ body, role: body ? role : undefined, market: example.market });
    setMessage(body);
    clearFeedback();
  };
  useEffect(() => {
    if (!cover || busy || receipt || !editableExample) return;
    const landed = (event: Event) => {
      const pick = (event as CustomEvent<WheelPick>).detail;
      if (!pick?.sentence?.[language]) return;
      const role = pick.id === 'house' ? undefined : example.role;
      const body =
        initial +
        (role && language !== 'pt' ? exampleFor(role, language, pick.id) : pick.sentence[language]);
      setExample({ body, market: pick.id, role });
      setMessage(body);
      setError('');
      setFallback(false);
      setCopied(false);
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
        input.current?.animate(
          [{ backgroundColor: 'rgb(255 0 109 / 0.12)' }, { backgroundColor: 'rgb(255 0 109 / 0)' }],
          { duration: 1200, easing: 'ease-out' },
        );
    };
    window.addEventListener('vn:wheel-landed', landed);
    return () => window.removeEventListener('vn:wheel-landed', landed);
  }, [initial, language, example.role, editableExample, busy, cover, receipt]);
  const [resource, setResource] = useState('');
  const [check, setCheck] = useState(false);
  const handoff = text + (contact && !text.includes(contact) ? '\n' + contact : '');
  const draft = telegramDraft(handoff);
  const clearFeedback = () => {
    setError('');
    setFallback(false);
    setCopied(false);
  };
  useImperativeHandle(draftRef, () => ({
    add: (line) => {
      if (busy) return false;
      // Update our previous calculation in place only while the user has left it intact.
      const old = lastTerms.current;
      const next = text.includes(line)
        ? message
        : old && text.endsWith(old)
          ? text.slice(0, -old.length) + line
          : [text, line].filter(Boolean).join('\n\n');
      if (next.length > messageLimit) return false;
      clearFeedback();
      setExample({ body: '' });
      lastTerms.current = line;
      setMessage(next);
      setReceipt('');
      requestAnimationFrame(() => {
        const field = input.current;
        if (!field) return;
        field.focus({ preventScroll: true });
        field.setSelectionRange(next.length, next.length);
        field.scrollTop = field.scrollHeight;
        field.scrollIntoView({ block: 'center', behavior: 'instant' });
      });
      return true;
    },
  }));
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (busy) return;
    clearFeedback();
    if (!hasBody || text.length < 8) {
      setError(
        t(
          'Add a few words about the partnership.',
          'Напишите пару слов о партнёрстве.',
          'Descreva a parceria em poucas palavras.',
        ),
      );
      input.current?.focus();
      return;
    }
    if (message.length > messageLimit) {
      setError(
        t('Please shorten the message.', 'Сократите сообщение.', 'Encurte a mensagem.') +
          ' ' +
          message.length +
          ' / ' +
          messageLimit,
      );
      return;
    }
    if (manual) {
      setFallback(true);
      return;
    }
    if (!validOpportunityContact(contact.trim())) {
      setError(
        t(
          'Enter your email or @Telegram username.',
          'Укажите email или @имя в Telegram.',
          'Indique um e-mail ou @utilizador do Telegram.',
        ),
      );
      event.currentTarget.querySelector<HTMLInputElement>('[name=contact]')?.focus();
      return;
    }
    const entry = marketLanguage
      ? 'mozambique-brief'
      : new URLSearchParams(search).get('entry') === 'payment-atlas'
        ? 'payment-atlas'
        : undefined;
    const payload = {
      format: 'message',
      message: text,
      contact: contact.trim(),
      language,
      consent: true,
      site: String(new FormData(event.currentTarget).get('site') || ''),
      attribution: allowsAttribution() ? { source: 'website', ...acquisition(), entry } : {},
    };
    const serialized = JSON.stringify(payload);
    if (new TextEncoder().encode(serialized).length > 11800) {
      setError(t('Please shorten the message.', 'Сократите сообщение.', 'Encurte a mensagem.'));
      return;
    }
    setBusy(true);
    try {
      if (retry.current.payload !== serialized)
        retry.current = { payload: serialized, id: crypto.randomUUID(), key: newThreadKey() };
      const { key } = retry.current;
      const saved = await saveOpportunity(payload, retry.current.id, key);
      const reference = saved.reference;
      const at = new Date().toISOString();
      if (saved.thread) rememberThread({ reference, key, at });
      setThread(saved.thread ? { key, day: tagDay(at, language) } : { key: '', day: '' });
      const guide = providerFitReviews.find(
        (r) => summary.countries.includes(r.country) && summary.methods.includes(r.method),
      );
      setCheck(summary.intake.route === 'check');
      setResource(
        guide?.path ||
          (summary.countries.length === 1 && !marketLanguage
            ? '/markets/' + summary.countries[0]
            : ''),
      );
      formHeight.current = form.offsetHeight;
      setReceipt(reference);
      retry.current = { payload: '', id: '', key: '' };
      lastTerms.current = '';
      setMessage('');
      setExample({ body: '' });
      setReply(null);
      try {
        sessionStorage.removeItem('vladdos-brief-v1');
        sessionStorage.setItem(
          'vladdos-receipt-v1',
          JSON.stringify({ reference, path: location.pathname }),
        );
      } catch {
        /* Storage may be disabled. */
      }
    } catch {
      setError(
        t(
          'Delivery unconfirmed. Retry here or use Telegram.',
          'Отправка не подтверждена. Повторите попытку или напишите в Telegram.',
          'Envio não confirmado. Tente de novo ou use o Telegram.',
        ),
      );
      setFallback(true);
    } finally {
      setBusy(false);
    }
  };
  if (receipt)
    return (
      <div
        className="vn-letter vn-sent"
        data-tagged={thread.key ? '' : undefined}
        style={formHeight.current ? { minHeight: formHeight.current } : undefined}
        tabIndex={-1}
        role="status"
        ref={confirmation}
      >
        {thread.key && <ThreadTag reference={receipt} caption={thread.day} />}
        <strong>
          <Check size={20} />
          {t('Message received', 'Сообщение получено', 'Mensagem recebida')}
        </strong>
        <code>{receipt}</code>
        <p>
          {thread.key
            ? t(
                'Your thread is tied. Follow your request on its page, no password needed. We’ll write to you if there’s a next step.',
                'Нить привязана. Следите за заявкой на её странице, без пароля. Мы напишем, если будет следующий шаг.',
                'O seu fio está atado. Acompanhe o pedido na página dele, sem palavra-passe. Escreveremos se houver um próximo passo.',
              )
            : t(
                'Keep this reference. We’ll review the message and contact you if there’s a relevant next step.',
                'Сохраните номер. Мы изучим сообщение и свяжемся с вами, если сможем предложить следующий шаг.',
                'Guarde a referência. Analisaremos a mensagem e entraremos em contacto se houver um próximo passo.',
              )}
        </p>
        {thread.key && (
          <NLink className="vn-thread-open" to={threadPath(thread.key)}>
            {t('Open your thread', 'Открыть вашу нить', 'Abrir o seu fio')}
            <ArrowUpRight size={19} aria-hidden="true" />
          </NLink>
        )}
        {thread.key && !marketLanguage && (
          <NLink className="vn-workspace-open" to="/workspace">
            {t(
              'Your workspace is ready: every request in one place',
              'Кабинет готов: все ваши заявки в одном месте',
              'O seu espaço está pronto: todos os pedidos num só lugar',
            )}
          </NLink>
        )}
        {check && (
          <p>
            {t(
              'Before an introduction, we’ll need to check who signs the contract and who is authorised to handle funds. Please keep identity documents out of chat.',
              'До знакомства нужно уточнить, кто подписывает договор и у кого есть полномочия работать со средствами. Документы в чат не присылайте.',
              'Antes de uma apresentação, verificaremos quem assina o contrato e quem pode gerir os fundos. Não envie documentos pelo chat.',
            )}
          </p>
        )}
        {resource && (
          <NLink to={resource}>
            {resource.startsWith('/markets/')
              ? t('Explore the local market', 'Узнать больше о рынке', 'Conhecer o mercado')
              : t(
                  'Check published provider terms',
                  'Посмотреть условия провайдеров',
                  'Consultar condições dos fornecedores',
                )}{' '}
            ↗
          </NLink>
        )}
        <button
          type="button"
          onClick={() => {
            setMessage(initial);
            setReceipt('');
          }}
        >
          {t('Write another message', 'Написать ещё', 'Escrever outra mensagem')}
        </button>
      </div>
    );
  return (
    <form
      className="vn-letter"
      method="post"
      onSubmit={submit}
      aria-label={t('Private message', 'Личное сообщение', 'Mensagem privada')}
    >
      <input type="text" hidden name="site" autoComplete="off" tabIndex={-1} />
      {canSuggest && (
        <div
          className="vn-examples"
          role="group"
          aria-label={locale.t('Start with an example', 'Начать с примера')}
        >
          <span>{locale.t('Examples', 'Примеры')}</span>
          {(
            [
              ['merchant', Store, locale.t('Merchant', 'Мерчант')],
              ['provider', Landmark, 'PSP'],
              ['affiliate', Handshake, locale.t('Affiliate', 'Аффилиат')],
            ] as const
          ).map(([role, Icon, name]) => (
            <button
              type="button"
              className="chip"
              key={role}
              aria-pressed={example.role === role}
              disabled={busy}
              onClick={() => choose(role)}
            >
              <Icon size={16} aria-hidden="true" />
              {name}
            </button>
          ))}
        </div>
      )}
      {!canSuggest && cover && (
        <div className="vn-writing">
          <span>
            <LockKeyhole size={15} aria-hidden="true" />
            {locale.t('Private draft', 'Личный черновик')}
          </span>
          <NLink
            to="/tools#deal"
            animate={false}
            target={draftRef ? undefined : '_blank'}
            rel="noreferrer"
          >
            {locale.t('Deal simulator', 'Расчёт сделки')} <ArrowUpRight size={15} />
          </NLink>
        </div>
      )}
      <textarea
        ref={input}
        name="message"
        rows={cover ? 3 : 4}
        value={message}
        readOnly={busy}
        dir="auto"
        aria-label={t('Your message', 'Ваше сообщение', 'A sua mensagem')}
        placeholder={
          cover
            ? locale.t(
                'Describe the partner you need and the market you have in mind…',
                'В какой стране и с кем вы хотите работать? Расскажите о задаче…',
              )
            : t(
                'We’re launching in Brazil and looking for a local partner for Pix…',
                'Выходим на рынок Бразилии и ищем местного партнёра для Pix…',
                'Procuramos um parceiro local para pagamentos por M-Pesa…',
              )
        }
        onChange={(e) => {
          setMessage(e.target.value);
          lastTerms.current = '';
          if (example.body) setExample({ body: '' });
          clearFeedback();
        }}
      />
      {hasBody && (
        <div className="vn-brief" data-state="reading">
          <ul
            aria-label={t(
              'What your message covers',
              'Что уже есть в сообщении',
              'O que a mensagem cobre',
            )}
          >
            {cues.map((cue) => (
              <li key={cue.id} data-on={cue.on || undefined}>
                {cue.on && (!cover || cue.id === 'market' || cue.id === 'method')
                  ? cue.value
                  : cue.name}
                {cover && cue.on && (cue.id === 'goal' || cue.id === 'reply') && (
                  <span className="sr-only"> {cue.value}</span>
                )}
                <span className="sr-only">
                  {cue.on
                    ? ''
                    : ' — ' + t('not mentioned yet', 'пока не указано', 'ainda não indicado')}
                </span>
              </li>
            ))}
          </ul>
          <span className="vn-brief-meter" aria-hidden="true">
            {cues.map((cue) => (
              <i key={cue.id} data-on={cue.on || undefined} />
            ))}
            <b>{covered}/4</b>
          </span>
        </div>
      )}
      {hasBody && text.length >= 8 && (question || message.length > messageLimit - 400) && (
        <div className="vn-prompt" aria-live="polite">
          {question && (
            <p>
              <CornerDownRight size={15} aria-hidden="true" />
              {question}
            </p>
          )}
          {message.length > messageLimit - 400 && (
            <span>
              {message.length} / {messageLimit}
            </span>
          )}
        </div>
      )}
      <div className="vn-reply">
        {!manual ? (
          <input
            name="contact"
            value={contact}
            readOnly={busy}
            maxLength={180}
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            aria-label={t(
              'Reply to email or Telegram',
              'Куда ответить — email или Telegram',
              'E-mail ou Telegram',
            )}
            placeholder={t('Email or @Telegram', 'Email или @Telegram', 'E-mail ou @Telegram')}
            onChange={(e) => {
              setReply(e.target.value);
              clearFeedback();
            }}
          />
        ) : (
          <span>
            <LockKeyhole size={14} /> Telegram
          </span>
        )}
        <button className="btn vn-send" type="submit" disabled={busy}>
          {busy
            ? t('Sending…', 'Отправка…', 'A enviar…')
            : manual
              ? t('Preview', 'Проверить', 'Rever')
              : cover
                ? locale.t('Send privately', 'Отправить')
                : t('Send', 'Отправить', 'Enviar')}
          <ArrowUpRight size={19} aria-hidden="true" />
        </button>
      </div>
      {error && (
        <p className="vn-fail" role="alert">
          {error}
        </p>
      )}
      {fallback && (
        <div className="vn-fallback" role="status">
          <p>
            {draft.prefilled
              ? t(
                  'Check the text above, then press Send in Telegram.',
                  'Проверьте текст выше и нажмите «Отправить» в Telegram.',
                  'Reveja o texto e prima Enviar no Telegram.',
                )
              : t(
                  'Copy the message and paste it into Telegram in parts.',
                  'Скопируйте текст и вставьте в Telegram по частям.',
                  'Copie e cole o texto por partes no Telegram.',
                )}
          </p>
          <a href={draft.href} target="_blank" rel="noreferrer">
            {t('Open Telegram', 'Открыть Telegram', 'Abrir Telegram')} ↗
          </a>
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(handoff);
                setCopied(true);
              } catch {
                input.current?.select();
              }
            }}
          >
            <Copy size={14} />
            {copied
              ? t('Copied', 'Скопировано', 'Copiado')
              : t('Copy message', 'Скопировать текст', 'Copiar texto')}
          </button>
        </div>
      )}
      <p className="vn-disclosure">
        {manual
          ? t(
              'You send the message yourself in Telegram.',
              'Сообщение вы отправляете сами в Telegram.',
              'Envie a mensagem no Telegram.',
            )
          : t(
              'By sending, you agree to the',
              'Отправляя сообщение, вы принимаете',
              'Ao enviar, aceita a',
            )}{' '}
        <NLink to="/privacy" target="_blank" rel="noreferrer">
          {t('Privacy notice', 'Политику конфиденциальности', 'Política de privacidade')}
        </NLink>
        .{' '}
        {t(
          'Omit IDs and account details.',
          'Без документов и реквизитов.',
          'Omita documentos e dados bancários.',
        )}
      </p>
    </form>
  );
}
