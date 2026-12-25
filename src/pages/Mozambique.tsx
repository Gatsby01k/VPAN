import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Arrow } from '../components/Ink';
import { CountryImpression } from '../components/MarketImpression';
import { PartnerMessage } from '../components/PartnerMessage';
import { Kept } from '../edition/Kept';
import { ChapterHead } from '../edition/PageCover';
import { TornEdges } from '../edition/TornEdges';
import { bound } from '../wording';
import '../edition/rails.css';
import market from '../../shared/mozambique.json';
import './mozambique.css';

type MarketLanguage = 'en' | 'ru' | 'pt';
const translate = (language: MarketLanguage) => (en: string, ru: string, pt: string) =>
  ({ en, ru: bound(ru), pt })[language];
const fields = ['collections', 'payouts', 'settlement'] as const;

/** What a provider has to answer about the company that signs, local or foreign. */
export function mozambiqueQuestions(language: MarketLanguage) {
  const t = translate(language);
  return [
    t(
      'Mozambican company: ask which documents and accounts the provider accepts and request an example of settlement to the intended beneficiary.',
      'Для юрлица Мозамбика уточните требования к документам и счёту. Запросите пример расчёта с нужным получателем.',
      'Empresa registada em Moçambique: confirme os documentos e as contas aceites e peça um exemplo de liquidação para o beneficiário pretendido.',
    ),
    t(
      'Foreign company: ask what structure the provider accepts, who signs the contract, who receives MZN and who handles any currency conversion or transfer abroad.',
      'Для иностранного юрлица уточните допустимую структуру, сторону договора, получателя MZN и кто отвечает за конвертацию или перевод за рубеж.',
      'Empresa registada no estrangeiro: confirme que estrutura é aceite, quem assina o contrato, quem recebe os MZN e quem trata do câmbio ou da transferência para o exterior.',
    ),
  ];
}

export function MozambiqueComparison({
  language,
  n = '02',
  children,
}: {
  language: MarketLanguage;
  n?: string;
  children?: ReactNode;
}) {
  const t = translate(language);
  const headings = [
    t('Payment acceptance', 'Приём платежей', 'Cobranças'),
    t('Third-party payouts', 'Выплаты третьим лицам', 'Pagamentos a terceiros'),
    t('Settlement and withdrawals', 'Расчёты и вывод', 'Liquidação e levantamentos'),
  ];
  return (
    <section
      className="pg-band pg-cloth"
      id="mozambique-providers"
      aria-labelledby="mozambique-compare-title"
    >
      <TornEdges />
      <ChapterHead
        n={n}
        label={t('Providers', 'Провайдеры', 'Fornecedores')}
        id="mozambique-compare-title"
        title={t('Compare three', 'Сравните трёх', 'Compare três')}
        accent={t('payment providers.', 'платёжных провайдеров.', 'fornecedores de pagamentos.')}
        lead={t(
          'Public documentation checked on 5 December 2026. Ask each provider to confirm eligibility and commercial terms for your company in writing.',
          'Публичная документация проверена 5 декабря 2026 года. Запросите у каждого провайдера письменное подтверждение подключения и условий для вашего юрлица.',
          'Documentação pública consultada em 5 de Dezembro de 2026. Peça a cada fornecedor que confirme por escrito a elegibilidade e as condições para a sua empresa.',
        )}
      />
      <ul className="onboard-list">
        {market.providers.map((provider) => (
          <li key={provider.name}>
            <h3>{provider.name}</h3>
            <dl className="onboard-terms">
              {fields.map((field, index) => (
                <div key={field}>
                  <dt>{headings[index]}</dt>
                  <dd>
                    <Kept>{t(provider[field].en, provider[field].ru, provider[field].pt)}</Kept>
                  </dd>
                </div>
              ))}
            </dl>
            <a
              className="pg-link onboard-link"
              href={provider.url}
              target="_blank"
              rel="noreferrer"
            >
              {t('Public source', 'Публичный источник', 'Fonte pública')} · {provider.name}
              <Arrow way="out" />
            </a>
          </li>
        ))}
      </ul>
      <div className="onboard-foot">
        <a
          className="btn"
          href={`/payment-provider-rfp?country=mozambique${language === 'ru' ? '&lang=ru' : ''}`}
        >
          {t(
            'Prepare an RFP for Mozambique',
            'Подготовить RFP для Мозамбика',
            'Pedido de proposta (em inglês)',
          )}
          <Arrow />
        </a>
      </div>
      {children}
    </section>
  );
}

export function MozambiquePortuguese() {
  return (
    <>
      <header className="mz-bar">
        <Link className="mz-home" to="/">
          <img src="/assets/vladdos-tag.svg" alt="VlaDDoS Network" width="100" height="52" />
        </Link>
        <nav aria-label="Idiomas">
          <span aria-current="true">Português</span>
          <Link to={market.path} hrefLang="en" lang="en">
            English
          </Link>
          <Link to={`${market.path}?lang=ru`} hrefLang="ru" lang="ru">
            Русский
          </Link>
        </nav>
      </header>
      <main id="main" tabIndex={-1} data-public-page="country">
        <header className="pg-country">
          <div className="pg-country-grid">
            <div className="pg-country-copy">
              <p className="pg-dateline">
                <b>África</b>
                <b>MZN</b>
              </p>
              <h1>
                Moçambique{' '}
                <em>
                  <Kept>M-Pesa, e-Mola</Kept>
                </em>
              </h1>
              <p className="pg-country-intro">
                <Kept>{market.description.pt}</Kept>
              </p>
              <div className="pg-actions">
                <a className="btn" href="#mozambique-brief">
                  Pedir ajuda na escolha
                  <Arrow way="down" />
                </a>
                <a className="pg-link" href="#mozambique-providers">
                  Comparar fornecedores
                  <Arrow way="down" />
                </a>
              </div>
            </div>
            <figure className="pg-country-card">
              <span className="pg-market-index" aria-hidden="true">
                <b>MZ</b>
                <i>V</i>
              </span>
              <CountryImpression code="MZ" />
              <figcaption>
                <strong>Moçambique</strong>
                <span>MZN</span>
              </figcaption>
              <span className="pg-market-index pg-market-index-end" aria-hidden="true">
                <b>MZ</b>
                <i>V</i>
              </span>
            </figure>
          </div>
          <span className="pg-country-tag" aria-hidden="true">
            MZ
          </span>
        </header>
        <MozambiqueComparison language="pt" n="01" />
        <section className="pg-band" aria-labelledby="mozambique-ask">
          <ChapterHead
            n="02"
            label="Primeira conversa"
            id="mozambique-ask"
            title="O que confirmar"
            accent="sobre a sua empresa."
          />
          <div className="pg-verify-checks pg-span">
            <ol>
              {mozambiqueQuestions('pt').map((question) => (
                <li key={question}>{question}</li>
              ))}
            </ol>
          </div>
        </section>
        <section className="pg-end" id="mozambique-brief" aria-labelledby="mozambique-brief-title">
          <div className="pg-end-words">
            <h2 id="mozambique-brief-title">
              A sua vez. <em>Quem falta?</em>
            </h2>
            <p>
              Escreva à nossa equipa e deixe um contacto. Lemos cada mensagem e só apresentamos
              empresas com o acordo das duas partes.
            </p>
          </div>
          <PartnerMessage marketLanguage="pt" />
        </section>
      </main>
    </>
  );
}
