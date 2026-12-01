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
  var channelAccessToken = PropertiesService.getScriptProperties()
    .getProperty('SddF7rx/1xOz/cvw81Lspn7MP35Q0m1BRYe+SNDnYHxL96PUU5vrazh31xBna8p5pU+OXS6Iv5FhJY1wKAT78VfczKsrUkN1iOjB2hBqyTOlm8rpFjwqBUetsILG/eD+BnElvp6xmR8O7l06g1iB4QdB04t89/1O/w1cDnyilFU=');

  if (!channelAccessToken) {
    throw new Error('請先設定 LINE_CHANNEL_ACCESS_TOKEN Script Property');
  }

  var response = UrlFetchApp.fetch('https://api.line.me/v2/bot/message/reply', {
    method: 'post',
    contentType: 'application/json',
    headers: {
      Authorization: 'Bearer ' + channelAccessToken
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