export const GA_MEASUREMENT_ID = typeof process !== "undefined" ? process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? "" : "";
export type AnalyticsParams = Record<string, string | number | boolean | undefined>;
export const ANALYTICS_EVENTS = {
  partnerPageView: "partner_page_view",
  partnerSignupClick: "partner_signup_click",
  partnerFormStart: "partner_form_start",
  partnerFormSubmit: "partner_form_submit",
  whatsappClick: "whatsapp_click",
  lodgingInquiry: "lodging_inquiry",
} as const;
export const ANALYTICS_CONSENT_EVENT = "vivian:analytics-consent";
export function analyticsAllowed() { return typeof window !== "undefined" && window.localStorage.getItem("vivian.analytics.consent") === "granted"; }
export function isOfficialHost() { return typeof window !== "undefined" && (window.location.hostname === "viviantour.com.br" || window.location.hostname === "www.viviantour.com.br"); }
export function trackEvent(name: string, params: AnalyticsParams = {}) {
  if (!analyticsAllowed() || typeof window === "undefined" || !isOfficialHost()) return false;
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || ((...args) => window.dataLayer?.push(args));
  window.gtag("event", name, Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined)));
  return true;
}
declare global { interface Window { gtag?: (...args: unknown[]) => void; dataLayer?: unknown[]; } }
