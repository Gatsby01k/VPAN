export const messageLimit: number;
export function listedRequests(message: string): string[];
export function readMessage(message: string): {
  side: 'unclassified' | 'need' | 'offer';
  industry: string;
  countries: string[];
  capabilities: string[];
  methods: string[];
  intake: {
    industries: string[];
    direction: 'mixed' | 'request' | 'proposal' | 'unknown';
    route: 'check' | 'context' | 'review';
    question: 'entity' | 'market' | 'goal' | '';
  };
};
