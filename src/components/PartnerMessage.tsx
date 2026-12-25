import {
  useEffect,
  useLayoutEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type Ref,
} from 'react';
import { useLocation } from 'react-router-dom';
import { Arrow, Sign } from './Ink';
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
import {
  answerFromScope,
  answerSentence,
  companyOf,
  initialAnswer,
  joinAnswer,
  withMarket,
  type Answer,
} from '../partnerSentence';
import { requestReader, type Reader } from '../partnerOffers';
import { PartnerOffer } from '../edition/PartnerOffer';
import { PartnerSentence } from '../edition/PartnerSentence';
import { holdCover } from '../edition/cover-hold';
import type { WheelPick } from '../edition/wheel-pick';
import { useLocale } from '../locale';
import { contactIn, saveOpportunity, validOpportunityContact } from '../opportunitySubmission';
import { ThreadTag, tagDay } from '../edition/ThreadTag';
import { newThreadKey, rememberThread, threadPath } from '../threads';
import { useTelegramDelivery } from '../useDelivery';
import { telegramDraft } from '../telegram';
import { acquisition, allowsAttribution } from './acquisition';
import { NLink } from './NetworkLayout';
import { bound } from '../wording';
import './partner-message.css';

type Language = 'en' | 'ru' | 'pt';
function contextLine(scope: ReturnType<typeof scopeFromParams>, language: Language) {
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
  start,
  draftRef,
}: {
  marketLanguage?: Language;
  cover?: boolean;
  /** Where the sentence opens on a page that already knows part of the answer. */
  start?: Answer;
  draftRef?: Ref<DraftHandle>;
}) {
  const locale = useLocale();
  const language = marketLanguage || locale.language;
  const t = (en: string, ru: string, pt: string) => ({ en, ru: bound(ru), pt })[language];
  const { search, pathname } = useLocation();
  const manual = useTelegramDelivery();
  // On the cover, the message opens with a sentence that answers the headline's question.
  const sentenceOn = cover && language !== 'pt';
  const words = language === 'ru' ? 'ru' : 'en';
  const opening = start ?? (pathname === '/join' ? joinAnswer : initialAnswer);
  const [answer, setAnswer] = useState<Answer>(opening);
  const [spinning, setSpinning] = useState(false);
  const [message, setMessage] = useState('');
  const [reply, setReply] = useState<string | null>(null);
  const [receipt, setReceipt] = useState('');
  const [sender, setSender] = useState<Reader>({ needs: [] });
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
  const scope = useMemo(() => scopeFromParams(new URLSearchParams(search)), [search]);
  // A link's market and company types go into the sentence; the rest opens the details.
  const scoped = useMemo(
    () => (sentenceOn ? answerFromScope(opening, scope, words) : null),
    [opening, scope, sentenceOn, words],
  );
  const context = marketLanguage
    ? t('Mozambique', 'Мозамбик', 'Moçambique')
    : scoped
      ? scoped.rest
      : contextLine(scope, language);
  useEffect(() => {
    if (scoped && scoped.answer !== opening) setAnswer(scoped.answer);
  }, [scoped, opening]);
  useEffect(() => {
    if (!context) return;
    const line = context + '\n';
    setInitial(line);
    setMessage((prev) => prev || line);
  }, [context]);
  useLayoutEffect(() => {
    const letter = confirmation.current;
    if (!receipt || !letter) return;
    // The receipt can still be the taller of the two. It comes in at the form's height, so the page
    // stands still, and then the paper unrolls.
    const from = formHeight.current;
    const to = letter.offsetHeight;
    const longer = !!from && to > from + 2;
    if (longer) letter.style.height = from + 'px';
    const letGo = longer ? holdCover(letter) : undefined;
    letter.focus();
    letter.style.height = '';
    if (longer && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      letter.animate([{ height: from + 'px' }, { height: to + 'px' }], {
        duration: 460,
        easing: 'cubic-bezier(0.22, 0.8, 0.24, 1)',
      });
    return letGo;
  }, [receipt]);
  const sentence = sentenceOn ? answerSentence(answer, words) : '';
  const details = message.trim();
  const full = sentence ? [sentence, details].filter(Boolean).join('\n') : message;
  const text = full.trim();
  const hasBody = !!sentence || (!!text && text !== initial.trim());
  const summary = useMemo(() => readMessage(full.slice(0, messageLimit)), [full]);
  const suggested = useMemo(() => contactIn(text), [text]);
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
  // The sentence already names a market and a goal; on the cover only the entity is asked.
  const question =
    hints[sentence && summary.intake.question !== 'entity' ? '' : summary.intake.question];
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
  const lastTerms = useRef('');
  // The wheel names the sentence's market: the word blurs while the pearl runs, then lands.
  useEffect(() => {
    if (!sentenceOn || busy || receipt) return;
    const launched = () => {
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) setSpinning(true);
    };
    const landed = (event: Event) => {
      setSpinning(false);
      const pick = (event as CustomEvent<WheelPick>).detail;
      if (!pick?.id) return;
      setAnswer((current) => withMarket(current, pick.id));
      setError('');
      setFallback(false);
      setCopied(false);
    };
    window.addEventListener('vn:wheel-launch', launched);
    window.addEventListener('vn:wheel-landed', landed);
    return () => {
      window.removeEventListener('vn:wheel-launch', launched);
      window.removeEventListener('vn:wheel-landed', landed);
    };
  }, [sentenceOn, busy, receipt]);
  // A pearl that never settles, because the wheel left the screen, must not keep the word blurred.
  useEffect(() => {
    if (!spinning) return;
    const timer = window.setTimeout(() => setSpinning(false), 7000);
    return () => window.clearTimeout(timer);
  }, [spinning]);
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
      const next = details.includes(line)
        ? message
        : old && details.endsWith(old)
          ? details.slice(0, -old.length) + line
          : [details, line].filter(Boolean).join('\n\n');
      if (sentence.length + 1 + next.length > messageLimit) return false;
      clearFeedback();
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
    if (full.length > messageLimit) {
      setError(
        t('Please shorten the message.', 'Сократите сообщение.', 'Encurte a mensagem.') +
          ' ' +
          full.length +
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
    const entry =
      marketLanguage || pathname.startsWith('/markets/mozambique')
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
      setSender(
        requestReader({ ...summary, companyType: sentence ? companyOf[answer.role] : undefined }),
      );
      formHeight.current = form.offsetHeight;
      setReceipt(reference);
      window.dispatchEvent(new CustomEvent('vn:message-sent'));
      retry.current = { payload: '', id: '', key: '' };
      lastTerms.current = '';
      setMessage('');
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
          <Sign name="check" />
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
          <NLink className="btn vn-thread-open" to={threadPath(thread.key)}>
            {t('Open your thread', 'Открыть вашу нить', 'Abrir o seu fio')}
            <Arrow />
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
        <div className="vn-ways">
          {thread.key && !marketLanguage && (
            <NLink className="vn-workspace-open" to="/workspace">
              {t(
                'Every request is in your workspace',
                'Все ваши заявки уже в кабинете',
                'Todos os pedidos já estão no seu espaço',
              )}
            </NLink>
          )}
          {resource && (
            <NLink to={resource}>
              {resource.startsWith('/markets/')
                ? t('Explore the local market', 'Узнать больше о рынке', 'Conhecer o mercado')
                : t(
                    'See provider terms',
                    'Посмотреть условия провайдеров',
                    'Consultar condições dos fornecedores',
                  )}
              <Arrow />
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
        {language !== 'pt' && <PartnerOffer place="receipt" small {...sender} />}
      </div>
    );
  return (
    <form
      className="vn-letter"
      method="post"
      onSubmit={submit}
      data-answer={sentence ? '' : undefined}
      aria-label={t('Private message', 'Личное сообщение', 'Mensagem privada')}
    >
      <input type="text" hidden name="site" autoComplete="off" tabIndex={-1} />
      {sentence && (
        <PartnerSentence
          answer={answer}
          language={words}
          disabled={busy}
          spinning={spinning}
          onChange={(next) => {
            setAnswer(next);
            clearFeedback();
          }}
        />
      )}
      <textarea
        ref={input}
        name="message"
        rows={sentence ? 2 : 4}
        value={message}
        readOnly={busy}
        dir="auto"
        aria-label={
          sentence
            ? locale.t('Details, optional', 'Подробности, по желанию')
            : t('Your message', 'Ваше сообщение', 'A sua mensagem')
        }
        placeholder={
          sentence
            ? locale.t(
                'Anything else? Volumes, verticals, timing\u00a0— optional.',
                'Что ещё важно? Объёмы, вертикаль, сроки — по желанию.',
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
          clearFeedback();
        }}
      />
      {hasBody && !sentence && (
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
      {hasBody && text.length >= 8 && (question || full.length > messageLimit - 400) && (
        <div className="vn-prompt" aria-live="polite">
          {question && (
            <p>
              <Sign name="corner" />
              {question}
            </p>
          )}
          {full.length > messageLimit - 400 && (
            <span>
              {full.length} / {messageLimit}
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
            <Sign name="lock" /> Telegram
          </span>
        )}
        <button className="btn vn-send" type="submit" disabled={busy} aria-busy={busy || undefined}>
          {busy
            ? t('Sending…', 'Отправка…', 'A enviar…')
            : manual
              ? t('Preview', 'Проверить', 'Rever')
              : cover
                ? locale.t('Send privately', 'Отправить')
                : t('Send', 'Отправить', 'Enviar')}
          <Arrow />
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
          <div className="vn-ways">
            <a href={draft.href} target="_blank" rel="noreferrer">
              {t('Open Telegram', 'Открыть Telegram', 'Abrir Telegram')}
              <Arrow way="out" />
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
              <Sign name="copy" />
              {copied
                ? t('Copied', 'Скопировано', 'Copiado')
                : t('Copy message', 'Скопировать текст', 'Copiar texto')}
            </button>
          </div>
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
          {manual
            ? t('Privacy notice', 'Политика конфиденциальности', 'Política de privacidade')
            : t('privacy notice', 'политику конфиденциальности', 'Política de privacidade')}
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
