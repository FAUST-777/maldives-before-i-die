# 死前去一趟馬爾地夫 — 給 Claude 的工作規則

用戶會在不同電腦開發，每台都有自己的 Claude。以下規則每台都要照做。

## 同步
- **開工前**：`git fetch`，切到 `dev` 並拉到最新（`git checkout dev && git pull`）。
- **每次改完**：commit 後 push 到 `dev`。
- **不要直接 push `main`**：用戶說「上版／部署」才把 `dev` 合併進 `main` 並 push。

## 每輪改動
- 寫進 `DEVELOPMENT_LOG.md`「第 N 輪」：需求原文、做法、驗證。N 接在檔案裡最大的輪數後面。
- 數值、文字（物品、配方、建築、怪物、劇情、隱藏故事、教學）集中在 `js/data.js`。
- three.js 用 `vendor/three.min.js`（r159 UMD，免 build、可直接開 `index.html`）；不要改成需要 build 的寫法，除非用戶同意。
- 不用外部圖片素材，模型用方塊拼、文字用 CanvasTexture；背景音樂在 `js/bgm.js`，全部程式合成、不放音檔。
- 用無頭瀏覽器（puppeteer，需 `--use-angle=swiftshader --enable-unsafe-swiftshader`）實際載入 `index.html` 驗證，沒有 page error／console error 才算完成。測試截圖存在 repo 外面。
- **不用截圖驗證**（用戶 2026-12-01 指定）：更新或上版都不要截圖、不要看截圖比對畫面；驗證只用無頭瀏覽器檢查 page error／console error 與腳本斷言。本檔其他提到截圖、「要看」畫面或部署後像素驗證的步驟，以這條為準。
- 更新完不要主動幫用戶開瀏覽器，給網址或檔案路徑就好。

## 框架（四款遊戲共用的習慣）
- 右上齒輪設定：背景音樂開關＋音量、存檔匯出／匯入、神秘模式（`D.SECRET_CODE` 7777777＝全部資源、`D.SECRET_FLAGS` 666666＝全部島插旗，效果在 ui.js）、抖內按鈕（PayPal `D.DONATE_URL`）。
- 開場：取名 → 紙娃娃 → 選狗 → 劇情；名字顯示在左上角，點名字跳出抖內視窗。
- 手機＋桌機都要能玩：手機面板從下方拉出、按鈕要大；桌機面板在右側。
- 多語系（第 3 輪起）：繁中／English／簡中。畫面文字一律用 `G.t('繁中原文', {參數})`（key 就是繁中原文）；英文在 `lang/en.js`；改完跑 `node tools/i18n.js --missing` 看缺哪些英文，補完再跑 `node tools/i18n.js` 重新產生 `lang/zh-CN.js`（不要手改）。
- 人物模組 `js/rig.js` 是從 `~/sky-rift-idle/js/rig.js` 複製過來的（前面加了 G.ART／G.CLASSES 墊片、drawWeapon 加了這款的武器）；天空裂洞那邊改了人物畫法，要的話再手動同步。
- 像素風：renderer 用 1/像素大小 的解析度＋CSS pixelated；sprite 貼圖一律 NearestFilter。

## 上線
- Vercel 專案 faust777s-projects/maldives-before-i-die，正式網址 https://maldives-before-i-die.vercel.app；推 main 自動部署（vercel.json 關掉 dev 部署）。
