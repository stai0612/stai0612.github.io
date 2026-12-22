const ADMIN_EMAIL = '10358009@gm.ptivs.tn.edu.tw';
const SHEET_NAME = '預約資料';
const SLOT_START_HOURS = {
  h09: 9,
  h10: 10,
  h11: 11,
  h12: 12,
  h13: 13,
  h14: 14,
  h15: 15,
  h16: 16,
  h17: 17,
  h18: 18,
  h19: 19,
  h20: 20,
  morning: 9,
  afternoon: 13,
  evening: 18
};

const LEGACY_SLOT_ALIASES = {
  morning: 'h09',
  afternoon: 'h13',
  evening: 'h18'
};

const SLOT_LABELS = {
  h09: '09:00~10:00',
  h10: '10:00~11:00',
  h11: '11:00~12:00',
  h12: '12:00~13:00',
  h13: '13:00~14:00',
  h14: '14:00~15:00',
  h15: '15:00~16:00',
  h16: '16:00~17:00',
  h17: '17:00~18:00',
  h18: '18:00~19:00',
  h19: '19:00~20:00',
  h20: '20:00~21:00',
  morning: '09:00~10:00（舊時段）',
  afternoon: '13:00~14:00（舊時段）',
  evening: '18:00~19:00（舊時段）'
};

function setupReservations() {
  const properties = PropertiesService.getScriptProperties();
  let spreadsheetId = properties.getProperty('RESERVATION_SPREADSHEET_ID');
  let spreadsheet;

  if (spreadsheetId) {
    spreadsheet = SpreadsheetApp.openById(spreadsheetId);
  } else {
    spreadsheet = SpreadsheetApp.create('線上預約資料');
    spreadsheetId = spreadsheet.getId();
    properties.setProperty('RESERVATION_SPREADSHEET_ID', spreadsheetId);
  }

  let sheet = spreadsheet.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = spreadsheet.insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(['建立時間', '日期', '時段', '姓名', '電話', 'Email', '備註']);
    sheet.setFrozenRows(1);
  }

  console.log('預約試算表：' + spreadsheet.getUrl());
}

function authorizeReservationEmail() {
  const remainingQuota = MailApp.getRemainingDailyQuota();
  console.log('每日剩餘 Email 寄送額度：' + remainingQuota);
}

function doGet(e) {
  const callback = e && e.parameter && e.parameter.callback;
  const response = getAvailability(e);
  const output = callback && /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(callback)
    ? callback + '(' + JSON.stringify(response) + ');'
    : JSON.stringify(response);
  return ContentService
    .createTextOutput(output)
    .setMimeType(callback ? ContentService.MimeType.JAVASCRIPT : ContentService.MimeType.JSON);
}

function getAvailability(e) {
  try {
    const params = e && e.parameter ? e.parameter : {};
    if (params.action !== 'availability') {
      return { ok: false, error: '不支援的操作。' };
    }
    const weekStart = parseIsoDate(params.weekStart);
    if (!weekStart) return { ok: false, error: '週日期格式錯誤。' };

    const sheet = getReservationSheet();
    const lastRow = sheet.getLastRow();
    const booked = [];
    if (lastRow > 1) {
      const rows = sheet.getRange(2, 2, lastRow - 1, 2).getDisplayValues();
      const start = new Date(weekStart + 'T00:00:00');
      const end = new Date(start);
      end.setDate(end.getDate() + 7);
      const firstDay = formatIsoDate(start);
      const lastDay = formatIsoDate(end);
      rows.forEach((row) => {
        const date = row[0];
        const slot = row[1];
        if (date >= firstDay && date < lastDay) {
          const normalizedSlot = LEGACY_SLOT_ALIASES[slot] || slot;
          if (SLOT_START_HOURS[normalizedSlot] !== undefined) {
            booked.push(date + '_' + normalizedSlot);
          }
        }
      });
    }
    return { ok: true, booked: booked };
  } catch (error) {
    console.error(error);
    return { ok: false, error: '目前無法讀取預約時段，請稍後重試。' };
  }
}

function doPost(e) {
  let token = '';
  let result;
  try {
    const payload = JSON.parse((e && e.parameter && e.parameter.payload) || '{}');
    token = typeof payload.token === 'string' && /^[a-f0-9]{32}$/.test(payload.token) ? payload.token : '';
    const booking = validateBooking(payload);
    result = reserveSlot(booking);
    if (result.ok) {
      try {
        sendAdminNotification(booking);
        result.notificationSent = true;
      } catch (mailError) {
        console.error(mailError);
        result.notificationSent = false;
      }
    }
  } catch (error) {
    console.error(error);
    result = { ok: false, error: error.message || '預約失敗，請稍後重試。' };
  }

  return HtmlService.createHtmlOutput(
    '<!doctype html><html><head><meta charset="utf-8"></head><body><script>' +
    'top.postMessage(' + JSON.stringify({
      type: 'reservation-result',
      token: token,
      ok: Boolean(result && result.ok),
      error: result && result.error,
      notificationSent: result && result.notificationSent
    }) + ', "*");' +
    '</script></body></html>'
  ).setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function validateBooking(payload) {
  const name = cleanText(payload.name, 80, '姓名');
  const phone = cleanText(payload.phone, 30, '電話');
  const email = cleanText(payload.email, 254, 'Email');
  const notes = cleanText(payload.notes || '', 1000, '備註', true);
  const date = parseIsoDate(payload.date);
  const slot = payload.slot;

  if (!name || !phone || !email) throw new Error('請完整填寫姓名、電話及 Email。');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Email 格式不正確。');
  if (!date) throw new Error('預約日期格式不正確。');
  if (!Object.prototype.hasOwnProperty.call(SLOT_START_HOURS, slot)) throw new Error('預約時段不正確。');
  if (isPastSlot(date, slot)) throw new Error('此時段已開始或過期，請重新選擇。');

  return { name: name, phone: phone, email: email, notes: notes, date: date, slot: slot };
}

function reserveSlot(booking) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = getReservationSheet();
    const lastRow = sheet.getLastRow();
    if (lastRow > 1) {
      const existing = sheet.getRange(2, 2, lastRow - 1, 2).getDisplayValues();
      const isTaken = existing.some((row) =>
        row[0] === booking.date &&
        (LEGACY_SLOT_ALIASES[row[1]] || row[1]) === (LEGACY_SLOT_ALIASES[booking.slot] || booking.slot)
      );
      if (isTaken) return { ok: false, error: '這個時段剛被預約，請重新選擇其他時段。' };
    }

    sheet.appendRow([
      new Date(),
      booking.date,
      booking.slot,
      safeSheetText(booking.name),
      safeSheetText(booking.phone),
      safeSheetText(booking.email),
      safeSheetText(booking.notes)
    ]);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

function sendAdminNotification(booking) {
  MailApp.sendEmail({
    to: ADMIN_EMAIL,
    subject: '新預約通知：' + booking.date + ' ' + SLOT_LABELS[booking.slot],
    body: [
      '收到一筆新的線上預約：',
      '',
      '日期：' + booking.date,
      '時段：' + SLOT_LABELS[booking.slot],
      '姓名：' + booking.name,
      '電話：' + booking.phone,
      'Email：' + booking.email,
      '備註：' + (booking.notes || '（無）')
    ].join('\n')
  });
}

function getReservationSheet() {
  const spreadsheetId = PropertiesService.getScriptProperties().getProperty('RESERVATION_SPREADSHEET_ID');
  if (!spreadsheetId) throw new Error('預約資料尚未初始化，請管理者先執行 setupReservations。');
  const sheet = SpreadsheetApp.openById(spreadsheetId).getSheetByName(SHEET_NAME);
  if (!sheet) throw new Error('找不到預約資料工作表，請管理者執行 setupReservations。');
  return sheet;
}

function parseIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : null;
}

function formatIsoDate(date) {
  return Utilities.formatDate(date, Session.getScriptTimeZone(), 'yyyy-MM-dd');
}

function isPastSlot(date, slot) {
  const parts = date.split('-').map(Number);
  const start = new Date(parts[0], parts[1] - 1, parts[2], SLOT_START_HOURS[slot], 0, 0);
  return Date.now() >= start.getTime();
}

function cleanText(value, maxLength, label, allowEmpty) {
  if (typeof value !== 'string') throw new Error(label + '格式不正確。');
  const text = value.trim();
  if (!allowEmpty && !text) throw new Error('請填寫' + label + '。');
  if (text.length > maxLength) throw new Error(label + '不可超過 ' + maxLength + ' 個字元。');
  return text;
}

function safeSheetText(value) {
  return /^[=+\-@]/.test(value) ? "'" + value : value;
}
