declare module "brand-footer-kit" {
  type Link = { label: string; url: string };
  export type BrandData = {
    brand: { name: string; home: string; github?: string; tagline?: string };
    owner?: { name: string; bio?: string; avatar?: string; links: Link[] };
    tools?: { name: string; blurb?: string; url: string }[];
  };
  export function createBrandFooter(data: BrandData): {
    html: (o?: { currentUrl?: string }) => string;
    css: () => string;
    ownerCard: (o?: { currentUrl?: string }) => string;
  };
  export function createBrandSource(
    url: string,
    o?: { fallback?: BrandData; ttlMs?: number; timeoutMs?: number; fetchImpl?: unknown },
  ): { get: () => Promise<BrandData> };
}
