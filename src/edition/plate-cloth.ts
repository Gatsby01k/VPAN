/* Every plate has the cloth on its left and paper on its right, and the tear between them runs its
   own way. These are the places of that tear on the lower half of a drawing 1536 by 1024, one every
   40 pixels down from 480. A cover keeps the cloth whole down to the page's own torn edge, ends
   that edge where the cloth ends, and lets the paper beside it fade into the page (pages.css). */
const tears: Record<string, readonly number[]> = {
  network: [730, 726, 738, 778, 791, 825, 848, 871, 880, 887, 888, 893, 894, 907],
  markets: [823, 795, 804, 864, 881, 883, 872, 859, 840, 835, 824, 825, 806, 810],
  industries: [831, 833, 833, 859, 857, 863, 864, 872, 872, 861, 847, 823, 798, 769],
  knowledge: [812, 816, 821, 821, 816, 807, 799, 769, 750, 751, 741, 718, 698, 721],
  about: [832, 814, 802, 804, 800, 785, 804, 752, 754, 742, 757, 747, 693, 677],
  fees: [784, 802, 810, 838, 860, 876, 890, 906, 913, 914, 901, 882, 876, 870],
  rfp: [788, 770, 788, 734, 718, 704, 693, 699, 723, 745, 746, 751, 790, 806],
  'provider-fit': [758, 759, 760, 771, 790, 791, 806, 814, 822, 826, 835, 834, 863, 884],
  // The workspace's plate is 1586 by 992, brought to the same width.
  workspace: [659, 620, 591, 562, 547, 525, 513, 497, 484, 489, 479, 470, 462, 454],
  '404': [776, 777, 767, 784, 771, 753, 736, 731, 702, 655, 623, 574, 575, 573],
};
const drawing = 1536;

/** The cloth of a plate near its foot, as a mask, and where it ends at the very foot. The mask is as
    wide as the drawing and an eighth higher: the page's torn edge hangs below the plate. */
export function clothOf(art: string) {
  const tear = tears[art];
  if (!tear) return {};
  const edge = tear.map((x, i) => `${x + 12} ${480 + i * 40}`).join('L');
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${drawing}' height='1152'><path d='M-400 480H${tear[0]}L${edge}V1552H-400Z' stroke='#000' stroke-width='18' stroke-opacity='.5' stroke-linejoin='round'/></svg>`;
  return {
    '--pg-cloth': `url("data:image/svg+xml,${encodeURIComponent(svg)}")`,
    // A share of the drawing's width.
    '--pg-tear': (tear[11] / drawing).toFixed(3),
  };
}
