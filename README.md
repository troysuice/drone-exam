# 遙控無人機學科測驗模擬系統 (CAA Drone Exam Simulator)

本專案為依據**交通部民用航空局（CAA）**最新公告之「遙控無人機學科測驗題庫」所建置的線上模擬考試與練習系統。
前端採用純 HTML5、Tailwind CSS 與現代 JavaScript（ES6+）開發，零後端伺服器依賴，可直接免費託管於 **GitHub Pages**！

---

## 🌟 核心功能特色

1. **📝 全真模擬考試**
   - 參照民航局正式標準：隨機自四大章節等比例抽取 **40 題**。
   - **60 分鐘**倒數計時器（低於 5 分鐘時變色警示）。
   - **80 分及格標準**（每題 2.5 分，需答對 32 題以上）。
   - 支援「**標記待查 (Flag)**」與「**40 題快速跳題答題卡**」。
   - 交卷確認彈窗（防止誤交卷，提示未答題數）。
   - 考後成績單診斷：總分、及格判定、四大章節得分率進度條、完整試題與選項正解檢閱。

2. **📖 分章循序刷題**
   - 完整支援 4 大章節分類篩選：
     - 第一章 民用航空法及相關法規（146 題）
     - 第二章 基礎飛行原理（234 題）
     - 第三章 氣象（129 題）
     - 第四章 緊急處置與飛行決策（79 題）
   - 即時公佈正解與反饋（答對綠色提示、答錯紅色提示）。
   - 支援「順序作答」與「隨機洗牌出題」。

3. **❌ 個人化錯題本**
   - 模擬考或章節練習中答錯的題目**自動記錄**至瀏覽器（LocalStorage）。
   - 提供「**集中刷錯題**」功能，直到完全掌握觀念。
   - 答熟後可隨時手動移出錯題本。

4. **⭐ 重點收藏題庫**
   - 練習時可隨時為易混淆題目點亮星星收藏，隨時回頭加強。

5. **🔍 588 題全題庫關鍵字檢索**
   - 支援題目、選項、ID 跨欄位即時搜尋（例如：「自轉」、「400呎」、「風切」、「責任險」）。

6. **🎨 考思考試友善介面**
   - 支援 **深色模式 (Dark Mode)** / 淺色模式一鍵切換。
   - 支援 **字級大小調整**（標準 / 大 / 特大），久讀不傷眼。
   - 支援答題音效（Web Audio API 即時合成，無外部依賴，可開關）。
   - 全響應式設計（RWD），手機、平板、電腦皆可流暢作答。

---

## 📂 檔案目錄說明

```text
├── index.html                   # 網頁主架構與所有畫面視圖 (SPA)
├── app.js                       # 測驗邏輯、計時器、計分、錯題本與狀態控制
├── style.css                    # 樣式調整、字級適應與列印樣式
├── questions.js                 # 題庫資料 (window.DRONE_QUESTIONS，支援直接雙擊本機檔案開啟)
├── questions.json               # 標準 JSON 格式題庫 (588題)
├── uav_pro_exam_bank_1140528.csv# 原始民航局題庫 CSV 檔
└── README.md                    # 本專案說明與 GitHub 部署教學
```

---

## 🚀 部署至 GitHub Pages 教學 (3 分鐘快速上線)

想要讓其他人或是手機隨時透過網址測驗，只需按照以下 3 個步驟：

### 第一步：在 GitHub 建立新的 Repository
1. 登入 [GitHub](https://github.com/)。
2. 點擊右上角的 **+** 號 ➔ 選擇 **New repository**。
3. 填寫儲存庫名稱（例如：`drone-exam`）。
4. 設定為 **Public（公開）**，其餘選項保持預設，點擊 **Create repository**。

### 第二步：將本機專案上傳至 GitHub
在 `c:\MyTest` 資料夾中開啟終端機（PowerShell 或 CMD），依序執行以下指令：

```bash
# 1. 初始化 Git
git init

# 2. 將所有檔案加入暫存區
git add .

# 3. 建立首次提交
git commit -m "Initial commit: UAV Drone CAA Exam Simulator"

# 4. 將預設分支命名為 main
git branch -M main

# 5. 綁定你的遠端 GitHub Repository (請將下方網址替換為你在 GitHub 建立的網址)
git remote add origin https://github.com/你的帳號/drone-exam.git

# 6. 推送程式碼上傳
git push -u origin main
```

### 第三步：啟用 GitHub Pages 免費網頁服務
1. 進入你的 GitHub Repository 頁面。
2. 點擊上方的 **Settings**（設定）標籤頁。
3. 在左側選單中找到 **Pages**。
4. 在 **Build and deployment** 區塊：
   - **Source** 選擇 `Deploy from a branch`。
   - **Branch** 選擇 `main`，資料夾選擇 `/ (root)`。
   - 點擊 **Save**（儲存）。
5. 等待 1~2 分鐘後重新整理頁面，頂部就會出現您的專屬網址：
   > `https://<你的帳號>.github.io/drone-exam/`

點擊該網址，任何人都可以立刻在線上進行無人機模擬考試！

---

## 💻 本機直接執行方式

- **方式一（最簡單）**：直接在檔案總管中雙擊 `index.html`，即可透過瀏覽器直接開始使用！
- **方式二（本機伺服器）**：
  ```bash
  # 使用 Python 本地伺服器
  python -m http.server 8000
  ```
  接著在瀏覽器打開 `http://localhost:8000` 即可。
