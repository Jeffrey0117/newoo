import { describe, expect, test } from "vitest";
import { loadOwnerCardHtml } from "../lib/owner-card";

const listFrom = (body: unknown) => async () => ({ ok: true, status: 200, json: async () => body });

describe("站長卡", () => {
  test("用共用清單渲染,配上 newoo 的顏色", async () => {
    const html = await loadOwnerCardHtml(
      listFrom({
        brand: { name: "切版職人", home: "https://jeffrey0117.github.io/" },
        owner: { name: "切版職人", links: [{ label: "Pipee", url: "https://pipee.tw/" }] },
      }),
    );
    expect(html).toMatch(/<aside class="bfk-owner"/);
    expect(html).toMatch(/href="https:\/\/pipee\.tw\/"/);
    expect(html).toMatch(/\.newoo-owner-wrap \.bfk-owner\{--bfk-fg:/);
  });

  test("清單拿不到 → 內建那份,不會出錯", async () => {
    const html = await loadOwnerCardHtml(async () => {
      throw new Error("down");
    });
    expect(html).toMatch(/切版職人/);
    expect(html).toMatch(/pokkit\.pipee\.tw/);
  });
});
