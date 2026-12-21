import { SignatureArrow } from '../components/ConnectionProtocol';
import type { Source } from './railData';

/** The page a fact was read on. */
export function SourceLink({ source }: { source: Source }) {
  return (
    <a href={source.url ?? source.press} target="_blank" rel="noreferrer">
      {source.name} <SignatureArrow />
    </a>
  );
}
