import { keptParts } from '../wording';

/* Keeps a name such as M-Pesa on one line. A span does it, so the text that is copied, filed or
   indexed carries no special characters. */
export function Kept({ children }: { children: string }) {
  return keptParts(children).map((part, index) =>
    index % 2 ? (
      <span key={index} className="kept">
        {part}
      </span>
    ) : (
      part
    ),
  );
}
