import Script from 'next/script';

const GA_MEASUREMENT_ID_PATTERN = /^G-[A-Z0-9]{4,20}$/i;

/**
 * Reads and validates the GA4 Measurement ID so unconfigured or malformed values never inject scripts.
 */
export function getGaMeasurementId(): string | null {
  const raw = process.env.NEXT_PUBLIC_GA_ID?.trim();
  if (!raw || !GA_MEASUREMENT_ID_PATTERN.test(raw)) {
    return null;
  }
  return raw;
}

/**
 * Loads Google Analytics 4 via gtag.js after hydration without opting routes out of static prerendering.
 */
export function GoogleAnalytics() {
  const gaId = getGaMeasurementId();
  if (!gaId) {
    return null;
  }

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
        strategy="afterInteractive"
      />
      <Script id="google-analytics" strategy="afterInteractive">
        {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', ${JSON.stringify(gaId)});`}
      </Script>
    </>
  );
}
