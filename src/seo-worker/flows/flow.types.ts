export enum FlowType {
  GOOGLE_SEARCH = 'GOOGLE_SEARCH',
  DIRECT = 'DIRECT',
  SOCIAL_REFER = 'SOCIAL_REFER',
}

export interface FlowConfig {
  url: string;
  keyword?: string;
  dwellSeconds: number;
  internalLinksCount: number;
}

export interface FlowResult {
  success: boolean;
  flow: FlowType;
  url: string;
  durationMs: number;
  pagesVisited: number;
  blockedByCaptcha: boolean;
  error?: string;
}
