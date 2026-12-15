/*
 * 第一冊的設定檔。
 * 做新的一冊時：把整個 vol1 資料夾複製成 vol2，再改這個檔案裡的內容。
 * 詳細步驟請看儲存庫最外層的 README.md。
 */
window.LETTER_CONFIG = {
  // 冊號（會寫進試算表的「冊號」欄）
  volume: 1,
  volumeLabel: '01 第一冊',
  volumeTheme: '我為什麼開始學韓文？',

  // 這一冊的主色（PDF 的紅色）與底色
  colors: {
    main: '#a2403c',
    mainDark: '#7f2f2c',
    paper: '#f6f1ea'
  },

  // 收件截止：台灣時間 2027/2/18 23:59（+08:00 是台灣時區，不要改）
  deadline: '2027-02-18T23:59:59+08:00',
  deadlineText: '2027 年 2 月 18 日',

  // Google Apps Script 部署後拿到的網址（結尾是 /exec），貼在引號裡。
  // 留空的話，頁面是「預覽模式」：可以按送出，但資料不會寄出去。
  endpoint: 'https://script.google.com/macros/s/AKfycbw5tasCWjLRmdWw8kUcOk9N-6p5wkGN-bQgDba1SWGn5oGzq_n8Fsd28XEzN9MgoPLXOg/exec',

  // ── 頁面文字 ──
  titleKo: '파란 머리 소녀에게,',
  titleZh: '寄一封信給女孩',
  intro: '找到你的紅色了嗎？<br>把你找到的韓文字寄給女孩吧！<br>你的字會被收進下一冊的「紅色字牆」。',

  // 第 2 題（顏色任務）
  wordLabel: '你在「找到我的紅色」找到的韓文字',
  wordPlaceholder: '例：빨간 우산',

  // 第 3 題選項：ko 是 PDF【04】初心入口的韓文，zh 是 PDF 上的中文
  reasons: [
    { ko: 'K-POP 노래', zh: '韓語歌曲' },
    { ko: '한국 드라마', zh: '韓國戲劇' },
    { ko: '한국 여행', zh: '韓國旅行' },
    { ko: '좋아하는 사람', zh: '喜歡的人' },
    { ko: '한글의 매력', zh: '韓文文字的魅力' },
    { ko: '한국 음식', zh: '韓國美食' },
    { ko: '아직 찾는 중이에요', zh: '還在尋找中' }
  ],

  // 送出按鈕上方的注意事項
  notes: [
    '因為版面有限，照片只會刊出一部分。',
    '下一冊會刊出：紅色字牆（不含暱稱）、初心統計、心動清單、精選照片（以暱稱刊登）。',
    'Email 只用來寄新一冊上架通知。',
    '收件截止：2027 年 2 月 18 日'
  ],

  submitText: '寄給女孩',
  successTitle: '收到了！',
  successText: '謝謝你寄來的紅色，下一冊見。',
  closedText: '本期收件已截止，謝謝你！',
  instagram: 'ouchkorean'
};
