import { countries, label, regions, type Language } from '../network';

/** Every market as options for a select, grouped by region. */
export function MarketOptions({ language }: { language: Language }) {
  return regions.map((region) => (
    <optgroup key={region.id} label={label(region, language)}>
      {countries
        .filter((market) => market.region === region.id)
        .map((market) => (
          <option key={market.id} value={market.id}>
            {label(market, language)}
          </option>
        ))}
    </optgroup>
  ));
}
