import { PartnerMessage } from '../components/PartnerMessage';
import { Link } from 'react-router-dom';
import market from '../../shared/mozambique.json';
import './mozambique.css';

type MarketLanguage = 'en' | 'ru' | 'pt';
const translate = (language: MarketLanguage) => (en: string, ru: string, pt: string) =>
  ({ en, ru, pt })[language];
const fields = ['collections', 'payouts', 'settlement'] as const;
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
      <section id="mozambique-brief">
        <h2>{t('Message the network', 'Напишите нам', 'Escreva à nossa equipa')}</h2>
        <PartnerMessage marketLanguage={language} />
      </section>
    </div>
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
