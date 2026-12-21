import type { Language } from './network.ts';
import { plain } from './wording.ts';

/** A table as a spreadsheet file: commas in English, semicolons in Russian (what Excel expects
    in a Russian locale), with a byte-order mark so Excel reads the text as UTF-8. */
export function csvText(rows: readonly (readonly (string | number)[])[], language: Language) {
  const separator = language === 'ru' ? ';' : ',';
  const cell = (value: string | number) => {
    const text = plain(String(value));
    return /[",;\r\n]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text;
  };
  return '\ufeff' + rows.map((row) => row.map(cell).join(separator)).join('\r\n');
}

/** Hands the file to the browser's download, without a round trip to any server. */
export function saveCsv(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
