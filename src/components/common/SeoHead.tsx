import { useEffect } from 'react';
import { env } from '@/services/env';

interface SeoHeadProps {
  title: string;
  description: string;
  canonicalPath?: string;
  ogImage?: string;
  ogType?: 'website' | 'product';
  noIndex?: boolean;
  structuredData?: Record<string, unknown> | Array<Record<string, unknown>>;
}

function setMetaTag(attr: 'name' | 'property', key: string, content: string): void {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attr, key);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

function removeMetaTag(attr: 'name' | 'property', key: string): void {
  const element = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (element) {
    element.remove();
  }
}

export function SeoHead({
  title,
  description,
  canonicalPath,
  ogImage = '/images/hero-desktop.png',
  ogType = 'website',
  noIndex = false,
  structuredData,
}: SeoHeadProps) {
  const serializedJsonLd = structuredData ? JSON.stringify(structuredData) : '';

  useEffect(() => {
    const fullTitle = title.includes('NINE7EVEN') ? title : `${title} | NINE7EVEN®`;
    document.title = fullTitle;

    const currentPath = canonicalPath ?? window.location.pathname;
    const normalizedPath = currentPath.startsWith('/') ? currentPath : `/${currentPath}`;
    const canonicalUrl = `${env.siteUrl}${normalizedPath}`;
    const resolvedOgImage = ogImage.startsWith('http') ? ogImage : `${env.siteUrl}${ogImage}`;

    setMetaTag('name', 'description', description);

    if (noIndex) {
      setMetaTag('name', 'robots', 'noindex, nofollow');
    } else {
      removeMetaTag('name', 'robots');
    }

    if (env.gscVerification) {
      setMetaTag('name', 'google-site-verification', env.gscVerification);
    }

    let canonicalLink = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.setAttribute('href', canonicalUrl);

    setMetaTag('property', 'og:site_name', 'NINE7EVEN®');
    setMetaTag('property', 'og:title', fullTitle);
    setMetaTag('property', 'og:description', description);
    setMetaTag('property', 'og:type', ogType);
    setMetaTag('property', 'og:url', canonicalUrl);
    setMetaTag('property', 'og:image', resolvedOgImage);

    setMetaTag('name', 'twitter:card', 'summary_large_image');
    setMetaTag('name', 'twitter:title', fullTitle);
    setMetaTag('name', 'twitter:description', description);
    setMetaTag('name', 'twitter:image', resolvedOgImage);

    const jsonLdId = 'nine7even-structured-data';
    const existingScript = document.getElementById(jsonLdId);
    if (serializedJsonLd) {
      const script = existingScript ?? document.createElement('script');
      script.id = jsonLdId;
      script.setAttribute('type', 'application/ld+json');
      script.textContent = serializedJsonLd;
      if (!existingScript) {
        document.head.appendChild(script);
      }
    } else if (existingScript) {
      existingScript.remove();
    }
  }, [title, description, canonicalPath, ogImage, ogType, noIndex, serializedJsonLd]);

  return null;
}
