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
  subpageDwellSeconds: number;
}

export interface FlowResult {
  success: boolean;
  flow: FlowType;
  url: string;
  durationMs: number;
  pagesVisited: number;
  blockedByCaptcha: boolean;
  error?: string;
  // Extended fields for SeoJobResult mapping
  googlePageFound?: number;
  googlePositionFound?: number;
  fallbackToDirect?: boolean;
  referrerUsed?: string;
}
