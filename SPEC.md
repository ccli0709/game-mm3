# 《魔法門III》風格回合制 RPG 與自訂編輯器 — 系統開發規格書（SPEC）

> **專案代號**：`game-mm3`  
> **語言規範**：全介面、遊戲內建資料、任務文本與開發規格皆採 **繁體中文（zh-TW）**  
> **核心理念**：致敬《魔法門III：幻島歷險記》（*Might and Magic III: Isles of Terra*）的「第一人稱網格探索（Grid-based Blobber）＋ 距離階段制回合戰鬥」，結合現代化輔助體驗（預設小地圖、任務日誌），並透過 **Runtime 與後台編輯器共用同一套資料 Schema**，實現零後端成本的純 Web 創作與遊玩平台。

---

## 1. 技術棧與架構總覽

### 1.1 技術選型
* **前端框架**：Vite 8 + React 19 + TypeScript（嚴格模式，`EditorView` 延遲載入搭配 Rolldown `manualChunks` 拆包）
* **自動化測試**：Node.js 內建 `node:test` 執行單元測試（`npm test`）
* **狀態管理**：Zustand 5（統一管理遊玩狀態、戰鬥狀態與編輯器專案狀態）
* **2.5D 渲染引擎**：Three.js
  * 輕量網格方塊（地板、地下城天花板、四向牆面/門）搭配 `NearestFilter` 維持像素銳利度。
  * 怪物與 NPC/事件（如湧泉鎮長老）採用 **Billboard（紙片人朝向攝影機）**。
  * 支援 60fps 移動/轉向插值（Lerp）與撞牆前衝彈回（Bump & Bounce）物理回饋。
* **資料驗證與型別推導**：Zod 4（單一真實來源，同時負責 TS 型別推導、`.mm3proj.json` 匯入驗證與表單結構）
* **本地持久化與開發模式整合**：
  * **瀏覽器自動暫存**：IndexedDB（`idb-keyval`），編輯器異動自動寫入，啟動時自動還原。
  * **專案匯出/匯入**：匯出為 `.mm3proj.json`，匯入時經 `ProjectDataSchema` 驗證。
  * **Dev 模式直寫預設檔**：於 `npm run dev` 執行期間，Vite Plugin（`vite.config.ts`）提供 `POST /__dev/save-starter-project`，可將後台編輯內容直接覆寫至 `src/data/starterProject.json`。

### 1.2 雙模式一體化設計
單一 Web App 支援即時切換兩種模式，共用狀態與渲染器：
1. **遊玩模式（Play Mode）**：第一人稱 3D 主視窗、6 人頭像列、戰爭迷霧小地圖、羅盤、任務日誌、角色 18 格背包/法術書、冒險者酒館、距離階段制戰鬥與對話 UI。
2. **後台編輯器（Editor Mode）**：地圖與事件編輯、資料庫與自訂貼圖上傳、任務與旗標總覽、Content Linter 與匯出/匯入，支援從任意選取格位點擊 **「從此格位試玩」**。

### 1.3 常用畫面元件速查表（UI Component Quick Reference）
> 可於後台編輯器 **「Linter 與匯出」→ 專案規則 → 勾選「顯示畫面元件識別標籤（`@檔名`）」**（`meta.rules.showComponentTags`），在各畫面角落即時顯示對應元件檔名。

| 模式 | 畫面 / 功能 | 對應元件檔案 |
| :--- | :--- | :--- |
| 遊玩 | 主畫面 / 側邊欄 / 資源與按鈕控制 | [PlayView.tsx](file:///d:/Repositories/game-mm3/src/ui/PlayView.tsx) |
| 遊玩 | 3D 第一人稱場景 / 天空 / 遠景延伸 | [FirstPersonViewport.tsx](file:///d:/Repositories/game-mm3/src/renderer/FirstPersonViewport.tsx) |
| 遊玩 | 右上角戰爭迷霧小地圖 | [Minimap.tsx](file:///d:/Repositories/game-mm3/src/ui/hud/Minimap.tsx) |
| 遊玩 | 距離階段制戰鬥畫面與指令列 | [CombatOverlay.tsx](file:///d:/Repositories/game-mm3/src/ui/combat/CombatOverlay.tsx) |
| 遊玩 | 角色視窗（屬性 / 背包 / 法術書 / 轉交） | [PartyCharacterModal.tsx](file:///d:/Repositories/game-mm3/src/ui/panels/PartyCharacterModal.tsx) |
| 遊玩 | 城鎮設施（商店 / 神殿 / 訓練場 / 公會 / 銀行 / 旅館） | [ShopModal.tsx](file:///d:/Repositories/game-mm3/src/ui/panels/ShopModal.tsx) |
| 遊玩 | 手持羊皮紙捲軸地圖（詳細地圖 / 世界情報） | [WorldMapScrollModal.tsx](file:///d:/Repositories/game-mm3/src/ui/panels/WorldMapScrollModal.tsx) |
| 遊玩 | 任務日誌彈窗 | [QuestLogModal.tsx](file:///d:/Repositories/game-mm3/src/ui/panels/QuestLogModal.tsx) |
| 後台 | 地圖列表 / 地格筆刷 / 四向邊界 / 生成點 | [MapEventEditor.tsx](file:///d:/Repositories/game-mm3/src/editor/map-editor/MapEventEditor.tsx) |
| 後台 | TCA 事件積木編輯器 | [EventBlockEditor.tsx](file:///d:/Repositories/game-mm3/src/editor/map-editor/EventBlockEditor.tsx) |
| 後台 | 拖拉式野外世界地圖編輯器 | [WorldMapEditorModal.tsx](file:///d:/Repositories/game-mm3/src/editor/map-editor/WorldMapEditorModal.tsx) |
| 後台 | 地圖傳送有向關聯檢視器 | [MapGraphViewerModal.tsx](file:///d:/Repositories/game-mm3/src/editor/map-editor/MapGraphViewerModal.tsx) |
| 後台 | 資料庫（怪物 / 道具 / 材質 / 元素 / 法術 / 職業 / 地格） | [DatabaseEditor.tsx](file:///d:/Repositories/game-mm3/src/editor/db-editor/DatabaseEditor.tsx) |

---

## 2. 模組化目錄結構（實際實作架構）

```text
src/
├── core/                         # 核心領域模型與純公式（零 React/Three 依賴）
│   ├── schemas/                  # Zod Schemas: common, database, map, event, quest, project, save
│   ├── types/                    # 由 Zod 推導出的共用 TypeScript 型別
│   └── formulas/                 # combat.ts（日夜能見度/地格移動耗時/時間進位/HP/SP 公式）、equipment.ts（22 材質、5 系×5 級元素詞綴、耐久修裝與角色戰鬥總計）
├── engine/                       # 純邏輯遊戲引擎
│   ├── movement/                 # grid.ts（網格移動、90°轉向、雙向牆面碰撞、野外無縫跨圖、視線阻擋判定）
│   ├── combat/                   # battle.ts（遠距/近戰階段、隨機目標、敵人 AI、撤退機率公式）
│   ├── events/                   # interpreter.ts（TCA 條件檢查、動作執行、傳送確認請求）
│   └── quests/                   # tracker.ts（依 flags 推導任務階段進度）
├── renderer/                     # FirstPersonViewport.tsx（Three.js 場景、Billboard、Lerp、3D 日月雲層、野外 8 格延展與閉眼動畫）
├── assets/                       # resolver/AssetResolver.ts（程序化像素貼圖/2D 地格圖示生成 + 自訂 Base64 貼圖覆寫）
├── storage/                      # indexeddb/projectStorage.ts, exporter/jsonExporter.ts
├── data/                         # 繁體中文預設資料
│   ├── database/                 # starterDatabase.ts（2 種族、10 職業、技能含登山/游泳、法術、無前綴基底道具、22 材質、25 元素詞綴、10 種地格、怪物、傭兵、商店）
│   ├── maps/                     # starterMaps.ts（湧泉鎮 16×16、古老地窖 16×16）
│   ├── starterProject.json       # 預設遊戲設定檔（Dev 模式可直接寫入更新）
│   └── starterProject.ts         # createStarterProject / createStarterSaveState
├── i18n/                         # zh-TW.ts（繁體中文介面字典）
├── store/                        # useGameStore.ts（Zustand 全域狀態與流程串接）
├── ui/                           # 遊玩模式介面
│   ├── PlayView.tsx              # 主畫面布局、鍵盤快捷鍵(M/R/T/空白鍵)、日期時間與按鈕控制
│   ├── hud/                      # Minimap.tsx（戰爭迷霧 + 巫師之眼透視 + 箭頭標示）、PartyBar.tsx
│   ├── combat/                   # CombatOverlay.tsx（遠距半透明疊加、隨機目標、階段/撤退控制）
│   ├── panels/                   # PartyCharacterModal.tsx、ShopModal.tsx、HirelingModal.tsx、QuestLogModal.tsx、WorldMapScrollModal.tsx（手持羊皮紙捲軸雙分頁地圖）
│   └── dialogs/                  # DialogBox.tsx、PasswordPromptModal.tsx
└── editor/                       # 後台編輯器介面
    ├── layout/                   # EditorView.tsx（4 分頁、自動儲存提示、匯入/匯出、Dev 寫入預設檔）
    ├── map-editor/               # MapEventEditor.tsx（類型樹狀清單、一鍵舖滿、樣板生成/重新生成）、WorldMapEditorModal.tsx、MapGraphViewerModal.tsx、EventBlockEditor.tsx
    ├── db-editor/                # DatabaseEditor.tsx（怪物/道具/材質/元素/法術/職業/地格表 CRUD）、AssetUploadPanel.tsx（自訂 2D 貼圖）
    ├── quest-editor/             # QuestEditor.tsx（任務階段編輯 + 全域旗標總覽）
    └── linter/                   # contentLinter.ts（靜態檢查與 BFS 連通性）、LinterAndExportTab.tsx
```

---

## 3. 核心遊戲系統規格（已實作行為）

### 3.1 世界與地圖探索
* **地圖與地格**：預設 **16×16** 格（`outdoor` / `town` / `dungeon`），每格獨立設定地板類型（草地、石板、沙漠、水域、岩漿、森林、山脈、陷阱坑、旋轉格、傳送點）與四向邊界（無牆面、實體牆、木門、上鎖鐵門、暗門）；支援地格預設 2D 貼圖與 2D 圖示（森林、山脈、傳送點、陷阱坑等）於 3D 場景渲染。
* **移動控制、快捷鍵與物理回饋**：
  * 鍵盤：`W/S`（`↑/↓`）前後移動、`Q/E`（`←/→`）左/右轉向、`A/D` 左/右平移、`空白鍵`/`Enter` 互動、`M` 檢視捲軸地圖、`R` 紮營休息（觸發 2 秒上下閉眼動畫）、`T` 任務日誌。
  * 被牆壁或門擋住時，攝影機觸發前衝並彈回的碰撞回饋。
* **時間、地格移動耗時與野外無縫世界**：
  * 城鎮／地下城每格固定消耗 **5 分鐘**；野外依資料庫「地格表」計算（石板基準 **15 分鐘**、沙漠 **25 分鐘**等），若該地格設定對應輔助技能（如登山術、游泳術）且存活隊員未全員持有，移動耗時乘上懲罰倍率。
  * 野外地圖可於世界地圖編輯器編排 `worldCoord`：相鄰側無提示直接無縫跨圖並在 3D 視野外圍延伸 8 格顯示相鄰地形；無相鄰側延伸不可通行的深海海域。
* **捲軸地圖、小地圖與探索法術**：
  * **羊皮紙捲軸地圖（`M`）**：包含「目前地圖詳細版（已探索地格、地標、人物與自身位置）」與「世界地圖情報（重要地標與已接任務）」雙分頁翻頁動畫。
  * **右上角戰爭迷霧小地圖**：以金色 SVG 箭頭標示玩家位置與朝向；**巫師之眼（Wizard Eye）** 可透視附近地格、紅色怪物點與紫色暗門；**勞埃德信標（Lloyd's Beacon）** 支援設置信標與跨地圖傳送返回。
  * **天氣、日夜天象與能見度系統**：城鎮／野外具備每日隨機天氣（晴 75%、陰 15% 且 25% 起霧、雨 10%）與 3D 動態天空：
    * **太陽／月亮與能見度**：晴天太陽 `06:00` 由正東方升起、`18:00` 落入正西方；`06:00~08:00` 能見度依分鐘由 `75%` 升至 `100%`，`16:00~18:00` 由 `100%` 降至 `75%`；夜間（`18:00~06:00`）出現月亮、雲層轉淺灰且能見度為 `75%`；陰天起霧與雨天為 `25%`，直接影響敵我遠距／魔法命中與傷害。
    * **循環雲層**：晴天與陰天雲層每 10 分鐘由北向南緩慢移動並循環。

### 3.2 隊伍、角色管理與傭兵招募
* **隊伍編制**：最多 **6 人**（預設 4 名角色：亞瑟/騎士、希爾薇/弓箭手、羅蘭/牧師、梅林/法師，另可招募最多 2 名傭兵）。
* **城鎮限定傭兵招募**：僅於 `map.type === 'town'` 地圖可開啟「冒險者酒館」或點擊底部「+ 招募傭兵」空位付費招募傭兵（`傭兵雷歐`、`女祭司菲歐娜`），非城鎮地圖自動停用並阻擋。
* **角色詳細面板**：點擊底部頭像開啟，支援左右按鈕切換檢視前後隊員、顯示七大主屬性與戰鬥總計（近戰/遠距總傷害、命中修正、魔法破防、總 AC）、有效元素抗力；右欄採 **背包／法術書分頁**（已裝備置頂，武器/護甲/盾牌限各 1、飾品限 3，未裝備物品可 **轉交** 給其他隊友；裝備只顯示最終計算數值，原始屬性/前綴與物品/法術說明皆以 `?` 懸浮 Hint 顯示）。

### 3.3 距離階段制回合戰鬥
* **視線與地形阻擋**：牆壁（`wall` / `locked_door` / `secret_door`）、森林（`forest`）與山脈（`mountain`）視為攻擊無法穿透；遇敵警戒（距離 `<= 3` 格）、遠近距攻擊、攻擊法術與敵人回合皆檢核 `hasLineOfSight`，受阻時不觸發遇敵或禁止攻擊。
* **物理免疫與元素抗性**：支援 `physicalImmune` 怪物（僅可用法術或帶元素附魔的武器傷害），以及依裝備與 `buff` 法術加成的 5 系元素抗力減傷。
以曼哈頓距離判定戰鬥階段與行動規則：

| 距離 | 戰鬥階段 | 我方移動 | 撤退按鈕 | 攻擊與施法規則 | 敵人回合行為 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`2 ~ 3` 格** | **遠距階段** | **可移動**（移動即結束我方回合，走離 `> 3` 格則脫離） | **停用（Disabled）** | 遠距射擊 / 攻擊法術可用，**須面向敵人**才有效；近戰停用；目標為隨機 | 具遠攻能力（`canRangedAttack`）者原地遠距射擊；無遠攻能力者朝我方移動 1 格並同步 3D 位置 |
| **`0 ~ 1` 格** | **近戰階段** | **鎖定（不可移動）** | **啟用（Enabled）**（成功率 `15%~90%`，隨敵人總強度降低） | 近戰攻擊 / 法術可用，遠距射擊停用；目標為隨機 | 執行近戰猛擊（`meleeDamage`） |

### 3.4 TCA 事件引擎與任務日誌
* **TCA（Trigger → Condition → Action）**：
  * **Trigger**：`on_step`、`on_interact`、`on_facing_wall`、`on_monster_defeat`。
  * **Condition**：`flag_equals`、`has_item`、`has_gold`、`has_gems`、`has_skill`、`quest_stage`、`day_equals`、`day_modulo`（支援調整前後順序）。
  * **Action**：`show_dialog`（玩家確認後才執行下一動作）、`set_flag`、`give_item`、`give_random_items`（可設數量範圍預設 1~3 與掉落稀有度 0~100）、`remove_item`、`modify_gold`、`modify_gems`、`teleport`（支援選填 `confirmText` 跳出確認框）、`open_edge`、`toggle_edges`、`set_tile_damage`、`start_combat`、`open_shop`、`prompt_password`（支援調整前後順序）。
  * 支援選填 `spriteAssetId`（含 NPC 與城鎮建築圖示），讓事件於 3D 場景顯示對應 2D Billboard。
* **任務日誌**：自動依據 `SaveState.flags` 推進主/支線任務階段並顯示目前目標。

---

## 4. 後台編輯器與實作進度

### 4.1 已完成里程碑狀態
* **Phase 1（核心引擎與可玩迴圈）**：已完成（Three.js 2.5D 場景、移動碰撞回饋、距離階段戰鬥、6 人隊伍、小地圖與任務日誌）。
* **Phase 2（後台編輯器與本地儲存）**：已完成（IndexedDB 自動暫存、`.mm3proj.json` 匯出/匯入、2D 地圖筆刷與四向牆面編輯、TCA 事件積木與排序、資料庫 CRUD、任務與旗標總覽、一鍵從選取格位試玩、Dev 模式寫入 `starterProject.json`）。
* **Phase 3（經典探索與自訂素材）**：已完成（18 格背包穿脫與使用、*巫師之眼* / *勞埃德信標*、城鎮限定傭兵招募、自訂 2D 貼圖上傳與內建素材覆寫、Content Linter 與 BFS 地圖連通性檢查）。

* **Phase 4（城鎮經濟、養成與經典解謎）**：已完成（商店/神殿/訓練場/魔法公會/導師學院/銀行/旅館/酒館 8 類設施、雙貨幣金幣＋寶石、自創角色建立與替換、密碼謎題 `prompt_password`、拉桿多點連動與陷阱地格、`day_equals`/`day_modulo`、力量撞門 Bash、完整異常狀態與 5 系抗力、物理免疫怪、戰鬥中近戰轉向不耗回合、指令列靠下對齊）。
* **Phase 5（裝備詞綴、探索法術、耐久與編輯器強化）**：主體已完成
  * **裝備與詞綴系統**：10 大 MM3 經典職業、22 種材質資料庫、5 系 × 5 級元素詞綴資料庫（可於後台隨機生成五級並編輯）；基底裝備去前綴，商店／掉寶／隨機事件依稀有度動態附加「元素-材質-基底名」前綴並加乘傷害與元素抗性；`enableDurability` 裝備損耗、破損禁裝與鐵匠修裝流程。
  * **法術系統**：探索法術（照明術、跳躍術、飄浮術、水上飄、穿透術、城市傳送）與一次性卷軸（`scroll`）；法術表可關聯元素表項目，施放攻擊或 `buff` 法術時套用對應元素傷害／抗性加成。
  * **後台編輯器強化**：道具表與元素表樹狀分類清單、**職業表** CRUD、**地格表** CRUD（野外移動耗時、輔助技能、懲罰倍率、預設 2D 貼圖含沙漠／岩漿、預設 2D 圖示含森林／山脈／傳送點／陷阱坑）；地圖列表依「野外／城鎮／地下城」樹狀分類與名稱排序、新增樣板與既有地圖重新隨機生成、**一鍵舖滿**（可勾選清空 2D 圖示與事件）、地圖刪除確認、拖拉式世界地圖編輯器與有向地圖關聯檢視器、以及可切換顯示的 Dev 元件識別標籤（`showComponentTags`）。
  * **環境與品質**：城鎮／野外 3D 日夜天象、循環雲層與動態能見度系統；`EditorView` 延遲載入與 `three`／`vendor`／`icons` `manualChunks` 拆包；核心公式、移動時間、視線阻擋、無縫跨圖與戰鬥單元測試（11 項全數通過）。
  * **尚未實作（後續擴充）**：`.zip` 專案包匯出/匯入（抽離大型自訂貼圖）、多區塊大世界與多陣營聲望範例劇本（見 4.3 規劃）。

### 4.2 原版參考資料（對照 `story/` 原版《魔法門III》說明與攻略整理）

依據 [story1.txt](file:///d:/Repositories/game-mm3/story/story1.txt) 與 [1991 魔法門3幻島歷險記 - 攻略.pdf](file:///d:/Repositories/game-mm3/story/1991%20%E9%AD%94%E6%B3%95%E9%96%803%E5%B9%BB%E5%B3%B6%E6%AD%B7%E9%9A%AA%E8%A8%98%20-%20%E6%94%BB%E7%95%A5.pdf) 之原版機制與玩法深度，後續規劃分為 **Phase 4（城鎮經濟、養成與解謎機制）** 與 **Phase 5（進階冒險與內容擴充）**：

### 4.3 後續規劃（Phase 6：大型專案包與多區塊世界擴充）
1. **大型專案包與多區塊世界範本**
   * 支援 `.zip` 專案包匯出/匯入（抽離大型自訂貼圖）。
   * 擴充多區塊大世界連結與多陣營聲望分支（善良/中立/邪惡城堡與多結局密碼鎖）範例劇本。

### 4.4 原版機制明細（歷史規劃歸檔）
1. **城鎮 6 大設施介面（串接 `ShopDef` 與 `open_shop`）**
   * **商店 / 武器防具行**：買賣裝備與補給品、支援神殿治療/休息後刷新商品。
   * **神殿（Temple）**：花費金幣治療異常狀態（中毒、生病、發瘋、石化、陣亡）與**捐獻**（觸發神殿祈禱旗標或暫時加成）。
   * **訓練場（Training Ground）**：檢核經驗值並付費升級（更新 HP/SP 與每回合攻擊次數），支援各城鎮設定等級上限（如 10 / 15 / 20 / 25 級）。
   * **魔法公會（Magic Guild）**：需持有對應「公會會員證」道具才可進入學習高階法術。
   * **銀行（Bank）與旅館（Inn）**：金幣/寶石存取生息；旅館提供自創角色替換與暫存任務道具管理。
2. **解謎互動與 TCA 引擎擴充**
   * **文字密碼 / 謎語輸入（`prompt_password`）**：支援雕像、寶箱與「次元鏡」輸入關鍵字觸發不同傳送目標或解鎖（如輸入城鎮代號傳送、回答謎語開啟閘門）。
   * **拉桿與多點連動機關**：單一拉桿可同時切換多處遠端閘門（`open_edge` / `close_edge`）與地洞陷阱狀態。
   * **日曆與條件觸發**：擴充 TCA 條件支援 `day_modulo` / `day_equals`（如特定天數才開啟的寶箱或事件），以及 `facing` 雕像轉向謎題。
   * **撞擊破門（Bash）**：依隊伍最高「力量」檢定撞開上鎖木門/障礙。
3. **資源、狀態與屬性系統深化**
   * **雙貨幣**：新增 **寶石（Gems）**（用於高階法術、技能導師與特殊交易）。
   * **異常狀態與元素抗力**：實作中毒、生病、發瘋、石化、衰弱、老化，以及火/電/冷/酸毒/魔法 5 系抗力與暫時 Buff（泉水/雕像加持，休息或跨日重置）。
   * **物理免疫怪物**：支援 `physicalImmune` 屬性（如鬼魂系敵人，僅能以法術或附魔武器擊敗）。

#### Phase 5：裝備詞綴、探索法術與完整戰役範本
1. **裝備材質、元素附魔與消耗品卷軸**
   * 擴充 `ItemDef` 支援 22 種**材質**（木→鐵→鋼→鑽石→黑曜石等加減 AC/命中/傷害）、6 系**元素附魔**（火/電/冷/酸毒/能量/魔法）、屬性詞綴，以及一次性施法的**法術卷軸（Scrolls）**。
   * 啟用 `enableDurability` 裝備損壞與鐵匠修裝流程，並補全 10 職業（含遊俠、德魯伊、野蠻人、盜賊、忍者、流浪漢）與完整職業裝備限制。
2. **經典探索法術擴充**
   * **照明術（Light）**：照亮黑暗地下城視野。
   * **跳躍術（Jump）**：跨越前方 1 格刀斧陣或地洞陷阱。
   * **飄浮術（Levitate）與水上飄（Walk on Water）**：免疫地面陷阱、跨越海域與漩渦探索。
   * **穿透術（Etherealize）與城市傳送（Town Portal）**：穿牆探索密室與快速回城。
3. **大型專案包與多區塊世界範本**
   * 支援 `.zip` 專案包匯出/匯入（抽離大型自訂貼圖）。
   * 擴充多區塊大世界連結與多陣營聲望分支（善良/中立/邪惡城堡與多結局密碼鎖）範例劇本。
