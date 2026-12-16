/*
 * 第一冊「跟著女孩聽」的設定檔（公開）。
 * 內容本身是加密的，放在 data/ 資料夾，請用 tools/build_listen.py 產生。
 */
window.LISTEN_CONFIG = {
  volume: 1,
  volumeLabel: '01 第一冊',
  volumeTheme: '我為什麼開始學韓文？',

  colors: { main: '#a2403c', mainDark: '#7f2f2c', paper: '#f6f1ea' },

  // 購買連結：還沒開賣就留空 ''，鎖住的畫面會改成「即將開賣」
  buyLinks: [
    // { name: 'Portaly', url: 'https://...' },
    // { name: 'Pinkoi', url: 'https://...' }
  ],
  instagram: 'ouchkorean',

  // 鎖住時給大家看的目錄（只有標題，沒有內容）
  toc: [
    ['04', '初心入口'], ['05', '女孩故事'], ['06', '短文閱讀'], ['07', '翻譯與解答'],
    ['08', '顏色任務'], ['09', '我身邊的紅色'], ['11', '形狀任務'], ['12', '找到我的形狀'],
    ['13', '聽力練習'], ['15', '單字與解答'], ['17', '字母拼拼看']
  ]
};
