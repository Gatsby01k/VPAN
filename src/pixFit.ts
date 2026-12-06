import data from '../shared/pix-fit.json' with { type: 'json' };

export const pixEntityOptions = [
  { id: 'foreign', en: 'Outside Brazil', ru: 'За пределами Бразилии' },
  { id: 'local', en: 'In Brazil', ru: 'В Бразилии' },
] as const;

export const pixSettlementOptions = [
  { id: 'undecided', en: 'Compare settlement options', ru: 'Сравнить варианты' },
  { id: 'abroad', en: 'Account outside Brazil', ru: 'Счёт за пределами Бразилии' },
  { id: 'local', en: 'Account in Brazil', ru: 'Счёт в Бразилии' },
] as const;

export type PixEntity = (typeof pixEntityOptions)[number]['id'];
export type PixSettlement = (typeof pixSettlementOptions)[number]['id'];
type Fit = 'documented' | 'confirm' | 'local-entity-required';
const order: Record<Fit, number> = { documented: 0, confirm: 1, 'local-entity-required': 2 };

export const pixEvidenceDate = data.reviewed;

export function comparePixProviders(entity: PixEntity, settlement: PixSettlement) {
  return data.providers
    .map((provider) => {
      const fitsPublishedModel =
        provider.entityModels[entity] &&
        (settlement === 'undecided' || provider.settlementModels[entity] === settlement);
      const fit: Fit =
        entity === 'foreign' && provider.localEntityRequired
          ? 'local-entity-required'
          : fitsPublishedModel
            ? 'documented'
            : 'confirm';
      return { ...provider, fit };
    })
    .sort((a, b) => order[a.fit] - order[b.fit]);
}
