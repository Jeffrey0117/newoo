// 站長卡的內建清單(作品站的 brand.json 連不到時用)。平常顯示的是 brand.json 那份。
export const text = {
  fallback: {
    brand: { name: "切版職人", home: "https://jeffrey0117.github.io/" },
    owner: {
      name: "切版職人",
      links: [
        { label: "Pipee：拖放部署，即時上線", url: "https://pipee.tw/" },
        { label: "Pokkit：隨手一丟就分享", url: "https://pokkit.pipee.tw/" },
        { label: "我做的所有東西", url: "https://jeffrey0117.github.io/" },
      ],
    },
  },
} as const;
