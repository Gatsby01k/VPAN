import pixEvidence from '../shared/pix-fit.json' with { type: 'json' };
import evidence from '../shared/provider-fit-evidence.json' with { type: 'json' };

export type FitEntity = 'local' | 'foreign';
export type FitSettlement = 'local' | 'abroad' | 'undecided';
export type FitSetup = { entity: FitEntity; settlement: FitSettlement };

type Copy = { en: string; ru: string };
type Provider = {
  id: string;
  name: string;
  localEntityRequired?: boolean;
  entityModels: Record<FitEntity, boolean>;
  settlementModels: Record<FitEntity, string | null>;
  entity: Copy;
  settlement: Copy;
  firstQuestion: Copy;
  sources: (Copy & { url: string })[];
};
type Review = { reviewed: string; providers: Provider[] };
type Fit = 'documented' | 'confirm' | 'local-entity-required';

export const providerEvidence: Record<string, Review | undefined> = {
  'brazil-pix': pixEvidence,
  ...evidence,
};

export function readFitSetup(params: URLSearchParams): FitSetup {
  const settlement = params.get('settlement');
  return {
    entity: params.get('entity') === 'local' ? 'local' : 'foreign',
    settlement: settlement === 'local' || settlement === 'abroad' ? settlement : 'undecided',
  };
}

const order: Record<Fit, number> = { documented: 0, confirm: 1, 'local-entity-required': 2 };
export function compareProviders(review: Review | undefined, { entity, settlement }: FitSetup) {
  return (review?.providers ?? [])
    .map((provider) => {
      const model =
        provider.entityModels[entity] &&
        (settlement === 'undecided' || provider.settlementModels[entity] === settlement);
      const fit: Fit =
        entity === 'foreign' && provider.localEntityRequired
          ? 'local-entity-required'
          : model
            ? 'documented'
            : 'confirm';
      return { ...provider, fit };
    })
    .sort((a, b) => order[a.fit] - order[b.fit]);
}
