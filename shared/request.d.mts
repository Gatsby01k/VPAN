type Language = 'en' | 'ru';
type Named = { id: string; en: string; ru: string };
// A request as the desk's report gives it, with its profile and attribution already parsed.
type Request = Record<string, any>;
export const siteSections: Record<string, readonly [en: string, ru: string]>;
export const contactLinks: (contacts: unknown) => { contact: string; href: string }[];
export function requestWords(language: Language): {
  queues: Record<string, string>;
  list: (ids: unknown, items: readonly Named[]) => string;
  methods: (names: string[] | undefined) => string;
  wants: (request: Request) => string;
};
export function requestFacts(
  request: Request,
  language: Language,
  site?: string,
): { id: string; name: string; text: string }[];
