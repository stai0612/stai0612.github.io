# 線上預約系統

## 部署 GAS 後端

1. 在 Google Apps Script 建立新專案，將 `Code.gs` 全部內容貼入。
2. 專案設定的時區請設為 `Asia/Taipei`。
3. 在編輯器選擇並執行 `setupReservations`，授權試算表存取權。執行記錄會顯示預約資料試算表網址。
4. 選擇並執行 `authorizeReservationEmail`，授權寄送 Email 權限。
5. 部署 > 管理部署 > 編輯（或新增部署）> 網頁應用程式：
   - 執行身分：我
   - 誰可以存取：任何人
6. 複製部署網址（結尾為 `/exec`），貼到 `index.htm` 的 `GAS_WEB_APP_URL`。
7. 將 `index.htm` 放到網站主機。GAS 部署更新程式碼時，請建立新版本並更新部署。

此網站需透過 HTTPS 網站或 Google Apps Script 網頁應用程式使用。Apps Script 執行帳號需能使用 `MailApp` 寄信；新預約通知會寄至 `10358009@gm.ptivs.tn.edu.tw`。

## 時段設定

每週一至週日皆提供三個時段，時段開始時間設定在 `Code.gs` 的 `SLOT_START_HOURS`（預設早上 09:00、下午 13:00、晚上 18:00）。前端相同的時段顯示設定在 `index.htm` 的 `SLOT_TYPES`。到達時段開始時間後，該時段視為過期。

姓名、電話、Email 為必填；備註為選填。每次送出只預約一個時段。預約資料保存在由 `setupReservations` 建立的 Google 試算表中。
