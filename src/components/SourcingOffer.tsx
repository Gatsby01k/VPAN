import { useRef, useState } from 'react';
import { Plus, Sign } from './Ink';
import { useLocale } from '../locale';
import { capabilities, countries, label, paymentMethodLabel } from '../network';

type SourcingScope = {
  language?: 'en' | 'ru';
  countries?: string[];
  methods?: string[];
  capabilities?: string[];
  requestedService?: string;
};

export type SourcingLead = {
  id: string;
  quoteRequested?: boolean;
  repeated: { country: string; method: string; companies: number } | null;
};

export type SourcingPipeline = {
  briefs: number;
  collected: { currency: string; amount_minor: number }[];
};

export function SourcingOffer({ profile }: { profile: SourcingScope }) {
  const { t, language } = useLocale();
  const draftLanguage = profile.language ?? language;
  const markets = countries
    .filter((country) => profile.countries?.includes(country.id))
    .map((country) => label(country, draftLanguage))
    .join(', ');
  const rails = (to: 'en' | 'ru') =>
    (profile.methods || []).map((method) => paymentMethodLabel(method, to)).join(', ');
  const methods = rails(draftLanguage);
  const requested = capabilities
    .filter((capability) => profile.capabilities?.includes(capability.id))
    .map((capability) => label(capability, draftLanguage))
    .join(', ');
  const scope = [markets, methods, requested].filter(Boolean).join(' / ');
  const fitReview = profile.requestedService === 'psp-fit-review';
  const draft = fitReview
    ? draftLanguage === 'ru'
      ? `Здравствуйте! Предлагаем проверить подключение вашей компании к ${methods || 'местным способам оплаты'} (${scope}). Сначала согласуем объём, срок и фиксированную стоимость. Запросим у провайдеров письменные условия по стороне договора, допустимости подключения, счёту и валюте зачисления, срокам, комиссиям и резервам. Сведём ответы и открытые вопросы в одну таблицу.`
      : `Hello! We can review ${methods || 'payment'} onboarding and settlement for your company (${scope}). We first agree the scope, timeline and fixed fee. We will request written terms covering the contracting entity, eligibility, receiving account and currency, settlement schedule, fees and reserves. You will receive a comparison of replies and open questions.`
    : draftLanguage === 'ru'
      ? `Здравствуйте! По вашей задаче (${scope}) можем предложить отдельный платный поиск партнёров. Сначала согласуем критерии, сроки и фиксированную стоимость. По итогам вы получите список найденных кандидатов с результатами проверки и открытыми вопросами. Если подходящих вариантов не окажется, мы покажем, что проверили и где возникли ограничения. Хотите обсудить объём поиска?`
      : `Hello! We can offer a paid partner search for your brief (${scope}). We would first agree the criteria, timeline and fixed fee. You would receive a shortlist with our findings and open questions. If no suitable options turn up, we would share what we checked and where we found limitations. Would you like to discuss the scope?`;
  const field = useRef<HTMLTextAreaElement>(null);
  const [status, setStatus] = useState<'copied' | 'select' | ''>('');
  const copy = async () => {
    const input = field.current;
    if (!input) return;
    try {
      await navigator.clipboard.writeText(input.value);
      setStatus('copied');
    } catch {
      input.focus();
      input.select();
      setStatus('select');
    }
  };

  return (
    <details className="unfold desk-form">
      <summary>
        <Plus />
        {fitReview
          ? t(
              `Draft a ${rails('en') || 'provider'} review offer`,
              `Черновик предложения на проверку ${rails('ru') || 'провайдеров'}`,
            )
          : t('Draft a paid search offer', 'Черновик предложения на платный поиск')}
      </summary>
      <div>
        <p className="desk-lead">
          {t(
            'Check the task before sending. Agree the fee and the timeline with the client.',
            'Перед отправкой проверьте задачу. Стоимость и сроки согласуйте с клиентом.',
          )}
        </p>
        <label data-wide>
          <span>{t('The letter', 'Текст письма')}</span>
          <textarea
            ref={field}
            lang={draftLanguage}
            key={draft}
            rows={7}
            defaultValue={draft}
            onChange={() => setStatus('')}
          />
        </label>
        <button type="button" className="btn btn-quiet" onClick={() => void copy()}>
          <Sign name="copy" />
          {t('Copy the letter', 'Скопировать письмо')}
        </button>
        <span role="status">
          {status === 'copied' && t('Copied.', 'Скопировано.')}
          {status === 'select' && t('Copy the selected text.', 'Скопируйте выделенный текст.')}
        </span>
      </div>
    </details>
  );
}
