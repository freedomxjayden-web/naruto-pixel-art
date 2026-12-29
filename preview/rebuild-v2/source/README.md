# V2 第一階段底層測試源碼

狀態：新動作美術未齊。此版本只用舊版參考畫面驗證新判定，不代表新美術完成。

將同一預覽目錄lab/assets複製到此目錄public/assets，再執行`npm install`及`npm run dev`。

`node_modules/.bin/esbuild scripts/verify-rebuild.ts --bundle --platform=node --format=cjs --outfile=/tmp/verify-rebuild.cjs`後執行`node /tmp/verify-rebuild.cjs`重跑模擬測試。

API金鑰未包含在源碼或網站。付費產圖已因上游HTTP429暫停，完整紀錄見預覽根目錄generation-ledger.json。
