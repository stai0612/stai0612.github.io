# LINE BOT GAS Webhook

收到 LINE 文字訊息時，機器人會回覆：`機器人讀到：<收到的文字>`。

## 設定與部署

1. 在 Google Apps Script 建立新專案，將 `Code.gs` 貼入專案。
2. 開啟「專案設定」中的「指令碼屬性」，新增 `LINE_CHANNEL_ACCESS_TOKEN`，值填入 LINE Messaging API channel access token。
3. 選擇「部署」>「新增部署作業」>「網頁應用程式」，執行身分選「我」，誰可以存取選「所有人」，完成部署並複製 `/exec` 網址。
4. 在 LINE Developers Console 的 Messaging API 設定中，將該網址設為 Webhook URL，啟用 Use webhook，然後按 Verify 測試。
5. 在 LINE Official Account Manager 關閉會與 webhook 重複回覆的自動回應訊息。

更新程式碼後，需在 Apps Script 的「部署」中編輯部署作業並選擇新版本，既有 `/exec` 網址即可使用更新內容。

## 安全注意

Apps Script 網頁應用程式的 `doPost(e)` 不提供 HTTP request headers，因此此範例無法驗證 LINE 的 `X-Line-Signature`。適合測試或低風險用途；正式服務建議在可驗證簽章的 Cloud Run、Cloud Functions 或自有伺服器處理 webhook，再呼叫此 GAS 或直接處理訊息。