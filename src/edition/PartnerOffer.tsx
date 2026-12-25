import type { ReactNode } from 'react';
import { Arrow } from '../components/Ink';
import { useLocale } from '../locale';
import { label } from '../network';
import { partnerOffer, type OfferPlace, type PartnerProgram, type Reader } from '../partnerOffers';
import { bound } from '../wording';
import { Kept } from './Kept';
import './offer-line.css';

/** The programmes that can be offered: the build leaves out those without a link. */
export const offeredPrograms = __PARTNERS__;

/** A partner's link: said to be one to search engines, and counted under its name and place. Where
    the partner is named right above it, the text can be shorter. */
export function PartnerLink({
  program,
  place,
  className = 'btn',
  children,
}: {
  program: PartnerProgram;
  place: OfferPlace;
  className?: string;
  children?: ReactNode;
}) {
  const { language } = useLocale();
  const action = label(program.action, language);
  return (
    <a
      className={className}
      href={program.link}
      target="_blank"
      rel="sponsored noopener"
      data-partner={program.id}
      data-place={place}
      aria-label={children ? action : undefined}
    >
      {children ?? bound(action)}
      <Arrow way="out" />
    </a>
  );
}

/** Stands by every partner's link, or once by several of them. */
export function RewardNote({ several = false }: { several?: boolean }) {
  const { t } = useLocale();
  return (
    <p className="reward-note">
      {several
        ? t(
            'If you become a customer through one of these links, we may earn a reward.',
            'Если вы станете клиентом по одной из этих ссылок, мы можем получить вознаграждение.',
          )
        : t(
            'If you become a customer through this link, we may earn a reward.',
            'Если вы станете клиентом по этой ссылке, мы можем получить вознаграждение.',
          )}{' '}
      {t('It never changes the order of a comparison.', 'На порядок в сравнениях это не влияет.')}
    </p>
  );
}

/** One partner's offer beside a result, in one sentence; a small one closes a receipt. Where no
    programme with a link suits the reader, nothing stands here. */
export function PartnerOffer({
  place,
  className = '',
  small = false,
  ...reader
}: Reader & { place: OfferPlace; className?: string; small?: boolean }) {
  const { t, language } = useLocale();
  const program = partnerOffer(reader, offeredPrograms);
  if (!program) return null;
  const [before, after] = bound(label(program.text, language)).split(program.name);
  return (
    <aside
      className={['offer-line', small && 'offer-small', className].filter(Boolean).join(' ')}
      aria-label={t('Partner offer', 'Предложение партнёра')}
    >
      <p className="offer-line-text">
        {before}
        <em>{program.name}</em>
        <Kept>{after}</Kept>
      </p>
      <div className="offer-line-way">
        <PartnerLink
          program={program}
          place={place}
          className={small ? 'pg-link' : 'btn btn-quiet'}
        />
        <RewardNote />
      </div>
    </aside>
  );
}
