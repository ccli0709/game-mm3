import type { MapData, ProjectData } from '../../core/index.ts';
import { isEdgeBlocked } from '../../engine/index.ts';

export interface LintIssue {
  severity: 'error' | 'warning';
  category: string;
  message: string;
}

function isInBounds(map: MapData, x: number, y: number): boolean {
  return x >= 0 && x < map.width && y >= 0 && y < map.height;
}

/** 執行專案靜態內容檢查（Content Linter） */
export function lintProject(project: ProjectData): LintIssue[] {
  const issues: LintIssue[] = [];
  const mapById = new Map(project.maps.map((m) => [m.id, m]));
  const itemIds = new Set(project.database.items.map((i) => i.id));
  const monsterIds = new Set(project.database.monsters.map((m) => m.id));
  const skillIds = new Set(project.database.skills.map((s) => s.id));
  const shopIds = new Set(project.database.shops.map((s) => s.id));

  // 1. 檢查起始地圖與座標
  const startMap = mapById.get(project.meta.startMapId);
  if (!startMap) {
    issues.push({
      severity: 'error',
      category: '世界設定',
      message: `初始地圖「${project.meta.startMapId}」不存在。`,
    });
  } else if (
    !isInBounds(startMap, project.meta.startPosition.x, project.meta.startPosition.y)
  ) {
    issues.push({
      severity: 'error',
      category: '世界設定',
      message: `初始出生座標 (${project.meta.startPosition.x}, ${project.meta.startPosition.y}) 超出地圖邊界。`,
    });
  }

  // 2. 檢查地圖生成點與基本連通性
  for (const map of project.maps) {
    for (const spawn of map.spawns) {
      if (!isInBounds(map, spawn.position.x, spawn.position.y)) {
        issues.push({
          severity: 'error',
          category: '怪物生成',
          message: `地圖「${map.name}」的生成點 ${spawn.id} 座標超出邊界。`,
        });
      }
      for (const mid of spawn.monsterIds) {
        if (!monsterIds.has(mid)) {
          issues.push({
            severity: 'error',
            category: '怪物生成',
            message: `地圖「${map.name}」引用了不存在的怪物 ID「${mid}」。`,
          });
        }
      }
    }
  }

  // 3. 檢查所有 TCA 事件引用
  const setFlags = new Set<string>();
  const givenItems = new Set<string>();

  for (const evt of project.events) {
    const evtMap = mapById.get(evt.mapId);
    if (!evtMap) {
      issues.push({
        severity: 'error',
        category: '事件',
        message: `事件「${evt.name}」綁定的地圖「${evt.mapId}」不存在。`,
      });
    } else if (!isInBounds(evtMap, evt.x, evt.y)) {
      issues.push({
        severity: 'error',
        category: '事件',
        message: `事件「${evt.name}」座標 (${evt.x}, ${evt.y}) 超出地圖「${evtMap.name}」邊界。`,
      });
    }

    for (const cond of evt.conditions) {
      if (cond.type === 'has_item' && !itemIds.has(cond.itemId)) {
        issues.push({
          severity: 'error',
          category: '事件條件',
          message: `事件「${evt.name}」檢查了不存在的道具「${cond.itemId}」。`,
        });
      }
      if (cond.type === 'has_skill' && !skillIds.has(cond.skillId)) {
        issues.push({
          severity: 'error',
          category: '事件條件',
          message: `事件「${evt.name}」檢查了不存在的技能「${cond.skillId}」。`,
        });
      }
    }

    for (const act of evt.actions) {
      if (act.type === 'set_flag') {
        setFlags.add(act.flagKey);
      }
      if (act.type === 'give_item') {
        givenItems.add(act.itemId);
        if (!itemIds.has(act.itemId)) {
          issues.push({
            severity: 'error',
            category: '事件動作',
            message: `事件「${evt.name}」發放了不存在的道具「${act.itemId}」。`,
          });
        }
      }
      if (act.type === 'teleport' || act.type === 'open_edge') {
        const targetMap = mapById.get(act.mapId);
        if (!targetMap) {
          issues.push({
            severity: 'error',
            category: '事件動作',
            message: `事件「${evt.name}」指向不存在的目標地圖「${act.mapId}」。`,
          });
        } else if (!isInBounds(targetMap, act.x, act.y)) {
          issues.push({
            severity: 'error',
            category: '事件動作',
            message: `事件「${evt.name}」目標座標 (${act.x}, ${act.y}) 超出地圖「${targetMap.name}」邊界。`,
          });
        }
      }
      if (act.type === 'start_combat') {
        for (const mid of act.monsterIds) {
          if (!monsterIds.has(mid)) {
            issues.push({
              severity: 'error',
              category: '事件動作',
              message: `事件「${evt.name}」觸發了不存在的怪物「${mid}」。`,
            });
          }
        }
      }
      if (act.type === 'open_shop' && !shopIds.has(act.shopId)) {
        issues.push({
          severity: 'error',
          category: '事件動作',
          message: `事件「${evt.name}」開啟了不存在的商店「${act.shopId}」。`,
        });
      }
    }
  }

  // 4. 檢查任務階段所需的旗標是否有任何事件負責寫入
  for (const quest of project.quests) {
    for (const stage of quest.stages) {
      if (!setFlags.has(stage.requiredFlagKey)) {
        issues.push({
          severity: 'warning',
          category: '任務斷鏈',
          message: `任務「${quest.title}」階段 ${stage.index + 1} 依賴旗標「${stage.requiredFlagKey}」，但沒有任何事件會設定此旗標。`,
        });
      }
    }
  }

  // 5. 起始地圖 BFS 連通性檢查（偵測完全封死的區域）
  if (startMap && isInBounds(startMap, project.meta.startPosition.x, project.meta.startPosition.y)) {
    const visited = new Set<string>();
    const queue: Array<{ x: number; y: number }> = [
      { x: project.meta.startPosition.x, y: project.meta.startPosition.y },
    ];
    visited.add(`${project.meta.startPosition.x},${project.meta.startPosition.y}`);

    const dirs = [
      { edge: 'N' as const, opp: 'S' as const, dx: 0, dy: -1 },
      { edge: 'E' as const, opp: 'W' as const, dx: 1, dy: 0 },
      { edge: 'S' as const, opp: 'N' as const, dx: 0, dy: 1 },
      { edge: 'W' as const, opp: 'E' as const, dx: -1, dy: 0 },
    ];

    while (queue.length > 0) {
      const cur = queue.shift()!;
      const tile = startMap.tiles[cur.y][cur.x];
      for (const d of dirs) {
        if (isEdgeBlocked(tile.edges[d.edge])) continue;
        const nx = cur.x + d.dx;
        const ny = cur.y + d.dy;
        if (!isInBounds(startMap, nx, ny)) continue;
        const nextTile = startMap.tiles[ny][nx];
        if (isEdgeBlocked(nextTile.edges[d.opp])) continue;
        const key = `${nx},${ny}`;
        if (!visited.has(key)) {
          visited.add(key);
          queue.push({ x: nx, y: ny });
        }
      }
    }

    const total = startMap.width * startMap.height;
    if (visited.size < total) {
      issues.push({
        severity: 'warning',
        category: '地圖連通性',
        message: `起始地圖「${startMap.name}」有 ${total - visited.size} 個地格目前無法從出生點直接走達（可能被牆壁或上鎖門隔離）。`,
      });
    }
  }

  // 6. 任務完整性檢查（懸空旗標、前置循環、失效地圖與座標）
  const questById = new Map(project.quests.map((q) => [q.id, q]));
  for (const quest of project.quests) {
    if (quest.giverMapId) {
      const gMap = mapById.get(quest.giverMapId);
      if (!gMap) {
        issues.push({
          severity: 'warning',
          category: '任務',
          message: `任務「${quest.title}」發起地圖「${quest.giverMapId}」不存在。`,
        });
      } else if (quest.giverPos && !isInBounds(gMap, quest.giverPos.x, quest.giverPos.y)) {
        issues.push({
          severity: 'warning',
          category: '任務',
          message: `任務「${quest.title}」發起座標 (${quest.giverPos.x}, ${quest.giverPos.y}) 超出地圖「${gMap.name}」邊界。`,
        });
      }
    }

    quest.stages.forEach((stage, idx) => {
      if (!setFlags.has(stage.requiredFlagKey)) {
        issues.push({
          severity: 'warning',
          category: '任務',
          message: `任務「${quest.title}」階段 ${idx + 1} 的旗標「${stage.requiredFlagKey}」未出現在任何事件的 set_flag 動作中。`,
        });
      }
      if (stage.mapId) {
        const sMap = mapById.get(stage.mapId);
        if (!sMap) {
          issues.push({
            severity: 'warning',
            category: '任務',
            message: `任務「${quest.title}」階段 ${idx + 1} 目標地圖「${stage.mapId}」不存在。`,
          });
        } else if (stage.targetPos && !isInBounds(sMap, stage.targetPos.x, stage.targetPos.y)) {
          issues.push({
            severity: 'warning',
            category: '任務',
            message: `任務「${quest.title}」階段 ${idx + 1} 目標座標 (${stage.targetPos.x}, ${stage.targetPos.y}) 超出地圖「${sMap.name}」邊界。`,
          });
        }
      }
    });

    // DFS 檢查前置任務循環依賴
    const visiting = new Set<string>();
    const hasCycle = (id: string): boolean => {
      if (visiting.has(id)) return true;
      visiting.add(id);
      const node = questById.get(id);
      for (const pid of node?.prerequisiteQuestIds ?? []) {
        if (hasCycle(pid)) return true;
      }
      visiting.delete(id);
      return false;
    };
    if (hasCycle(quest.id)) {
      issues.push({
        severity: 'error',
        category: '任務',
        message: `任務「${quest.title}」的前置任務設定存在循環依賴，將導致任務永遠無法解鎖。`,
      });
    }
  }

  return issues;
}
