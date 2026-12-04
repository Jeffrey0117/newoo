// 站長卡(brand-footer-kit):頁尾上方放「切版職人」那張卡。
// 清單在作品站的 brand.json,改那一份各站就跟著變。
// 伺服器端渲染進 HTML(爬蟲看得到);Next 的 fetch 快取 10 分鐘。
// 連不到就用內建那份,頁面永遠有卡、不會因此出錯。
import { createBrandFooter, createBrandSource, type BrandData } from "brand-footer-kit";
import { text } from "./owner-card.text";

const BRAND_URL = process.env.BRAND_LIST_URL || "https://jeffrey0117.github.io/brand.json";
const REVALIDATE_S = 600;

type FetchLike = (url: string, init?: RequestInit) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>;

// 只覆寫 kit 的顏色變數,配 newoo 的米白底
const NEWOO_COLOURS =
  ".newoo-owner-wrap .bfk-owner{--bfk-fg:#111110;--bfk-muted:rgba(17,17,16,.55);--bfk-line:#e9e6e1;--bfk-card:#fff;--bfk-accent:#ff5a1f;max-width:none}";

const nextFetch: FetchLike = (url, init) =>
  fetch(url, { ...init, next: { revalidate: REVALIDATE_S } } as RequestInit);

function currentUrl(): string | undefined {
  return process.env.NEXT_PUBLIC_APP_URL || undefined;
}

export async function loadOwnerCardHtml(fetchImpl: FetchLike = nextFetch): Promise<string> {
  // 結構化複製一份,kit 拿到的是一般物件而不是 readonly 常數
  const fallback = JSON.parse(JSON.stringify(text.fallback)) as BrandData;
  // ttlMs 0:每次都問 fetch,快取交給 Next
  const source = createBrandSource(BRAND_URL, { fallback, fetchImpl, ttlMs: 0 });
  const footer = createBrandFooter(await source.get());
  const card = footer.ownerCard({ currentUrl: currentUrl() });
  return card ? `<style>${footer.css()}${NEWOO_COLOURS}</style>${card}` : "";
}
