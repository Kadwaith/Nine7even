export type GuideCategory = 'regular-tee' | 'polo' | 'oversized' | 'hoodie';

export function inferGuideCategory(category?: string): GuideCategory {
  const value = (category ?? '').toLowerCase();
  if (value.includes('polo')) return 'polo';
  if (value.includes('hoodie')) return 'hoodie';
  if (value.includes('oversized')) return 'oversized';
  return 'regular-tee';
}
