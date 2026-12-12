import type { Collection, Product } from '@/types';
import { slugifyTerm } from '@/utils/slug';

export interface NavCategoryLink {
  label: string;
  to: string;
  slug: string;
}

/**
 * Builds deduplicated storefront collection & product category links ordered by CMS visibility and sort order.
 */
export function buildCategoryLinks(
  collections: Collection[],
  products: Product[],
  maxItems?: number
): NavCategoryLink[] {
  const seenSlugs = new Set<string>(['new-arrivals']);
  const items: NavCategoryLink[] = [];

  for (const col of collections) {
    if (!col.isVisible) continue;
    const slug = slugifyTerm(col.slug || col.name);
    if (!slug || seenSlugs.has(slug)) continue;
    seenSlugs.add(slug);
    items.push({
      label: col.name.toUpperCase(),
      to: `/collections/${col.slug}`,
      slug,
    });
  }

  for (const prod of products) {
    const slug = slugifyTerm(prod.category);
    if (!slug || seenSlugs.has(slug)) continue;
    seenSlugs.add(slug);
    items.push({
      label: prod.category.toUpperCase(),
      to: `/collections/${slug}`,
      slug,
    });
  }

  return typeof maxItems === 'number' ? items.slice(0, maxItems) : items;
}
