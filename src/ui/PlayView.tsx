import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Compass,
  Hammer,
  Hand,
  Map as MapIcon,
  RotateCcw,
  RotateCw,
  Tent,
} from 'lucide-react';
import { zhTW } from '../i18n/zh-TW.ts';
import { formatTimeHHMM, getEffectiveVisibility, getWeatherLabel } from '../core/index.ts';
import { hasLineOfSight, isFacingTarget } from '../engine/index.ts';
import { FirstPersonViewport } from '../renderer/index.ts';
import { useGameStore } from '../store/index.ts';
import { DevComponentTag } from './DevComponentTag.tsx';
import { CombatOverlay } from './combat/CombatOverlay.tsx';
import { DialogBox } from './dialogs/DialogBox.tsx';
import { PasswordPromptModal } from './dialogs/PasswordPromptModal.tsx';
import { Minimap } from './hud/Minimap.tsx';
import { PartyBar } from './hud/PartyBar.tsx';
import { HirelingModal } from './panels/HirelingModal.tsx';
import { PartyCharacterModal } from './panels/PartyCharacterModal.tsx';
import { QuestLogModal } from './panels/QuestLogModal.tsx';
import { ShopModal } from './panels/ShopModal.tsx';
import { WorldMapScrollModal } from './panels/WorldMapScrollModal.tsx';

export function PlayView() {
  const {
    project,
    save,
    combat,
    dialogQueue,
    pendingTeleport,
    pendingPassword,
    activeShopId,
    defeatedSpawnIds,
    systemMessage,
    bumpEvent,
    wizardEyeActive,
    move,
    turn,
    interact,
    bashFrontDoor,
    restParty,
    dismissDialog,
    resolvePendingTeleport,
    submitPasswordPrompt,
    cancelPasswordPrompt,
    closeShop,
    buyShopItem,
    sellShopItem,
    repairShopItem,
    templeHealMember,
    templeDonate,
    trainPartyMember,
    learnGuildSpell,
    learnTrainerSkill,
    bankDeposit,
    bankWithdraw,
    createCustomPartyMember,
    removeCustomPartyMember,
    toggleEquipItem,
    useInventoryItem,
    dropInventoryItem,
    transferInventoryItem,
    castOutOfCombatSpell,
    recruitHireling,
    dismissHireling,
    combatAttack,
    combatCastSpell,
    combatDefend,
    combatRetreat,
    closeCombatResult,
  } = useGameStore();

  const [showQuests, setShowQuests] = useState(false);
  const [showMapScroll, setShowMapScroll] = useState(false);
  const [restAnimKey, setRestAnimKey] = useState(0);
  const [isRestingAnim, setIsRestingAnim] = useState(false);
  const restTimersRef = useRef<number[]>([]);
  const [showHirelings, setShowHirelings] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [viewportHitFx, setViewportHitFx] = useState(false);
  const prevTotalHpRef = useRef<number | null>(null);

  // 隊伍總 HP 減少時，讓主視窗產生短暫受擊震動與濺血感
  useEffect(() => {
    const totalHp = save.party.reduce((sum, m) => sum + m.hp.current, 0);
    const prev = prevTotalHpRef.current;
    prevTotalHpRef.current = totalHp;
    if (prev !== null && totalHp < prev) {
      setViewportHitFx(true);
      const timer = window.setTimeout(() => setViewportHitFx(false), 450);
      return () => window.clearTimeout(timer);
    }
  }, [save.party]);

  const currentMap =
    project.maps.find((m) => m.id === save.mapId) ?? project.maps[0];
  const isInTown = currentMap.type === 'town';

  useEffect(() => {
    const timers = restTimersRef.current;
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const handleRestParty = useCallback(() => {
    if (combat || isRestingAnim) return;
    if (project.meta.rules.requireFoodOnRest && save.food < 1) {
      restParty();
      return;
    }
    setIsRestingAnim(true);
    setRestAnimKey((k) => k + 1);
    const midTimer = window.setTimeout(() => {
      restParty();
    }, 950);
    const endTimer = window.setTimeout(() => {
      setIsRestingAnim(false);
    }, 2000);
    restTimersRef.current.push(midTimer, endTimer);
  }, [combat, isRestingAnim, project.meta.rules.requireFoodOnRest, save.food, restParty]);

  // 鍵盤操作（W/Q/S/E 移動轉向、A/D 平移、Space 互動）
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (showMapScroll && (key === 'm' || key === 'escape')) {
        e.preventDefault();
        setShowMapScroll(false);
        return;
      }
      if (showQuests && (key === 't' || key === 'escape')) {
        e.preventDefault();
        setShowQuests(false);
        return;
      }
      if (
        showQuests ||
        showMapScroll ||
        showHirelings ||
        selectedMemberId ||
        activeShopId ||
        pendingPassword
      ) {
        return;
      }
      switch (key) {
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
        case 'b':
          e.preventDefault();
          bashFrontDoor();
          break;
        case 'm':
          e.preventDefault();
          setShowMapScroll(true);
          break;
        case 'r':
          e.preventDefault();
          handleRestParty();
          break;
        case 't':
          e.preventDefault();
          setShowQuests(true);
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    move,
    turn,
    interact,
    bashFrontDoor,
    handleRestParty,
    showQuests,
    showMapScroll,
    showHirelings,
    selectedMemberId,
    activeShopId,
    pendingPassword,
  ]);

  const currentActor = combat?.turnQueue[combat.currentTurnIndex];
  const activeMemberId =
    currentActor?.kind === 'party' ? currentActor.id : undefined;

  return (
    <div className="play-layout">
      {/* 左側第一人稱主視窗 */}
      <div className={`viewport-wrap ${viewportHitFx ? 'fx-hit-shake' : ''}`}>
        {viewportHitFx && <div className="fx-blood-overlay" />}
        <FirstPersonViewport
          map={currentMap}
          allMaps={project.maps}
          terrains={project.database.terrains}
          position={save.position}
          monsters={project.database.monsters}
          events={project.events}
          defeatedSpawnIds={defeatedSpawnIds}
          bumpEvent={bumpEvent}
          lightBoost={Boolean(save.activeBuffs?.light)}
          weather={save.weather}
          timeMinutes={save.timeMinutes}
          restAnimKey={isRestingAnim ? restAnimKey : 0}
        />
        <DevComponentTag name="FirstPersonViewport.tsx" corner="top-left" />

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

        {dialogQueue.length === 0 && pendingTeleport && (
          <div className="dialog-overlay">
            <div className="dialog-box">
              <div style={{ fontWeight: 700, color: '#d4af37', marginBottom: 6 }}>
                傳送確認
              </div>
              <div style={{ fontSize: 14, lineHeight: 1.6, marginBottom: 12 }}>
                {pendingTeleport.confirmText}
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => resolvePendingTeleport(false)}
                >
                  否（留下）
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => resolvePendingTeleport(true)}
                >
                  是（傳送）
                </button>
              </div>
            </div>
          </div>
        )}

        {dialogQueue.length === 0 && pendingPassword && (
          <PasswordPromptModal
            promptText={pendingPassword.promptText}
            onSubmit={submitPasswordPrompt}
            onCancel={cancelPasswordPrompt}
          />
        )}

        {combat && (() => {
          const activeSpawn = currentMap.spawns.find((s) => s.id === combat.spawnId);
          const facingEnemy = activeSpawn
            ? isFacingTarget(save.position, activeSpawn.position)
            : true;
          const los = activeSpawn
            ? hasLineOfSight(currentMap, save.position, activeSpawn.position)
            : { clear: true };
          return (
            <CombatOverlay
              combat={combat}
              party={save.party}
              database={project.database}
              facingEnemy={facingEnemy}
              lineOfSightBlockedBy={los.blockedBy}
              visibility={getEffectiveVisibility(
                currentMap.type,
                save.weather,
                save.timeMinutes,
              )}
              enableDurability={project.meta.rules.enableDurability}
              onAttack={combatAttack}
              onCastSpell={combatCastSpell}
              onDefend={combatDefend}
              onRetreat={combatRetreat}
              onCloseResult={closeCombatResult}
            />
          );
        })()}

        {showMapScroll && (
          <WorldMapScrollModal
            project={project}
            save={save}
            currentMap={currentMap}
            onClose={() => setShowMapScroll(false)}
          />
        )}
      </div>

      {/* 右側資訊與導航欄 */}
      <aside className="sidebar">
        <DevComponentTag name="PlayView.tsx" corner="bottom-right" />
        <div className="panel-box" style={{ position: 'relative' }}>
          <DevComponentTag name="Minimap.tsx" corner="bottom-left" />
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
            wizardEyeActive={wizardEyeActive}
            defeatedSpawnIds={defeatedSpawnIds}
          />
        </div>

        <div className="panel-box" style={{ fontSize: 12, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 4 }}>
          <span>
            {zhTW.hud.gold}：<strong>{save.gold}</strong>
          </span>
          <span>
            寶石：<strong style={{ color: '#38bdf8' }}>{save.gems ?? 0}</strong>
          </span>
          <span>
            {zhTW.hud.food}：<strong>{save.food}</strong>
          </span>
          <span>
            {zhTW.hud.day.replace('{day}', String(save.day))}{' '}
            <strong>{formatTimeHHMM(save.timeMinutes)}</strong>
          </span>
          {currentMap.type !== 'dungeon' && (
            <span style={{ width: '100%', color: '#9aa3b2', fontSize: 11 }}>
              天氣：{getWeatherLabel(save.weather)}（能見度{' '}
              {Math.round(
                getEffectiveVisibility(
                  currentMap.type,
                  save.weather,
                  save.timeMinutes,
                ) * 100,
              )}
              %）
            </span>
          )}
        </div>

        <div className="panel-box" style={{ fontSize: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ color: '#9aa3b2' }}>銀行存款</span>
          <span>
            金幣 <strong>{save.bank?.gold ?? 0}</strong> · 寶石{' '}
            <strong style={{ color: '#38bdf8' }}>{save.bank?.gems ?? 0}</strong>
          </span>
        </div>

        {(save.activeBuffs?.light ||
          save.activeBuffs?.levitate ||
          save.activeBuffs?.walkOnWater) && (
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', fontSize: 11 }}>
            {save.activeBuffs.light && (
              <span className="panel-box" style={{ padding: '2px 6px', color: '#fde047' }}>
                照明中
              </span>
            )}
            {save.activeBuffs.levitate && (
              <span className="panel-box" style={{ padding: '2px 6px', color: '#38bdf8' }}>
                飄浮中
              </span>
            )}
            {save.activeBuffs.walkOnWater && (
              <span className="panel-box" style={{ padding: '2px 6px', color: '#60a5fa' }}>
                水上飄
              </span>
            )}
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            <button type="button" className="btn btn-primary" onClick={interact}>
              <Hand size={14} /> 互動 (空白鍵)
            </button>
            <button
              type="button"
              className="btn"
              onClick={bashFrontDoor}
              title="依隊伍力量嘗試撞開前方上鎖鐵門 (B)"
            >
              <Hammer size={14} /> 撞門 (B)
            </button>
          </div>
          <button
            type="button"
            className="btn"
            onClick={() => setShowMapScroll(true)}
            title="開啟冒險地圖捲軸 (M)"
          >
            <MapIcon size={14} /> 檢視地圖 (M)
          </button>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            <button
              type="button"
              className="btn"
              disabled={isRestingAnim}
              onClick={handleRestParty}
              title="紮營休息恢復生命與法力 (R)"
            >
              <Tent size={14} /> {zhTW.hud.rest} (R)
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setShowQuests(true)}
              title="查看任務日誌 (T)"
            >
              <BookOpen size={14} /> {zhTW.hud.questLog} (T)
            </button>
          </div>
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
      </aside>

      {/* 底部 6 人隊伍狀態列 */}
      <PartyBar
        party={save.party}
        classes={project.database.classes}
        activeMemberId={activeMemberId}
        recentFx={combat?.recentFx}
        canRecruit={isInTown}
        onSelectMember={(id) => setSelectedMemberId(id)}
        onOpenTavern={() => setShowHirelings(true)}
      />

      {showQuests && (
        <QuestLogModal
          quests={project.quests}
          save={save}
          onClose={() => setShowQuests(false)}
        />
      )}

      {showHirelings && (
        <HirelingModal
          database={project.database}
          save={save}
          isInTown={isInTown}
          onRecruit={recruitHireling}
          onClose={() => setShowHirelings(false)}
        />
      )}

      {selectedMemberId && (() => {
        const member = save.party.find((m) => m.id === selectedMemberId);
        if (!member) return null;
        return (
          <PartyCharacterModal
            member={member}
            database={project.database}
            save={save}
            enableDurability={project.meta.rules.enableDurability}
            onSelectMember={setSelectedMemberId}
            onToggleEquip={toggleEquipItem}
            onUseItem={useInventoryItem}
            onDropItem={dropInventoryItem}
            onTransferItem={transferInventoryItem}
            onCastSpell={castOutOfCombatSpell}
            onDismissHireling={dismissHireling}
            onClose={() => setSelectedMemberId(null)}
          />
        );
      })()}

      {activeShopId && (() => {
        const shop = project.database.shops.find((s) => s.id === activeShopId);
        if (!shop) return null;
        if (shop.type === 'tavern') {
          return (
            <HirelingModal
              database={project.database}
              save={save}
              isInTown={isInTown}
              onRecruit={recruitHireling}
              onClose={closeShop}
            />
          );
        }
        return (
          <ShopModal
            shop={shop}
            database={project.database}
            save={save}
            enableDurability={project.meta.rules.enableDurability}
            onBuyItem={buyShopItem}
            onSellItem={sellShopItem}
            onRepairItem={repairShopItem}
            onTempleHeal={templeHealMember}
            onTempleDonate={templeDonate}
            onTrainMember={trainPartyMember}
            onLearnSpell={learnGuildSpell}
            onLearnSkill={learnTrainerSkill}
            onBankDeposit={bankDeposit}
            onBankWithdraw={bankWithdraw}
            onCreateCharacter={createCustomPartyMember}
            onRemoveCharacter={removeCustomPartyMember}
            onClose={closeShop}
          />
        );
      })()}
    </div>
  );
}
