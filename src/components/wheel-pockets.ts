/* The pockets of the cover's roulette, in order round the rotor: the house pocket, then the
   network's fifteen markets, alternating regions as a wheel alternates colours. */
export const housePocket = 'V';
export const pocketCodes = [
  housePocket,
  'IN',
  'BR',
  'KE',
  'ID',
  'MX',
  'NG',
  'PH',
  'CO',
  'GH',
  'TH',
  'PE',
  'TZ',
  'ZA',
  'MZ',
  'UG',
] as const;
// Pockets start a little past the rotor's zero, where the painted sectors begin.
export const pocketOffset = 0.2;
