import type { Collection, Product, ProductVariant } from '@/types';

const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'] as const;

interface ColorSpec {
  name: string;
  hex: string;
}

function createVariants(
  prefix: string,
  colors: ColorSpec[],
  outOfStockSizes: string[] = []
): ProductVariant[] {
  const variants: ProductVariant[] = [];
  for (const color of colors) {
    for (const size of SIZES) {
      const code = color.name.slice(0, 3).toUpperCase();
      const isOut = outOfStockSizes.includes(size);
      variants.push({
        id: `${prefix}-${code.toLowerCase()}-${size.toLowerCase()}`,
        sku: `N7-${prefix.toUpperCase()}-${code}-${size}`,
        size,
        colorName: color.name,
        colorHex: color.hex,
        stockQuantity: isOut ? 0 : size === 'XS' || size === 'XXL' ? 4 : 12,
      });
    }
  }
  return variants;
}

const COLORS = {
  black: { name: 'Black', hex: '#0A0A0A' },
  charcoal: { name: 'Charcoal', hex: '#2C2C2C' },
  offWhite: { name: 'Off-White', hex: '#F5F3EF' },
  olive: { name: 'Olive', hex: '#4F583D' },
  sand: { name: 'Sand', hex: '#C8B9A6' },
} satisfies Record<string, ColorSpec>;

export const SAMPLE_COLLECTIONS: Collection[] = [
  {
    id: 'col-new-arrivals',
    slug: 'new-arrivals',
    name: 'New Arrivals',
    description: 'Drop 09 — Architectural silhouettes and heavyweight organic cotton essentials.',
    imageUrl: '/images/hero-desktop.png',
    isVisible: true,
    sortOrder: 1,
  },
  {
    id: 'col-t-shirts',
    slug: 't-shirts',
    name: 'T-Shirts',
    description: 'Pre-shrunk combed cotton tees engineered for structured everyday drape.',
    imageUrl: '/images/cat-tshirts.png',
    isVisible: true,
    sortOrder: 2,
  },
  {
    id: 'col-polos',
    slug: 'polos',
    name: 'Polos',
    description: 'Fine-gauge knitted polos balancing minimal collars with relaxed tailoring.',
    imageUrl: '/images/cat-polos.png',
    isVisible: true,
    sortOrder: 3,
  },
  {
    id: 'col-oversized',
    slug: 'oversized',
    name: 'Oversized',
    description: 'Dropped-shoulder boxy cuts crafted in 280–360GSM heavyweight jersey.',
    imageUrl: '/images/cat-oversized.png',
    isVisible: true,
    sortOrder: 4,
  },
  {
    id: 'col-hoodies',
    slug: 'hoodies',
    name: 'Hoodies',
    description: 'Double-layered hoods and loopback French terry outerwear staples.',
    imageUrl: '/images/cat-hoodies.png',
    isVisible: true,
    sortOrder: 5,
  },
  {
    id: 'col-pants',
    slug: 'pants',
    name: 'Pants',
    description: 'Utilitarian cargo trousers, studio trackpants, and structured shorts.',
    imageUrl: '/images/prod-utility-cargo-pants.png',
    isVisible: true,
    sortOrder: 6,
  },
];

export const SAMPLE_PRODUCTS: Product[] = [
  {
    id: 'prod-essential-oversized-tee',
    slug: 'essential-oversized-tee',
    name: 'Essential Oversized Tee',
    description:
      'Sample catalog item: Crafted from 280GSM pre-shrunk combed cotton. Boxy fit, dropped shoulders, and structured mockneck collar for a clean architectural drape.',
    fitAndSize:
      'Relaxed boxy fit with dropped shoulder seams. Take your regular size for the intended drape, or size down for a closer fit.',
    fabricAndCare:
      '100% combed cotton (280GSM). Machine wash cold inside-out with like colors. Dry flat in shade; do not tumble dry.',
    priceInr: 1299,
    collectionId: 'col-oversized',
    category: 'Oversized',
    images: [
      '/images/pdp-essential-tee-main.png',
      '/images/pdp-essential-tee-1.png',
      '/images/pdp-essential-tee-2.png',
      '/images/pdp-essential-tee-3.png',
      '/images/pdp-essential-tee-4.png',
    ],
    variants: createVariants('eot', [COLORS.black, COLORS.charcoal, COLORS.offWhite]),
    isFeatured: true,
    isNewArrival: true,
    isBestSeller: false,
    isAvailable: true,
    isSample: true,
    createdAt: '2026-11-28T10:00:00Z',
  },
  {
    id: 'prod-097-heavyweight-tee',
    slug: '097-heavyweight-tee',
    name: '097 Heavyweight Tee',
    description:
      'Sample catalog item: Signature heavyweight crew tee with reinforced rib collar and dense 300GSM interlock finish.',
    fitAndSize: 'Boxy studio cut with slightly elongated sleeves.',
    fabricAndCare: '100% organic cotton jersey (300GSM). Cold gentle wash; low iron.',
    priceInr: 1499,
    collectionId: 'col-t-shirts',
    category: 'T-Shirts',
    images: ['/images/prod-097-heavyweight-tee.png', '/images/pdp-essential-tee-1.png'],
    variants: createVariants('097h', [COLORS.charcoal, COLORS.black, COLORS.offWhite]),
    isFeatured: true,
    isNewArrival: true,
    isBestSeller: false,
    isAvailable: true,
    isSample: true,
    createdAt: '2026-11-27T10:00:00Z',
  },
  {
    id: 'prod-utility-cargo-pants',
    slug: 'utility-cargo-pants',
    name: 'Utility Cargo Pants',
    description:
      'Sample catalog item: Multi-pocket utility trousers in washed cotton twill with articulated knees and concealed drawcord hems.',
    fitAndSize: 'Relaxed straight-leg silhouette with adjustable waist tabs.',
    fabricAndCare: '100% cotton ripstop twill (320GSM). Cold wash separately.',
    priceInr: 2999,
    collectionId: 'col-pants',
    category: 'Pants',
    images: ['/images/prod-utility-cargo-pants.png', '/images/prod-archival-studio-trousers.png'],
    variants: createVariants('ucp', [COLORS.charcoal, COLORS.black]),
    isFeatured: true,
    isNewArrival: true,
    isBestSeller: false,
    isAvailable: true,
    isSample: true,
    createdAt: '2026-11-26T10:00:00Z',
  },
  {
    id: 'prod-archival-pullover-hoodie',
    slug: 'archival-pullover-hoodie',
    name: 'Archival Pullover Hoodie',
    description:
      'Sample catalog item: Double-hooded pullover constructed from 420GSM loopback French terry with tonal bar-tack stitching.',
    fitAndSize: 'Oversized cropped torso with structured rib cuffs.',
    fabricAndCare: '100% loopback organic cotton (420GSM). Cold gentle wash.',
    priceInr: 3499,
    collectionId: 'col-hoodies',
    category: 'Hoodies',
    images: ['/images/prod-archival-pullover-hoodie.png', '/images/prod-core-oversized-hoodie.png'],
    variants: createVariants('aph', [COLORS.offWhite, COLORS.black]),
    isFeatured: true,
    isNewArrival: true,
    isBestSeller: false,
    isAvailable: true,
    isSample: true,
    createdAt: '2026-11-25T10:00:00Z',
  },
  {
    id: 'prod-097-mockneck-tee',
    slug: '097-mockneck-tee',
    name: '097 Mockneck Tee',
    description:
      'Sample catalog item: Clean high-collar mockneck silhouette tailored from enzyme-washed heavyweight jersey.',
    fitAndSize: 'Structured boxy fit; mockneck sits flush at collarbone.',
    fabricAndCare: '100% combed cotton (280GSM). Wash cold; dry flat.',
    priceInr: 1499,
    collectionId: 'col-t-shirts',
    category: 'T-Shirts',
    images: ['/images/prod-097-mockneck-tee.png', '/images/prod-signature-mockneck-tee.png'],
    variants: createVariants('097m', [COLORS.charcoal, COLORS.black]),
    isFeatured: false,
    isNewArrival: true,
    isBestSeller: false,
    isAvailable: true,
    isSample: true,
    createdAt: '2026-11-24T10:00:00Z',
  },
  {
    id: 'prod-raw-seam-boxy-tee',
    slug: 'raw-seam-boxy-tee',
    name: 'Raw Seam Boxy Tee',
    description:
      'Sample catalog item: Exposed flatlock shoulder seam tee in garment-dyed olive and deep charcoal.',
    fitAndSize: 'Wide boxy cut with dropped shoulders.',
    fabricAndCare: '100% ring-spun cotton (270GSM). Machine wash cold.',
    priceInr: 1699,
    collectionId: 'col-oversized',
    category: 'Oversized',
    images: ['/images/prod-raw-seam-boxy-tee.png', '/images/prod-raw-structural-tee.png'],
    variants: createVariants('rsbt', [COLORS.olive, COLORS.black]),
    isFeatured: true,
    isNewArrival: false,
    isBestSeller: true,
    isAvailable: true,
    isSample: true,
    createdAt: '2026-11-23T10:00:00Z',
  },
  {
    id: 'prod-knitted-drop-polo',
    slug: 'knitted-drop-polo',
    name: 'Knitted Drop Polo',
    description:
      'Sample catalog item: Textured 12-gauge knit polo featuring tonal corozo buttons and a clean open placket.',
    fitAndSize: 'Relaxed shoulder fit with ribbed waist trim.',
    fabricAndCare: '100% breathable combed cotton knit. Hand wash or gentle cycle; dry flat.',
    priceInr: 2299,
    collectionId: 'col-polos',
    category: 'Polos',
    images: ['/images/prod-knitted-drop-polo.png', '/images/prod-drop-knitted-polo-cream.png'],
    variants: createVariants('kdp', [COLORS.offWhite, COLORS.sand, COLORS.black]),
    isFeatured: true,
    isNewArrival: false,
    isBestSeller: true,
    isAvailable: true,
    isSample: true,
    createdAt: '2026-11-22T10:00:00Z',
  },
  {
    id: 'prod-signature-mockneck-tee',
    slug: 'signature-mockneck-tee',
    name: 'Signature Mockneck Tee',
    description:
      'Sample catalog item: Matte black heavyweight mockneck tee built for layering or solo wear.',
    fitAndSize: 'Regular-relaxed block; true to size.',
    fabricAndCare: '100% combed cotton (280GSM). Wash cold inside-out.',
    priceInr: 1499,
    collectionId: 'col-t-shirts',
    category: 'T-Shirts',
    images: ['/images/prod-signature-mockneck-tee.png', '/images/pdp-essential-tee-main.png'],
    variants: createVariants('smt', [COLORS.black, COLORS.offWhite]),
    isFeatured: false,
    isNewArrival: false,
    isBestSeller: true,
    isAvailable: true,
    isSample: true,
    createdAt: '2026-11-21T10:00:00Z',
  },
  {
    id: 'prod-drape-studio-trackpants',
    slug: 'drape-studio-trackpants',
    name: 'Drape Studio Trackpants',
    description:
      'Sample catalog item: Heavyweight fleece trackpants with clean pintuck front seams and elastic ankle cuffs.',
    fitAndSize: 'Relaxed tapered leg with internal drawcord.',
    fabricAndCare: '100% brushed cotton fleece (380GSM). Cold wash.',
    priceInr: 2799,
    collectionId: 'col-pants',
    category: 'Pants',
    images: ['/images/prod-drape-studio-trackpants.png'],
    variants: createVariants('dst', [COLORS.charcoal]),
    isFeatured: false,
    isNewArrival: false,
    isBestSeller: true,
    isAvailable: true,
    isSample: true,
    createdAt: '2026-11-20T10:00:00Z',
  },
  {
    id: 'prod-raw-structural-tee',
    slug: 'raw-structural-tee',
    name: 'Raw Structural Tee',
    description:
      'Sample catalog item: Minimalist off-white heavyweight tee with clean binded collar and crisp architectural hem.',
    fitAndSize: 'Boxy cropped length.',
    fabricAndCare: '100% organic cotton (260GSM). Machine wash cold.',
    priceInr: 1299,
    collectionId: 'col-t-shirts',
    category: 'T-Shirts',
    images: ['/images/prod-raw-structural-tee.png', '/images/prod-097-heavyweight-tee.png'],
    variants: createVariants('rst', [COLORS.offWhite, COLORS.black]),
    isFeatured: false,
    isNewArrival: false,
    isBestSeller: true,
    isAvailable: true,
    isSample: true,
    createdAt: '2026-11-19T10:00:00Z',
  },
  {
    id: 'prod-core-oversized-hoodie',
    slug: 'core-oversized-hoodie',
    name: 'Core Oversized Hoodie',
    description:
      'Sample catalog item: Jet black core hoodie with seamless kangaroo pocket and structured double-lined hood.',
    fitAndSize: 'Generous oversized fit.',
    fabricAndCare: '100% organic loopback cotton (400GSM). Cold wash.',
    priceInr: 3299,
    collectionId: 'col-hoodies',
    category: 'Hoodies',
    images: ['/images/prod-core-oversized-hoodie.png', '/images/prod-archival-pullover-hoodie.png'],
    variants: createVariants('coh', [COLORS.black, COLORS.charcoal]),
    isFeatured: false,
    isNewArrival: false,
    isBestSeller: true,
    isAvailable: true,
    isSample: true,
    createdAt: '2026-11-18T10:00:00Z',
  },
  {
    id: 'prod-archival-studio-trousers',
    slug: 'archival-studio-trousers',
    name: 'Archival Studio Trousers',
    description:
      'Sample catalog item: Wide-leg pleated studio cargo trousers in stone-washed sand twill.',
    fitAndSize: 'Wide relaxed drape.',
    fabricAndCare: '100% cotton twill (300GSM). Gentle cold wash.',
    priceInr: 2999,
    collectionId: 'col-pants',
    category: 'Pants',
    images: ['/images/prod-archival-studio-trousers.png'],
    variants: createVariants('ast', [COLORS.sand, COLORS.olive]),
    isFeatured: false,
    isNewArrival: false,
    isBestSeller: true,
    isAvailable: true,
    isSample: true,
    createdAt: '2026-11-17T10:00:00Z',
  },
  {
    id: 'prod-knitted-mockneck-zip',
    slug: 'knitted-mockneck-zip',
    name: 'Knitted Mockneck Zip',
    description:
      'Sample catalog item: Half-zip textured boucle knit pullover with custom matte metal zipper pull.',
    fitAndSize: 'Relaxed studio silhouette.',
    fabricAndCare: 'Cotton-blend boucle knit. Dry flat after cold hand wash.',
    priceInr: 3499,
    collectionId: 'col-polos',
    category: 'Polos',
    images: ['/images/prod-knitted-mockneck-zip.png'],
    variants: createVariants('kmz', [COLORS.sand]),
    isFeatured: false,
    isNewArrival: false,
    isBestSeller: true,
    isAvailable: true,
    isSample: true,
    createdAt: '2026-11-16T10:00:00Z',
  },
  {
    id: 'prod-archival-boxy-crewneck',
    slug: 'archival-boxy-crewneck',
    name: 'Archival Boxy Crewneck',
    description:
      'Sample catalog item: Heavyweight charcoal crewneck sweatshirt featuring gusseted side panels.',
    fitAndSize: 'Boxy shoulder drop.',
    fabricAndCare: '100% loopback French terry (380GSM). Cold wash.',
    priceInr: 2499,
    collectionId: 'col-hoodies',
    category: 'Hoodies',
    images: ['/images/prod-archival-boxy-crewneck.png'],
    variants: createVariants('abc', [COLORS.charcoal]),
    isFeatured: false,
    isNewArrival: false,
    isBestSeller: false,
    isAvailable: true,
    isSample: true,
    createdAt: '2026-11-15T10:00:00Z',
  },
  {
    id: 'prod-signature-cargo-shorts',
    slug: 'signature-cargo-shorts',
    name: 'Signature Cargo Shorts',
    description:
      'Sample catalog item: Above-knee utility cargo shorts with bellow pockets and clean tonal stitching.',
    fitAndSize: 'Relaxed mid-thigh cut.',
    fabricAndCare: '100% organic cotton twill. Machine wash cold.',
    priceInr: 1899,
    collectionId: 'col-pants',
    category: 'Pants',
    images: ['/images/prod-signature-cargo-shorts.png'],
    variants: createVariants('scs', [COLORS.offWhite, COLORS.sand]),
    isFeatured: false,
    isNewArrival: false,
    isBestSeller: false,
    isAvailable: true,
    isSample: true,
    createdAt: '2026-11-14T10:00:00Z',
  },
];

export function getProductBySlug(slug: string): Product | undefined {
  return SAMPLE_PRODUCTS.find((p) => p.slug === slug);
}

export function getCollectionBySlug(slug: string): Collection | undefined {
  return SAMPLE_COLLECTIONS.find((c) => c.slug === slug);
}

export function getRelatedProducts(product: Product, count = 4): Product[] {
  const sameCategory = SAMPLE_PRODUCTS.filter(
    (p) => p.id !== product.id && p.category === product.category
  );
  const others = SAMPLE_PRODUCTS.filter(
    (p) => p.id !== product.id && p.category !== product.category
  );
  return [...sameCategory, ...others].slice(0, count);
}
