# 寄一封信給女孩｜《我的韓文小日子》投稿頁

讀者從小誌 PDF 的連結或 QR code 進來，把找到的韓文字寄給藍髮女孩。
投稿存進你的 Google 試算表，照片存進你的 Google 雲端硬碟。

## 網址

| 用途 | 網址 |
|---|---|
| 第一冊投稿頁（做 QR code 用這個） | https://ouchkorean-tw.github.io/letter/vol1/ |
| 預覽「送出成功」畫面 | https://ouchkorean-tw.github.io/letter/vol1/?preview=done |
| 預覽「已截止」畫面 | https://ouchkorean-tw.github.io/letter/vol1/?preview=closed |

每一冊有自己的網址（vol1、vol2…），印出去的 QR code 永遠有效。舊冊截止後，掃進來會看到「本期收件已截止」。

| 第一冊「跟著女孩聽」跟讀頁（買家限定） | https://ouchkorean-tw.github.io/letter/vol1/listen/ |
|---|---|

跟讀頁的連結（帶解鎖碼）不寫在這裡，請看你自己保管的連結清單。

---

## 一、第一次設定 Google（只做一次）

1. 打開 https://script.google.com ，用你的 Google 帳號登入，按「新專案」。
2. 把專案名稱改成「韓文小日子投稿」。
3. 刪掉編輯器裡原本的內容，把這個儲存庫 `apps-script/Code.gs` 的全部內容貼進去，按儲存（磁碟片圖示）。
4. 上方的函式選單選 `setup`，按「執行」。
   - 第一次會跳出授權視窗：選你的帳號 →「進階」→「前往 韓文小日子投稿（不安全）」→「允許」。
     （這是因為程式是你自己寫的、沒有送 Google 審核，只有你會看到這個畫面，讀者不會。）
   - 執行完，你的雲端硬碟會多出「韓文小日子投稿」試算表和「韓文小日子投稿照片」資料夾。
5. 右上角「部署」→「新增部署作業」→ 齒輪選「網頁應用程式」：
   - 執行身分：**我**
   - 誰可以存取：**所有人**
   - 按「部署」，複製「網頁應用程式網址」（結尾是 `/exec`）。
6. 把網址貼進 `vol1/config.js` 的 `endpoint: ''` 引號裡（或把網址交給 Claude Code 幫你貼）。

貼好之後，頁面最下面「預覽模式」那行字會消失，投稿就會真的寄到試算表。

> 這個 `/exec` 網址會出現在網頁程式碼裡，這是正常的：它只能「收投稿」，別人拿到也打不開你的試算表或照片。
> 試算表和照片資料夾都只有你看得到，請不要把它們設成公開分享。

## 二、看投稿、下載成 Excel

1. 打開 Google 雲端硬碟 → 「韓文小日子投稿」試算表。
2. 「投稿」分頁：一份投稿一列。欄位是
   送出時間｜冊號｜暱稱｜顏色任務的韓文字｜開始學韓文的原因｜其他原因｜作品｜照片連結｜照片想說的話｜通知 Email｜同意刊登
3. 下載成 Excel：上方選單「檔案」→「下載」→「Microsoft Excel (.xlsx)」。
4. 照片：點「照片連結」就能看，或直接打開「韓文小日子投稿照片」資料夾。檔名是「送出時間＿暱稱」。
5. 只想看某一冊：點「冊號」欄的標題 →「資料」→「建立篩選器」，只勾那一冊。

## 三、做下一冊時要改的地方

以第二冊為例：

1. **複製資料夾**：把 `vol1` 整個複製一份，改名 `vol2`。
2. **改 `vol2/config.js`**（每一行上面都有中文說明）：
   - `volume`：改成 `2`
   - `volumeLabel`、`volumeTheme`：冊名和主題
   - `colors`：這一冊的顏色（`main` 主色、`mainDark` 按鈕陰影用的深一點的顏色）
   - `deadline`、`deadlineText`：截止時間
   - `endpoint`：**跟第一冊一樣**，不用改
   - `intro`、`wordLabel`、`wordPlaceholder`：開場文字和顏色任務的題目
   - `reasons`：第 3 題選項（要改才改）
   - `notes`：注意事項（記得改顏色名稱和截止日）
   - `successText`：送出成功的文字
3. **改試算表的「冊設定」分頁**：新增一列，例如 `2`｜`2027-06-30 23:59`。
   這個時間要跟 config.js 的 `deadline` 一樣。Google 那邊會再檢查一次，過了時間就不收。
4. **最外層的 `index.html`**：把 `vol1/` 改成 `vol2/`（短網址 `…/letter/` 會跳到最新一冊）。
5. **字體**：改了文字之後，執行 `python3 tools/build_fonts.py`，讓新的字也用小誌的字體。
   （沒做也不會壞，只是新的字會變成手機內建字體。）
6. 插畫想換的話，換掉 `assets/img/` 裡的圖片。
7. **版本號**：`vol2/index.html` 裡有三個 `?v=數字`（style.css、config.js、app.js）。
   之後只要改了這一冊的 config.js，或改了共用的 app.js、style.css，就把用到它的每一冊 index.html 裡的數字都加 1，
   讀者的瀏覽器才會抓新版，不會繼續用存起來的舊檔案。

以上都可以直接交給 Claude Code：「照 README 做第二冊，顏色是＿＿，截止日是＿＿」。

---

## 四、「跟著女孩聽」跟讀頁（買家限定）

內容（韓文、中文、音檔）都**加密**後才放進儲存庫，公開的儲存庫裡只看得到亂碼。

**要自己保管、絕對不要放進儲存庫的東西**
- 原稿 `content.json`（每一頁的韓文、中文）
- 原始音檔（TTSMaker 產的 mp3）
- 解鎖碼

**解鎖方式**
- 付費 PDF 的播放圖示連到 `…/vol1/listen/?p=頁碼#解鎖碼`：點進來會自動解鎖，並記在那支手機裡。
- 試閱 PDF 連到 `…/vol1/listen/?p=頁碼`（不帶碼）：會看到「買家限定」、目錄和購買資訊。
- 也可以手動輸入解鎖碼。

**頁面上有什麼**
- 從 PDF 點哪一頁，就只出現那一頁（`?p=頁碼`）；上方的頁碼列可以換頁。
- 每一頁自動計時（切到別的 App 會暫停，同一天同一頁會累加），第一次進來會有引導小卡。
- 頁面最下面是「今天的學習記錄」，照小誌第 20 頁的表格做成照著抄的紙條，按「我寫好了」停止計時。
- 沒有解鎖碼時是給試閱讀者看的頁面：「免費試聽」一段（原稿裡標 `"sample": true` 的段落，不加密）、「買家限定」介紹（`config.js` 的 `pitch`）、目錄、購買按鈕（`buyLinks`，沒有的話用 `dmUrl` 的 IG 私訊）、輸入解鎖碼。

**原稿 content.json 的格式**（照第一冊的原稿改最快）
- `pages`：每一頁有 `id`（頁碼，兩位數）、`title`、可選的 `lead`（說明）、`also`（合併的下一頁，例如 13 和 14）。
- `groups`：每段有 `type`：`lines`（一句一句）、`words`（單字卡）、`dialog`（對話，每句標 `who`：G 女生／B 男生，以及 `track`）。
- `track` 是音檔代號（例如 `G05` 對應 `G05.mp3`），句子順序要跟音檔裡的順序一樣。
- `words` 可以加 `"quiz": true`（聽音選意思）或 `"spell": true`（聽音拼字）；`dialog` 可以加 `"hidden": true`（腳本先收起來）。

**做新的一冊**
1. 照錄音清單用 TTSMaker 產音檔：句子之間用 `((⏱️=2000))` 停 2 秒，檔名照清單上的代號。
2. 照第一冊的格式寫好這一冊的 `content.json`（每一句的韓文、中文，屬於哪個音檔）。
3. 複製 `vol1/listen/` 的 `index.html`、`config.js` 到新的一冊，改 `config.js`（冊號、顏色、購買連結、目錄）。
4. 在儲存庫最外層執行（需要 ffmpeg）：
   ```
   pip install cryptography fonttools brotli
   python3 tools/build_listen.py --vol vol2 --content 原稿路徑/content.json --audio 音檔資料夾 --code 解鎖碼
   ```
   程式會照 2 秒的停頓把音檔切成一句一句；句數跟原稿對不上時會停下來告訴你是哪個檔案。
5. 同一冊重新產生時，**解鎖碼要用同一組**，不然已經做好的 PDF 連結會失效。

## 檔案說明

| 位置 | 內容 |
|---|---|
| `vol1/config.js` | 第一冊的設定（顏色、文字、截止日） |
| `vol1/index.html` | 第一冊的頁面（不用改） |
| `assets/app.js`、`assets/style.css` | 所有冊共用的程式和樣式 |
| `assets/img/` | Logo、插畫 |
| `assets/fonts/` | 網頁用字體（由 `tools/build_fonts.py` 產生） |
| `apps-script/Code.gs` | 貼到 Google Apps Script 的接收程式 |
| `tools/fonts-src/` | 字體原檔 |
| `vol1/listen/` | 第一冊跟讀頁：`config.js` 是設定，`data/` 是加密後的內容，`zh.woff2`、`ko.woff2` 是這一頁的字體 |
| `assets/listen.js`、`assets/listen.css` | 跟讀頁共用的程式和樣式 |
| `tools/build_listen.py` | 切音檔、加密、產生跟讀頁字體 |

## 其他

- 防機器人：頁面裡有一個看不到的欄位，機器人會自動填；另外 3 秒內就送出的也不會存。讀者不用做任何驗證。
- 照片：只收圖片，送出前會在手機上自動壓縮（最長邊 1600px、5MB 以內）。
- 寫進試算表的文字開頭如果是 `=`、`+`、`-`、`@`，會自動加上 `'`，避免在 Excel 被當成公式。
- 字體：Gamja Flower（YoonDesign）與 貓啃什錦黑（Maoken Assorted Sans）皆為 SIL Open Font License 1.1。
- 插畫、Logo © 奧韓文 Ouchkorean，未經同意請勿使用。
