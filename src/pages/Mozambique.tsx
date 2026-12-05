import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import market from '../../shared/mozambique.json';
import { acquisition, allowsAttribution } from '../components/acquisition';
import { industries } from '../network';
import { telegramDraft } from '../telegram';
import { useTelegramDelivery } from '../useDelivery';
import './mozambique.css';

type MarketLanguage = 'en' | 'ru' | 'pt';
const translate = (language: MarketLanguage) => (en: string, ru: string, pt: string) =>
  ({ en, ru, pt })[language];
const fields = ['collections', 'payouts', 'settlement'] as const;
const wallets = ['M-Pesa', 'e-Mola'];
const industriesPt: Record<string, string> = {
  payments: 'Pagamentos e fintech',
  igaming: 'iGaming e apostas',
  exchange: 'Câmbio e OTC',
  commerce: 'Comércio digital',
  other: 'Outro negócio B2B',
};

export function MozambiqueComparison({ language }: { language: MarketLanguage }) {
  const t = translate(language);
  const headings = [
    t('Payment acceptance', 'Приём платежей', 'Cobranças'),
    t('Third-party payouts', 'Выплаты третьим лицам', 'Pagamentos a terceiros'),
    t('Settlement and withdrawals', 'Расчёты и вывод', 'Liquidação e levantamentos'),
  ];
  return (
    <div className="wrap mz-workbench">
      <section id="mozambique-providers" aria-labelledby="mozambique-compare-title">
        <h2 id="mozambique-compare-title">
          {t(
            'Compare three payment providers',
            'Сравните трёх платёжных провайдеров',
            'Compare três fornecedores de pagamentos',
          )}
        </h2>
        <p>
          {t(
            'Public documentation checked on 5 December 2026. Ask each provider to confirm eligibility and commercial terms for your company in writing.',
            'Публичная документация проверена 5 декабря 2026 года. Запросите у каждого провайдера письменное подтверждение подключения и условий для вашего юрлица.',
            'Documentação pública consultada em 5 de Dezembro de 2026. Peça a cada fornecedor que confirme por escrito a elegibilidade e as condições para a sua empresa.',
          )}
        </p>
        <ul className="mz-providers">
          {market.providers.map((provider) => (
            <li key={provider.name}>
              <h3>{provider.name}</h3>
              <dl>
                {fields.map((field, index) => (
                  <div key={field}>
                    <dt>{headings[index]}</dt>
                    <dd>{provider[field][language]}</dd>
                  </div>
                ))}
              </dl>
              <a href={provider.url}>
                {t('Public source', 'Публичный источник', 'Fonte pública')} · {provider.name}
              </a>
            </li>
          ))}
        </ul>
        <h3>
          {t(
            'What to ask about your legal entity',
            'Что проверить для своего юрлица',
            'O que confirmar sobre a sua empresa',
          )}
        </h3>
        <ul className="mz-questions">
          <li>
            {t(
              'Mozambican company: ask which documents and accounts the provider accepts and request an example of settlement to the intended beneficiary.',
              'Для юрлица Мозамбика уточните требования к документам и счёту. Запросите пример расчёта с нужным получателем.',
              'Empresa registada em Moçambique: confirme os documentos e as contas aceites e peça um exemplo de liquidação para o beneficiário pretendido.',
            )}
          </li>
          <li>
            {t(
              'Foreign company: ask what structure the provider accepts, who signs the contract, who receives MZN and who handles any currency conversion or transfer abroad.',
              'Для иностранного юрлица уточните допустимую структуру, сторону договора, получателя MZN и кто отвечает за конвертацию или перевод за рубеж.',
              'Empresa registada no estrangeiro: confirme que estrutura é aceite, quem assina o contrato, quem recebe os MZN e quem trata do câmbio ou da transferência para o exterior.',
            )}
          </li>
        </ul>
        <a href={`/payment-provider-rfp?country=mozambique${language === 'ru' ? '&lang=ru' : ''}`}>
          {t(
            'Prepare an RFP for Mozambique',
            'Подготовить RFP для Мозамбика',
            'Preparar um pedido de proposta (em inglês)',
          )}
        </a>
      </section>
      <MozambiqueBrief language={language} />
    </div>
  );
}

function MozambiqueBrief({ language }: { language: MarketLanguage }) {
  const t = translate(language);
  const manualDelivery = useTelegramDelivery();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [receipt, setReceipt] = useState('');
  const [telegramPreview, setTelegramPreview] = useState('');
  const [retryText, setRetryText] = useState('');
  const retry = useRef<{ body: string; id: string } | undefined>(undefined);
  const flowOptions = [
    ['collections', t('Acceptance', 'Приём', 'Cobranças')],
    ['payouts', t('Payouts', 'Выплаты', 'Pagamentos a terceiros')],
    ['both', t('Acceptance and payouts', 'Приём и выплаты', 'Cobranças e pagamentos a terceiros')],
  ];
  const entityOptions = [
    [
      'local',
      t('Registered in Mozambique', 'Зарегистрировано в Мозамбике', 'Registada em Moçambique'),
    ],
    ['foreign', t('Registered abroad', 'Зарегистрировано за рубежом', 'Registada no estrangeiro')],
    ['pending', t('Entity to be confirmed', 'Юрлицо ещё уточняется', 'Registo por confirmar')],
  ];
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const contact = String(form.get('contact') || '').trim();
    const flow = flowOptions.find(([id]) => id === form.get('flow'));
    const entity = entityOptions.find(([id]) => id === form.get('entity'));
    const industry = industries.find(({ id }) => id === form.get('industry'));
    const methods = wallets.filter((wallet) => form.getAll('methods').includes(wallet));
    if (
      !flow ||
      !entity ||
      !industry ||
      form.get('consent') !== 'on' ||
      !/^(?:[^\s@]+@[^\s@]+\.[^\s@]+|@[a-z][a-z0-9_]{4,31})$/i.test(contact)
    ) {
      setMessage(
        t(
          'Complete the required fields and enter an email or @Telegram username.',
          'Заполните обязательные поля и укажите email или @имя в Telegram.',
          'Preencha os campos obrigatórios e indique um e-mail ou @utilizador do Telegram.',
        ),
      );
      return;
    }
    const industryLabel = language === 'pt' ? industriesPt[industry.id] : industry[language];
    const summary =
      `Mozambique (MZN)\n${industryLabel}\n${flow[1]}\n${entity[1]}\n${methods.join(', ')}`.trim();
    setMessage('');
    setRetryText('');
    if (manualDelivery) {
      setTelegramPreview(summary);
      return;
    }
    const payload = {
      side: 'need',
      industry: industry.id,
      countries: ['mozambique'],
      targetType: 'psp',
      capabilities: flow[0] === 'both' ? ['collections', 'payouts'] : [flow[0]],
      methods,
      message: summary,
      contact,
      consent: true,
      language,
      attribution: allowsAttribution()
        ? { source: 'website', ...acquisition(), entry: 'mozambique-brief' }
        : {},
    };
    const body = JSON.stringify(payload);
    if (retry.current?.body !== body) retry.current = { body, id: crypto.randomUUID() };
    setBusy(true);
    try {
      const response = await fetch('/api/opportunities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({ ...payload, requestId: retry.current.id }),
      });
      const result = await response.json();
      if (
        !response.ok ||
        result.status !== 'received' ||
        !/^VN-\d{4}-[A-F0-9]{10}$/.test(result.reference || '')
      )
        throw new Error('Receipt unavailable');
      setReceipt(result.reference);
    } catch {
      setMessage(
        t(
          'Saving could not be confirmed. You can retry or prepare a Telegram message.',
          'Сохранение не подтверждено. Повторите попытку или подготовьте сообщение для Telegram.',
          'Não foi possível confirmar a gravação. Tente novamente ou prepare uma mensagem para o Telegram.',
        ),
      );
      setRetryText(summary);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section id="mozambique-brief" aria-labelledby="mozambique-brief-title">
      <h2 id="mozambique-brief-title">
        {t(
          'Find a payment provider in Mozambique',
          'Подобрать PSP для Мозамбика',
          'Encontre um fornecedor de pagamentos em Moçambique',
        )}
      </h2>
      {receipt ? (
        <p role="status">
          {t(
            'Request received for review',
            'Заявка принята на рассмотрение',
            'Pedido recebido para análise',
          )}{' '}
          · <strong>{receipt}</strong>
        </p>
      ) : telegramPreview ? (
        <div className="mz-telegram">
          <p>
            {t(
              'Review the draft and send it in the private Telegram chat.',
              'Проверьте черновик и отправьте его в личном чате Telegram.',
              'Reveja o rascunho e envie-o na conversa privada do Telegram.',
            )}
          </p>
          <textarea
            aria-label={t('Message draft', 'Черновик сообщения', 'Rascunho da mensagem')}
            readOnly
            rows={5}
            value={telegramPreview}
          />
          <a
            className="action"
            href={telegramDraft(telegramPreview).href}
            target="_blank"
            rel="noreferrer"
          >
            {t('Open Telegram', 'Открыть Telegram', 'Abrir Telegram')}
          </a>
          <button className="text-link" type="button" onClick={() => setTelegramPreview('')}>
            {t('Edit', 'Изменить', 'Editar')}
          </button>
        </div>
      ) : null}
      {!receipt && (
        <form className="mz-form" onSubmit={submit} hidden={Boolean(telegramPreview)}>
          <div className="mz-fields">
            <label>
              {t('Payment flow', 'Сценарий платежа', 'Tipo de operação')}
              <select name="flow" required defaultValue="">
                <option value="" disabled>
                  {t('Choose', 'Выберите', 'Seleccione')}
                </option>
                {flowOptions.map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('Company registration', 'Регистрация компании', 'Registo da empresa')}
              <select name="entity" required defaultValue="">
                <option value="" disabled>
                  {t('Choose', 'Выберите', 'Seleccione')}
                </option>
                {entityOptions.map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('Business category', 'Категория бизнеса', 'Sector de actividade')}
              <select name="industry" required defaultValue="">
                <option value="" disabled>
                  {t('Choose', 'Выберите', 'Seleccione')}
                </option>
                {industries.map((industry) => (
                  <option key={industry.id} value={industry.id}>
                    {language === 'pt' ? industriesPt[industry.id] : industry[language]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t(
                'Email or @Telegram username',
                'Email или @имя в Telegram',
                'E-mail ou @utilizador do Telegram',
              )}
              <input
                name="contact"
                required
                maxLength={180}
                autoCapitalize="none"
                spellCheck={false}
              />
            </label>
          </div>
          <fieldset>
            <legend>
              {t(
                'Preferred wallets (optional)',
                'Нужные кошельки (необязательно)',
                'Carteiras pretendidas (opcional)',
              )}
            </legend>
            {wallets.map((wallet) => (
              <label key={wallet}>
                <input type="checkbox" name="methods" value={wallet} /> {wallet}
              </label>
            ))}
          </fieldset>
          <label className="mz-consent">
            <input type="checkbox" name="consent" required />
            <span>
              {t('I agree to the', 'Я принимаю', 'Aceito a')}{' '}
              <a href={'/privacy' + (language === 'ru' ? '?lang=ru' : '')}>
                {t(
                  'privacy notice',
                  'политику конфиденциальности',
                  'política de privacidade (em inglês)',
                )}
              </a>
              .
            </span>
          </label>
          <button className="action" type="submit" disabled={busy}>
            {busy
              ? t('Submitting…', 'Отправляем…', 'A enviar…')
              : manualDelivery
                ? t(
                    'Review Telegram message',
                    'Проверить текст для Telegram',
                    'Rever mensagem para o Telegram',
                  )
                : t('Submit request', 'Отправить заявку', 'Enviar pedido')}
          </button>
          {message && <p role="status">{message}</p>}
          {retryText && (
            <button
              className="text-link"
              type="button"
              onClick={() => setTelegramPreview(retryText)}
            >
              {t(
                'Prepare Telegram message',
                'Подготовить сообщение для Telegram',
                'Preparar mensagem para o Telegram',
              )}
            </button>
          )}
        </form>
      )}
    </section>
  );
}

export function MozambiquePortuguese() {
  return (
    <>
      <header className="wrap mz-local-header">
        <Link to="/">VlaDDoS Network</Link>
        <nav aria-label="Idiomas">
          <Link to={market.path} hrefLang="en" lang="en">
            English
          </Link>
          {' · '}
          <Link to={`${market.path}?lang=ru`} hrefLang="ru" lang="ru">
            Русский
          </Link>
        </nav>
      </header>
      <main id="main" tabIndex={-1}>
        <header className="wrap mz-local-intro">
          <h1>{market.title.pt}</h1>
          <p>{market.description.pt}</p>
          <a className="action" href="#mozambique-brief">
            Pedir ajuda para escolher um fornecedor
          </a>
        </header>
        <MozambiqueComparison language="pt" />
      </main>
    </>
  );
}
