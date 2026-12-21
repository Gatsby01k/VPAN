// A short part and what its hyphen joins to it: M-Pesa, e-Mola, QR-код, 18-digit.
const pair = /((?<![\p{L}\p{N}-])[\p{L}\p{N}]{1,3}-\p{L}[\p{L}\p{N}]*)/u;

/* Keeps such a name on one line. A span does it, so the text that is copied, filed or indexed
   carries no special characters. */
export function Kept({ children }: { children: string }) {
  return children.split(pair).map((part, index) =>
    index % 2 ? (
      <span key={index} className="kept">
        {part}
      </span>
    ) : (
      part
    ),
  );
}
