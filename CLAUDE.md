# Newoo

微型資訊委託市場（繁中）。委託人花 NT$99 起發一張「知識單」（找影片時間點、整理案例、蒐集資料、做教材），想接的人應徵、委託人挑一位開工（雙方在案子頁對話），做完交件，委託人驗收。委託人同意的話，成果自動上架成知識商品，別人也能買。

**錢怎麼走**：平台是賣方。委託人與買家付錢給 Newoo（PayGate 單次付款 → 藍新 MPG），接單人是替平台製作內容的外部合作者，拿稿費（委託金額 70%、每次轉售 70%），先記在 `earnings` 帳上，管理員匯款後在 /admin 標記已撥。不是代收代付。

## Stack
- Next.js 16 App Router + React 19 + Tailwind 3，TypeScript strict，ESM
- 資料：SQLite（`node:sqlite`，Node 22.13+ 內建），檔案 `data/newoo.db`（gitignored，部署不會動到）
- 登入：LetMeUse（app `app_wiR83Diu`），token 放 cookie `newoo_token`，伺服器用 `jwks-verify-kit` 驗 ES256
- 付款：PayGate `/api/payments/create`，回呼 `purchase.completed` → `/api/webhooks/paygate`（驗 HMAC）
- 通知信：mailer `/api/send`（`MAILER_URL` 沒設就不寄）
- 正式：CloudPipe，port 4058，網址見 `.env.production` 的 NEXT_PUBLIC_APP_URL；本機 dev port 4059

## 結構
```
lib/            純邏輯（大多吃 db 參數，好測）
  db.ts         schema + 連線
  requests.ts   需求單狀態機 unpaid→open→claimed→delivered→completed（另有 cancelled、refunded）
  applications.ts  應徵：pending→picked（委託人挑中＝claimed）/withdrawn/released（放回後不能再應徵）
  messages.ts   案子對話：一張單×一位接單人一串，claimed/delivered 才能發；Email 通知讀過前只寄一封
  products.ts   成果上架、購買、誰能看完整內容
  earnings.ts   稿費帳、撥款
  settle.ts     開付款單、套用 PayGate 回呼（金額要相符、可重送）
  payments.ts   PayGate client、order id 格式 NW-R-<req> / NW-P-<pur>、簽章驗證
  rules.ts      價錢與規則常數（最低 99、七成、退回 2 次、7 天自動驗收、教材 99、佣金 50、確認期 14 天、佣金滿 100 才撥）
  material.ts   平台自賣的單一教材：訂單 NW-M-<mor>、開通、退款收回權限＋沖銷佣金
  affiliates.ts 免費推廣：申請、8 碼推薦碼、點擊、推廣者自己的數字
  material-stats.ts  /admin 教材儀表板
app/actions/    Server Actions，回 { error } 或 { login: true }
components/     action-form 統一處理錯誤與「先登入」
instrumentation.ts  每小時把 7 天沒驗收的單自動驗收（條款有寫）
tests/          vitest：npm test
```

## 指令
| 指令 | 用途 |
|---|---|
| `npm run dev` | 本機 4059（`PAYMENT_DRIVER=mock` 付款直接成功） |
| `npm test` | 單元測試 |
| `npm run build` | 先跑 pagetext 檢查再建置 |

## 規則
- 正式環境禁止 `PAYMENT_DRIVER=mock`（程式會拒絕）。
- 使用者寫的內容一律用 `components/user-text.tsx` 顯示（只把網址變連結，不解析 HTML）。
- 改了規則常數要一併改 `app/terms/page.text.ts` 的條款文字。
- 需求牆有 15 張範例委託（`lib/samples.text.ts`，`is_sample=1`）：開機自動補、標「範例」、不能接、不進後台。真單夠多後在 `.env.production` 設 `NEWOO_SAMPLES=off` 就從牆上拿掉。
- 分類與希望交期的代號在 `lib/categories.ts`，顯示文字在 `components/category.text.ts`（發單表單的 `post-form.text.ts` 另有一份）。
- 教材售價與佣金只在 `lib/rules.ts`，下單時寫進訂單；表單不帶金額，webhook 金額要等於訂單金額。推薦碼走 `/r/<碼>` 寫的 httpOnly cookie（30 天、最後點擊）。佣金記在 `earnings`（`source=affiliate`，`available_at` 之後才可撥；只有佣金的人滿 NT$100 才列入待撥款，有稿費的照舊）；退款時沒撥過的作廢、撥過的記一筆負數從下次扣。
- 教材的簡介與內容是 Markdown（`components/markdown.tsx`，react-markdown + remark-gfm，原始 HTML 不解析；樣式是 `globals.css` 的 `.md`）。其他使用者寫的字仍用 `UserText`（純文字）。
- 規格：`docs/superpowers/specs/2026-12-03-newoo-design.md`、教材與推廣 `docs/superpowers/specs/2026-12-04-material-affiliate.md`（營運規則來源：Jeff 的《分銷營運制度 V1.0》，推廣文案在 `app/affiliate/kit/posts.text.ts`）

<!-- pagetext-kit -->
## 給人看的字放內容檔（pagetext-kit）

這個專案裡，**畫面上給人看的字不直接寫在頁面程式裡**。每個頁面或元件檔旁邊放一個同名的內容檔，字都寫在那裡。

- `app/pricing/page.tsx` 的字放 `app/pricing/page.text.ts`；`components/site-header.tsx` 的字放 `components/site-header.text.ts`。
- 內容檔只放資料，不放邏輯：

  ```ts
  // app/pricing/page.text.ts
  export const text = {
    hero: { title: '一個價錢，全部功能', lead: '先用，喜歡再付' },
    plans: [
      { name: '免費', points: ['3 個專案', '社群支援'] },
      { name: '專業', points: ['不限專案', '優先支援'] },
    ],
    count: '共 {count} 個方案',
  } as const;
  ```

- 頁面裡用代號，不寫字：

  ```tsx
  import { fill } from 'pagetext-kit';
  import { text as t } from './page.text';

  <h1>{t.hero.title}</h1>
  <p>{fill(t.count, { count: t.plans.length })}</p>
  {t.plans.map((plan) => <li key={plan.name}>{plan.name}</li>)}
  ```

- **算「給人看的字」**：標題、內文、按鈕、連結文字、提示訊息（toast、錯誤提示）、表單的 placeholder、圖片的 alt、頁面標題與描述（metadata）、清單項目。
- **不算**：網址、class 名稱、程式用的代號、`console` 的訊息、資料庫來的內容。
- 一句話裡有變數，整句放內容檔、用 `{名稱}` 挖空，再用 `fill()` 填；不要把一句話切成好幾段寫在標籤裡。空格裡要放連結或粗體用 `parts()`。
- 同一段字兩個地方都要用，各自的內容檔各寫一次，不要互相 import（改一處不該動到另一處）。
- 寫完跑 `npx pagetext check`。它會列出還寫在頁面裡的字；`build` 也會先跑它，沒過就不會建置。
- 真的該留在頁面裡的（商標、單一符號），在同一行或上一行加註解 `text-ok`。不要為了讓檢查過關而亂加。
<!-- /pagetext-kit -->
