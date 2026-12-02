"use client";

import { useEffect, useRef } from "react";
import { ANALYTICS_EVENTS, trackEvent } from "@/lib/analytics";

export function PartnerPageAnalytics() {
  const tracked = useRef(false);

  useEffect(() => {
    if (tracked.current) return;
    tracked.current = true;
    trackEvent(ANALYTICS_EVENTS.partnerPageView, { page_type: "partner_landing" });
  }, []);

  return null;
}

export function PartnerSignupLink({
  href,
  partnerType,
  children,
  className,
}: {
  href: string;
  partnerType: "property" | "service";
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <a
      href={href}
      className={className}
      onClick={() =>
        trackEvent(ANALYTICS_EVENTS.partnerSignupClick, {
          partner_type: partnerType,
          link_destination: href.split("?")[0],
        })
      }
    >
      {children}
    </a>
  );
}
