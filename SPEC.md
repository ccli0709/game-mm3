# 《魔法門III》風格回合制 RPG 與自訂編輯器 — 系統規格書（SPEC）

> **專案代號**：`game-mm3`  
> **語言規範**：全介面、遊戲內建資料、任務文本與開發規格皆採 **繁體中文（zh-TW）**  
> **核心理念**：致敬《魔法門III：幻島歷險記》（*Might and Magic III: Isles of Terra*）的「第一人稱網格探索（Grid-based Blobber）＋ 距離階段制回合戰鬥」，結合現代化輔助體驗（預設小地圖、任務日誌），並透過 **Runtime 與後台編輯器共用同一套資料 Schema**，實現零後端成本的純 Web 創作與遊玩平台。

---

## 1. 技術棧與架構總覽

### 1.1 技術選型
* **前端框架**：Vite + React 19 + TypeScript（嚴格模式 `strict: true`）
* **狀態管理**：Zustand + `zundo`（提供編輯器與系統操作的 Undo/Redo 歷史紀錄）
* **2.5D 渲染引擎**：Three.js
  * 地圖結構採用輕量網格方塊（地板、天花板、四向牆面/門）搭配 `NearestFilter` 維持像素貼圖銳利度。
  * 怪物、NPC、寶箱、環境物件採用 **Billboard（紙片人朝向攝影機）**，大幅降低美術與模型製作門檻。
* **資料驗證與型別推導**：Zod（單一真實來源 Single Source of Truth，同時處理 TS 型別、JSON 匯入驗證、後台表單校驗與 Content Linter）
* **本地持久化與專案包**：
  * **工作區自動暫存**：IndexedDB（透過 `idb-keyval` 或輕量封裝，避免瀏覽器重整遺失編輯進度）
  * **專案匯出/匯入**：單一 `.mm3proj.json`（純文字 JSON，使用內建素材 ID），並預留 `.zip`（JSZip 打包 JSON + 未來自訂上傳貼圖）擴充介面。

### 1.2 雙模式一體化設計
單一 Web App 支援即時切換兩種模式，共用狀態與渲染器：
1. **遊玩模式（Play Mode）**：第一人稱主視窗、6 人頭像列、小地圖、任務日誌、戰鬥與對話 UI。
2. **後台編輯器（Editor Mode）**：地圖與事件編輯、資料庫 CRUD、任務與對話編輯、靜態內容檢查（Linter）與專案匯出，支援從任意座標點擊 **「從此處試玩」** 直接切換至遊玩模式。

---

## 2. 模組化目錄結構（Folder Architecture）

各功能模組嚴格依職責拆分至獨立資料夾，遵守單向依賴原則（`ui` / `editor` → `engine` / `renderer` → `core`）：

```text
src/
├── core/                   # 核心領域模型、常數與純函式公式（零 React/Three 依賴）
│   ├── schemas/            # Zod Schemas（Project, Map, Tile, Event, Quest, Database, Save）
│   ├── formulas/           # 戰鬥傷害、命中率、速度順位、升級經驗與屬性計算
│   └── types/              # 由 Zod 推導出的共用 TypeScript 型別
├── engine/                 # 遊戲執行期邏輯與狀態機（純邏輯，可獨立跑單元測試）
│   ├── movement/           # 網格移動、90°轉向、碰撞與通行條件判定
│   ├── combat/             # 遠距/近戰階段切換、回合佇列、AI 行為、戰利品結算
│   ├── events/             # TCA（Trigger-Condition-Action）事件直譯器與旗標系統
│   ├── party/              # 6 人隊伍編制、創角、傭兵招募、18 格背包、休息邏輯
│   └── quests/             # 任務進度追蹤與自動更新狀態機
├── renderer/               # Three.js 2.5D 場景渲染模組
│   ├── scene/              # 地圖幾何網格生成（牆壁、門、地板、天花板、特殊地格）
│   ├── billboards/         # 怪物、NPC、互動物件 2D Sprite 投影與動畫
│   └── camera/             # 第一人稱平滑移動/轉向插值（Lerp）與視角震動
├── assets/                 # 素材管理與抽象解析層
│   ├── builtin/            # 內建預設像素/手繪風貼圖與圖示清單
│   ├── resolver/           # AssetResolver（將 assetId 轉為內建圖檔或未來上傳的 Blob URL）
│   └── palettes/           # 預設配色與地磚風格設定
├── storage/                # 本地儲存與檔案 I/O
│   ├── indexeddb/          # 編輯器草稿與遊戲存檔（SaveSlot）自動讀寫
│   └── exporter/           # .mm3proj.json 匯出/匯入與 Zod 驗證（預留 .zip 擴充）
├── data/                   # 預設繁體中文遊戲範例資料（Starter Project）
│   ├── maps/               # 新手村城鎮與初始地下城範例地圖
│   └── database/           # 預設職業、種族、技能、法術、道具與怪物表
├── i18n/                   # 繁體中文（zh-TW）介面字典與訊息格式化工具
├── ui/                     # 遊玩模式 React 介面元件
│   ├── hud/                # 6 人頭像狀態列、羅盤、小地圖（Minimap）、快捷鍵列
│   ├── combat/             # 戰鬥指令面板、目標選擇、戰鬥紀錄（Log）
│   ├── panels/             # 角色詳細面板、18 格背包、法術書、任務日誌（Quest Log）
│   └── dialogs/            # NPC 對話框、事件旁白、商店/旅館/神廟互動介面
├── editor/                 # 後台編輯器 React 介面模組
│   ├── map-editor/         # 2D 網格畫布、筆刷工具列、4 向牆面切換、事件標記層
│   ├── event-editor/       # TCA 視覺化積木編輯器（觸發器 / 條件 / 動作）
│   ├── db-editor/          # 怪物、道具、法術、職業表單編輯介面
│   ├── quest-editor/       # 任務主支線與階段（Stage）設定介面
│   ├── linter/             # 內容靜態檢查器（Content Linter）邏輯與報告面板
│   └── layout/             # 編輯器頂部工具列（存檔、匯出/匯入、一鍵試玩）
└── store/                  # Zustand 全域狀態切片（gameStore, editorStore, projectStore）
```

---

## 3. 核心遊戲系統規格

### 3.1 世界與地圖探索
* **地圖維度**：每張地圖預設為 **16×16** 格，後台支援自訂任意寬高（`width × height`，建議上限 64×64）。地圖類型分為 `outdoor`（戶外）、`town`（城鎮）、`dungeon`（地下城）。
* **地格結構（Tile）**：
  * **地板類型**：草地、石板、水域、岩漿、森林、山脈、陷阱（Pit/傷害）、傳送格（Teleporter）、旋轉格（Spinner）。
  * **四向邊界（N/E/S/W Edge）**：獨立設定 `none`（無阻擋）、`wall`（實體牆）、`door`（門）、`locked_door`（上鎖門）、`secret_door`（暗門，調查後可開啟）。
  * **通行權限**：特定地形（如山脈、森林、水域）可設定需具備對應技能或法術（如登山術、水上行走）才可進入。
* **現代化探索輔助**：
  * **預設小地圖（Minimap）**：開啟遊戲即顯示，採「戰爭迷霧」機制——踏過或視野內（預設前方 1–2 格）之地格自動繪製於小地圖；施放 *巫師之眼（Wizard Eye）* 可額外顯示鄰近怪物與隱藏門位置。
  * **羅盤**：HUD 固定顯示目前面對方位（北/東/南/西）與座標 `(x, y)`。

### 3.2 隊伍、角色與物資管理
* **隊伍編制**：最多 **6 人**（最多 4 名玩家自創角色 + 最多 2 名遊戲內招募的傭兵 Hirelings）。
* **MVP 創角配置**（後台資料庫可自由新增擴充）：
  * **種族（2 種）**：人類（Human，均衡）、精靈（Elf，高智力與速度、較低體質）。
  * **職業（4 種）**：騎士（Knight，近戰坦克與重甲）、弓箭手（Archer，遠距主力與輕量秘法）、牧師（Cleric，神聖治療與輔助）、法師（Sorcerer，高爆發秘法與探索法術）。
* **核心屬性（7 大主屬性）**：
  * **力量（Might）**：影響近戰傷害與破門檢定
  * **智力（Intelligence）**：影響秘法系最大法力（SP）
  * **魅力/信仰（Personality）**：影響神聖系最大法力（SP）
  * **體質（Endurance）**：影響最大生命（HP）與抗性
  * **速度（Speed）**：影響戰鬥行動順序與閃避
  * **精準（Accuracy）**：影響近戰與遠距命中率
  * **幸運（Luck）**：影響暴擊、陷阱閃避與掉落
* **次要技能（Utility Skills）**：保留 MM3 特色技能樹（如開鎖、辨識、商人議價、登山、尋路、臂力大師等），由城鎮導師付費學習；**不綁死基礎小地圖與羅盤功能**，改為提供額外探索便利或數值加成。
* **背包與休息**：
  * **18 格背包**：每位角色獨立擁有 18 格裝備與道具欄（包含已裝備物品與任務關鍵道具）。
  * **輕量化休息**：於安全區域（如城鎮旅館或紮營）可進行休息恢復 HP/SP 並推進遊戲時間；系統保留「休息消耗食物」開關（預設於專案設定中為可選，MVP 預設開啟但提供寬鬆補給）。
  * **Phase 2 預留**：裝備損壞與鐵匠修裝機制於資料結構預留 `durability` 欄位，MVP 階段先不啟用消耗邏輯。

### 3.3 距離階段制回合戰鬥
完美還原 MM3 標誌性的「距離感」回合制：
1. **接戰與距離判定**：
   * 隊伍與敵群之間的距離以「格數（Distance）」計算（例如 `0` = 同格近戰，`1` = 中距離，`2+` = 遠距離）。
   * 當敵群進入視野且距離 `>= 1` 時即可開戰。
2. **階段切換**：
   * **遠距階段（`distance >= 1`）**：雙方尚未貼身。我方可使用弓箭、投擲武器或遠程法術攻擊；近戰角色可選擇防禦、待命或施法。每回合結束時，具移動意圖的敵人會向我方推進 1 格。
   * **近戰階段（`distance == 0`）**：敵人抵達同格後進入近戰，**遠距武器無法使用**，改以近戰武器與法術肉搏。
3. **行動順序與多段攻擊**：
   * 每回合開始時，場上所有存活角色與怪物依 `Speed + 隨機浮動值` 排序決定行動順位。
   * 近戰/遠距攻擊次數（Attacks per Round）隨角色等級與職業成長。
4. **戰敗與撤退**：
   * 支援嘗試撤退（依速度與敵人數量判定成功率，成功則退回上一安全座標）。

### 3.4 任務日誌與 TCA 事件引擎
* **TCA 事件模型（Trigger → Condition → Action）**：
  * **Trigger（觸發器）**：`on_step`（踩入地格）、`on_interact`（空白鍵/點擊互動）、`on_facing_wall`（面向特定牆面互動）、`on_monster_defeat`（擊敗指定怪群）。
  * **Condition（條件判斷）**：支援 `AND / OR` 邏輯組合，可檢查全域旗標（`flag`）、隊伍持有道具、金幣數量、指定職業或技能等級、任務目前階段。
  * **Action（執行動作）**：依序執行陣列動作——顯示繁中對話/旁白、選項分支、增減旗標、推進任務階段、給予/扣除道具或金幣、改變目標地格或牆面狀態（例如開暗門）、傳送至指定地圖座標（Teleport）、強制進入戰鬥（`start_combat`）、開啟商店/旅館/神廟介面。
* **現代化任務日誌（Quest Log）**：
  * 每個任務包含主標題、分類（主線/支線）、各階段說明文字（`stages[]`），並綁定對應的 `flag` 條件。當事件改寫旗標時，任務日誌自動解鎖新進度並給予玩家提示，無須手動維護雙份狀態。

---

## 4. 核心資料模型規格（Zod Schema 草案）

所有專案資料匯出為單一 JSON 時，遵循以下結構：

```typescript
export interface ProjectData {
  meta: {
    version: string;          // Schema 版本號，例如 "1.0.0"
    title: string;            // 專案名稱（繁中）
    author: string;
    startMapId: string;       // 初始出生點地圖
    startPosition: { x: number; y: number; facing: 'N' | 'E' | 'S' | 'W' };
    rules: {
      requireFoodOnRest: boolean;
      enableDurability: boolean; // MVP 預設 false
    };
  };
  database: {
    races: RaceDef[];
    classes: ClassDef[];
    skills: SkillDef[];
    spells: SpellDef[];
    items: ItemDef[];
    monsters: MonsterDef[];
    hirelings: CharacterTemplate[];
    shops: ShopDef[];
  };
  maps: MapData[];
  events: EventData[];
  quests: QuestDef[];
  assets: {
    customTextures: CustomAssetMeta[]; // 預留未來上傳貼圖映射
  };
}
```

### 關鍵子結構說明
* **`MapData`**：含 `id`, `name`, `type`, `width`, `height`, `ambientLight`, `tiles: TileData[][]`, `spawns: MonsterSpawn[]`。
* **`TileData`**：含 `floorType`, `textureId`, `edges: { N: EdgeType; E: EdgeType; S: EdgeType; W: EdgeType }`, `requiredSkillId?`, `damageOnStep?`, `teleportTarget?`。
* **`EventData`**：含 `id`, `mapId`, `x`, `y`, `facing?`（可限定面向某方向才觸發）, `trigger`, `repeatable: boolean`, `conditions: Condition[]`, `actions: Action[]`。

---

## 5. 後台編輯器功能規格（4 大分頁）

編輯器頂部常駐工具列：**專案名稱**、**自動儲存狀態**、**匯入 JSON**、**匯出 JSON**、**「從選取格位試玩」按鈕**。

1. **分頁一：地圖與事件編輯器（Map & Event Editor）**
   * **左側**：地圖清單（新增/刪除/調整尺寸）與圖層筆刷（地板材質、四向牆壁/門/暗門、怪物出生點）。
   * **中央**：2D 互動網格畫布，支援滑鼠拖曳繪製、右鍵吸取屬性、清楚標示出入口與已綁定事件的座標圖示。
   * **右側**：選中地格的屬性檢查器 + 該格位綁定的 **TCA 事件積木列表**（可用下拉選單與表單直接新增條件與動作，無須手寫 JSON）。
2. **分頁二：資料庫編輯器（Database Editor）**
   * 以左側列表 + 右側表單的方式管理所有遊戲數值：怪物（HP、速度、是否具遠距攻擊、Sprite ID、掉落表）、道具（類型、數值加成、價格、圖示）、法術（消耗 SP、目標範圍、效果公式）、職業與技能。
3. **分頁三：任務與對話編輯器（Quest & Dialog Editor）**
   * 管理主線/支線任務的階段描述與對應的觸發旗標；提供全域旗標（Flag Registry）總覽表，避免拼字錯誤造成斷鏈。
4. **分頁四：專案檢查器與匯出（Linter & Export）**
   * **一鍵靜態檢查（Content Linter）** 自動掃描並列出錯誤（Error）與警告（Warning）：
     * 傳送點或事件指向不存在的 `mapId` 或超出邊界的 `(x, y)`。
     * 條件或任務引用了未定義的 `flag`、`itemId` 或 `monsterId`。
     * 任務關鍵道具未放置於任何寶箱、商店或怪物掉落表中。
     * 地圖存在完全封閉、無法從出生點抵達的區域（BFS 連通性檢查）。

---

## 6. 繁體中文化規範（zh-TW）

* **UI 與編輯器**：所有按鈕、標籤、提示訊息、錯誤報告（包含 Linter 提示）皆以自然流暢的台灣繁體中文撰寫。
* **i18n 結構**：文字集中於 `src/i18n/zh-TW.ts`（UI 文案）與 `src/data/`（內建遊戲世界觀資料），程式碼內不散落寫死的中文提示字串，方便未來若需擴充多語系時抽換。

---

## 7. MVP 開發里程碑（階段切分）

| 階段 | 目標 | 交付內容 |
| :--- | :--- | :--- |
| **Phase 1：核心引擎與可玩迴圈** | 跑通第一人稱移動與戰鬥 | `core/` Schemas、Three.js 2.5D 網格渲染、6 人隊伍（4 預設職業）、小地圖、遠距→近戰回合戰鬥、1 張示範城鎮 + 1 張示範地下城。 |
| **Phase 2：後台編輯器與本地儲存** | 達成「所見即所得」自訂 | IndexedDB 自動存檔、JSON 匯出/匯入、地圖筆刷與四向牆壁編輯、TCA 事件視覺化編輯器、資料庫與任務編輯器、一鍵原地試玩。 |
| **Phase 3：Linter 與 MM3 深度機制** | 完善創作體驗與硬核擴充 | Content Linter（連通性與斷鏈檢查）、次要技能導師、傭兵招募、*Wizard Eye* / *Lloyd's Beacon* 等經典探索法術、自訂 2D 貼圖上傳介面、裝備損壞開關。 |
