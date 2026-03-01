export const SEO_QUEUE_NAME = 'seo-traffic';

export interface SeoJobData {
  sessionId: number;
  campaignId: number;
  keyword: string | null;
  domain: string;
  trafficType: string;
  referrerSource: string | null;
  internalClicks: number;
  timeOnLanding: number;
  timeOnSubpage: number;
  deviceType: string;
  proxy?: {
    id: number;
    host: string;
    port: number;
    protocol: string;
    username?: string;
    password?: string;
  };
}

export interface SeoJobResult {
  sessionId: number;
  campaignId: number;
  success: boolean;
  startTime: string;
  endTime: string;
  totalDuration: number;
  deviceUa: string;
  browserVersion: string;
  ipUsed: string;
  googlePageFound: number | null;
  googlePositionFound: number | null;
  fallbackToDirect: boolean;
  referrerUsed: string | null;
  pagesVisited: number;
  errorMessage: string | null;
}
