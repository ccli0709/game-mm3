import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Compass,
  Hand,
  RotateCcw,
  RotateCw,
  Tent,
} from 'lucide-react';
import { zhTW } from '../i18n/zh-TW.ts';
import { FirstPersonViewport } from '../renderer/index.ts';
import { useGameStore } from '../store/index.ts';
import { CombatOverlay } from './combat/CombatOverlay.tsx';
import { DialogBox } from './dialogs/DialogBox.tsx';
import { Minimap } from './hud/Minimap.tsx';
import { PartyBar } from './hud/PartyBar.tsx';
import { QuestLogModal } from './panels/QuestLogModal.tsx';

export function PlayView() {
  const {
    project,
    save,
    combat,
    dialogQueue,
    defeatedSpawnIds,
    systemMessage,
    move,
    turn,
    interact,
    restParty,
    dismissDialog,
    combatAttack,
    combatCastSpell,
    combatDefend,
    combatRetreat,
    closeCombatResult,
  } = useGameStore();

  const [showQuests, setShowQuests] = useState(false);

  const currentMap =
    project.maps.find((m) => m.id === save.mapId) ?? project.maps[0];

  // 鍵盤操作（W/Q/S/E 移動轉向、A/D 平移、Space 互動）
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showQuests) return;
      switch (e.key.toLowerCase()) {
        case 'w':
        case 'arrowup':
          e.preventDefault();
          move('forward');
          break;
        case 's':
        case 'arrowdown':
          e.preventDefault();
          move('backward');
          break;
        case 'q':
        case 'arrowleft':
          e.preventDefault();
          turn('left');
          break;
        case 'e':
        case 'arrowright':
          e.preventDefault();
          turn('right');
          break;
        case 'a':
          e.preventDefault();
          move('strafeLeft');
          break;
        case 'd':
          e.preventDefault();
          move('strafeRight');
          break;
        case ' ':
        case 'enter':
          e.preventDefault();
          interact();
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [move, turn, interact, showQuests]);

  const currentActor = combat?.turnQueue[combat.currentTurnIndex];
  const activeMemberId =
    currentActor?.kind === 'party' ? currentActor.id : undefined;

  return (
    <div className="play-layout">
      {/* 左側第一人稱主視窗 */}
      <div className="viewport-wrap">
        <FirstPersonViewport
          map={currentMap}
          position={save.position}
          monsters={project.database.monsters}
          defeatedSpawnIds={defeatedSpawnIds}
        />

        {systemMessage && !combat && dialogQueue.length === 0 && (
          <div className="system-toast">{systemMessage}</div>
        )}

        {dialogQueue.length > 0 && (
          <DialogBox
            speaker={dialogQueue[0].speaker}
            text={dialogQueue[0].text}
            onNext={dismissDialog}
          />
        )}

        {combat && (
          <CombatOverlay
            combat={combat}
            party={save.party}
            database={project.database}
            onAttack={combatAttack}
            onCastSpell={combatCastSpell}
            onDefend={combatDefend}
            onRetreat={combatRetreat}
            onCloseResult={closeCombatResult}
          />
        )}
      </div>

      {/* 右側資訊與導航欄 */}
      <aside className="sidebar">
        <div className="panel-box">
          <div className="panel-title">
            <span>{currentMap.name}</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Compass size={13} />
              {zhTW.directions[save.position.facing]} ({save.position.x},{' '}
              {save.position.y})
            </span>
          </div>
          <Minimap
            map={currentMap}
            position={save.position}
            exploredCoords={save.exploredTiles[currentMap.id] ?? []}
          />
        </div>

        <div className="panel-box" style={{ fontSize: 12, display: 'flex', justifyContent: 'space-between' }}>
          <span>
            {zhTW.hud.gold}：<strong>{save.gold}</strong>
          </span>
          <span>
            {zhTW.hud.food}：<strong>{save.food}</strong>
          </span>
          <span>{zhTW.hud.day.replace('{day}', String(save.day))}</span>
        </div>

        <div className="panel-box">
          <div className="panel-title">
            <span>移動控制（W/Q/S/E + A/D）</span>
          </div>
          <div className="dpad-grid">
            <button type="button" className="btn" onClick={() => turn('left')} title="左轉 (Q)">
              <RotateCcw size={14} />
            </button>
            <button type="button" className="btn" onClick={() => move('forward')} title="前進 (W)">
              <ArrowUp size={14} />
            </button>
            <button type="button" className="btn" onClick={() => turn('right')} title="右轉 (E)">
              <RotateCw size={14} />
            </button>
            <button type="button" className="btn" onClick={() => move('strafeLeft')} title="左平移 (A)">
              <ArrowLeft size={14} />
            </button>
            <button type="button" className="btn" onClick={() => move('backward')} title="後退 (S)">
              <ArrowDown size={14} />
            </button>
            <button type="button" className="btn" onClick={() => move('strafeRight')} title="右平移 (D)">
              <ArrowRight size={14} />
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <button type="button" className="btn btn-primary" onClick={interact}>
            <Hand size={14} /> {zhTW.hud.interact}（空白鍵）
          </button>
          <button type="button" className="btn" onClick={restParty}>
            <Tent size={14} /> {zhTW.hud.rest}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => setShowQuests(true)}
          >
            <BookOpen size={14} /> {zhTW.hud.questLog}
          </button>
        </div>
      </aside>

      {/* 底部 6 人隊伍狀態列 */}
      <PartyBar
        party={save.party}
        classes={project.database.classes}
        activeMemberId={activeMemberId}
      />

      {showQuests && (
        <QuestLogModal
          quests={project.quests}
          save={save}
          onClose={() => setShowQuests(false)}
        />
      )}
    </div>
  );
}
