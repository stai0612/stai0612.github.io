var LINE_CHANNEL_ACCESS_TOKEN = 'PASTE_YOUR_LINE_CHANNEL_ACCESS_TOKEN_HERE';

function doPost(e) {
  try {
    var payload = JSON.parse(e.postData.contents);
    var events = payload.events || [];

    events.forEach(function (event) {
      if (event.type !== 'message' || !event.message || event.message.type !== 'text') {
        return;
      }

      replyToLine_(event.replyToken, '機器人讀到：' + event.message.text);
    });

    return ContentService.createTextOutput('OK');
  } catch (error) {
    console.error(error);
    return ContentService.createTextOutput('Error');
  }
}

function replyToLine_(replyToken, text) {
  if (LINE_CHANNEL_ACCESS_TOKEN === 'PASTE_YOUR_LINE_CHANNEL_ACCESS_TOKEN_HERE') {
    throw new Error('請在程式碼中填入 LINE_CHANNEL_ACCESS_TOKEN');
  }

  var response = UrlFetchApp.fetch('https://api.line.me/v2/bot/message/reply', {
    method: 'post',
    contentType: 'application/json',
    headers: {
      Authorization: 'Bearer ' + LINE_CHANNEL_ACCESS_TOKEN
    },
    payload: JSON.stringify({
      replyToken: replyToken,
      messages: [{ type: 'text', text: text }]
    }),
    muteHttpExceptions: true
  });

  if (response.getResponseCode() < 200 || response.getResponseCode() >= 300) {
    throw new Error('LINE 回覆失敗：' + response.getResponseCode() + ' ' + response.getContentText());
  }
}