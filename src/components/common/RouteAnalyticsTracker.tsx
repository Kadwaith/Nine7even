import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { initAnalytics, trackPageView } from '@/services/analytics';

export function RouteAnalyticsTracker() {
  const { pathname, search } = useLocation();

  useEffect(() => {
    initAnalytics();
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      trackPageView(`${pathname}${search}`, document.title);
    }, 50);
    return () => window.clearTimeout(timer);
  }, [pathname, search]);

  return null;
}
