import { countries, type Language } from './network.ts';

export type Role = 'merchant' | 'provider' | 'affiliate';

export function exampleFor(role: Role, language: Language, id?: string) {
  const country =
    countries.find((item) => item.id === id) ?? countries.find((item) => item.id === 'brazil')!;
  const rail = country.methods[0];
  const market =
    country[language] +
    ' · ' +
    (language === 'ru' && rail === 'Bank transfers' ? 'банковские переводы' : rail);
  const copy = {
    merchant: {
      en: 'We need a PSP to accept payments. Can we sign with a foreign entity and settle abroad?',
      ru: 'Ищем PSP для приёма платежей. Возможны ли расчёты с иностранным юрлицом за рубежом?',
    },
    provider: {
      en: 'We are a PSP. We help merchants accept payments and welcome introductions.',
      ru: 'Мы PSP, предлагаем приём платежей. Открыты для знакомств с мерчантами.',
    },
    affiliate: {
      en: 'I offer merchant introductions to PSPs. Can we agree on attribution and commission terms first?',
      ru: 'Предлагаю знакомство с мерчантами для PSP. Как закрепить за мной клиента и согласовать комиссию?',
    },
  };
  return market + '\n' + copy[role][language];
}
