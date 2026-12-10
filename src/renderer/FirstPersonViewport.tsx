import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  getEffectiveVisibility,
  type EventData,
  type Facing,
  type MapData,
  type MonsterDef,
  type TerrainDef,
  type TileData,
  type WeatherState,
} from '../core/index.ts';
import { assetResolver } from '../assets/index.ts';

interface FirstPersonViewportProps {
  map: MapData;
  allMaps?: MapData[];
  terrains?: TerrainDef[];
  position: { x: number; y: number; facing: Facing };
  monsters: MonsterDef[];
  events: EventData[];
  defeatedSpawnIds: string[];
  bumpEvent?: { id: number; dir: Facing } | null;
  lightBoost?: boolean;
  weather?: WeatherState;
  timeMinutes?: number;
  restAnimKey?: number;
}

const TILE_SIZE = 2;
const WALL_HEIGHT = 2;

const BUMP_DELTA: Record<Facing, { dx: number; dz: number }> = {
  N: { dx: 0, dz: -1 },
  S: { dx: 0, dz: 1 },
  E: { dx: 1, dz: 0 },
  W: { dx: -1, dz: 0 },
};

const FACING_YAW: Record<Facing, number> = {
  N: 0,
  W: Math.PI / 2,
  S: Math.PI,
  E: (3 * Math.PI) / 2,
};

/** 計算最短角度插值（避免從 270° 轉到 0° 時繞一大圈） */
function lerpAngle(current: number, target: number, alpha: number): number {
  let diff = target - current;
  while (diff < -Math.PI) diff += Math.PI * 2;
  while (diff > Math.PI) diff -= Math.PI * 2;
  return current + diff * alpha;
}

export function FirstPersonViewport({
  map,
  allMaps,
  terrains,
  position,
  monsters,
  events,
  defeatedSpawnIds,
  bumpEvent,
  lightBoost = false,
  weather,
  timeMinutes = 480,
  restAnimKey = 0,
}: FirstPersonViewportProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const targetPosRef = useRef(new THREE.Vector3());
  const basePosRef = useRef(new THREE.Vector3());
  const targetYawRef = useRef(0);
  const bumpProgressRef = useRef(0);
  const bumpDirRef = useRef<{ dx: number; dz: number }>({ dx: 0, dz: 0 });
  const timeMinutesRef = useRef(timeMinutes);
  const skyUpdaterRef = useRef<((mins: number) => void) | null>(null);
  const billboardsRef = useRef<
    Array<{ sprite: THREE.Sprite; tileX: number; tileY: number }>
  >([]);
  const playerPosRef = useRef(position);

  // 更新目標攝影機位置、朝向與同格圖示偏移
  useEffect(() => {
    playerPosRef.current = position;
    targetPosRef.current.set(
      position.x * TILE_SIZE,
      1.0,
      position.y * TILE_SIZE,
    );
    targetYawRef.current = FACING_YAW[position.facing];

    const fwd = BUMP_DELTA[position.facing];
    for (const entry of billboardsRef.current) {
      const sameTile =
        entry.tileX === position.x && entry.tileY === position.y;
      if (sameTile) {
        entry.sprite.position.set(
          entry.tileX * TILE_SIZE + fwd.dx * 0.85,
          0.85,
          entry.tileY * TILE_SIZE + fwd.dz * 0.85,
        );
        entry.sprite.scale.set(1.05, 1.05, 1);
      } else {
        entry.sprite.position.set(
          entry.tileX * TILE_SIZE,
          0.85,
          entry.tileY * TILE_SIZE,
        );
        entry.sprite.scale.set(1.4, 1.4, 1);
      }
    }
  }, [position]);

  // 觸發撞牆彈回動畫
  useEffect(() => {
    if (!bumpEvent) return;
    bumpDirRef.current = BUMP_DELTA[bumpEvent.dir];
    bumpProgressRef.current = 1.0;
  }, [bumpEvent]);

  useEffect(() => {
    timeMinutesRef.current = timeMinutes;
    skyUpdaterRef.current?.(timeMinutes);
  }, [timeMinutes]);

  // 初始化 Three.js 場景並根據地圖重建幾何體
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const isDungeon = map.type === 'dungeon';

    if (isDungeon) {
      scene.background = new THREE.Color('#0b0d12');
      scene.fog = new THREE.Fog('#0b0d12', 4, 18);
    }

    const camera = new THREE.PerspectiveCamera(
      70,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      65,
    );
    basePosRef.current.copy(targetPosRef.current);
    camera.position.copy(targetPosRef.current);
    camera.rotation.order = 'YXZ';
    camera.rotation.y = targetYawRef.current;

    const renderer = new THREE.WebGLRenderer({ antialias: false });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // 燈光（照明術會強化環境與火炬亮度；陰天/雨天/日夜交替會調整戶外環境亮度）
    const lightMult = lightBoost ? 1.45 : 1;
    const ambient = new THREE.AmbientLight(
      0xffffff,
      Math.min(1.5, map.ambientLight * 0.85 * lightMult),
    );
    scene.add(ambient);
    const pointLight = new THREE.PointLight(
      0xffe6b3,
      (isDungeon ? 1.2 : 0.4) * lightMult,
      lightBoost ? 22 : 12,
    );
    scene.add(pointLight);

    // 天空太陽 / 月亮 / 循環移動雲層（僅城鎮與野外適用，不因時間變動重建場景）
    const skyGeometries: THREE.BufferGeometry[] = [];
    const skyMaterials: THREE.Material[] = [];
    let skyGroup: THREE.Group | null = null;
    if (!isDungeon) {
      skyGroup = new THREE.Group();
      scene.add(skyGroup);

      const sunGeo = new THREE.PlaneGeometry(3.2, 3.2);
      const sunMat = new THREE.MeshBasicMaterial({
        color: '#fde047',
        fog: false,
        side: THREE.DoubleSide,
      });
      skyGeometries.push(sunGeo);
      skyMaterials.push(sunMat);
      const sunMesh = new THREE.Mesh(sunGeo, sunMat);
      skyGroup.add(sunMesh);

      const moonGeo = new THREE.PlaneGeometry(2.8, 2.8);
      const moonMat = new THREE.MeshBasicMaterial({
        color: '#e2e8f0',
        fog: false,
        side: THREE.DoubleSide,
      });
      skyGeometries.push(moonGeo);
      skyMaterials.push(moonMat);
      const moonMesh = new THREE.Mesh(moonGeo, moonMat);
      skyGroup.add(moonMesh);

      const CLOUD_SPAN = 32;
      const isCloudy = weather?.condition === 'cloudy';
      let cloudMat: THREE.MeshBasicMaterial | null = null;
      const clouds: Array<{
        mesh: THREE.Mesh;
        baseX: number;
        baseY: number;
        baseZ: number;
      }> = [];
      if (weather?.condition !== 'rainy') {
        const cloudCount = isCloudy ? 14 : 8;
        cloudMat = new THREE.MeshBasicMaterial({
          color: isCloudy ? '#cbd5e1' : '#f8fafc',
          transparent: true,
          opacity: isCloudy ? 0.85 : 0.9,
          fog: false,
          side: THREE.DoubleSide,
        });
        skyMaterials.push(cloudMat);
        for (let i = 0; i < cloudCount; i++) {
          const w = isCloudy ? 5 + (i % 3) * 2 : 3.2 + (i % 2) * 1.4;
          const d = isCloudy ? 3.5 + (i % 2) * 1.5 : 2 + (i % 3) * 0.8;
          const cGeo = new THREE.PlaneGeometry(w, d);
          skyGeometries.push(cGeo);
          const cMesh = new THREE.Mesh(cGeo, cloudMat);
          cMesh.rotation.x = Math.PI / 2;
          const baseX = (((i * 19 + 7) % 48) - 24);
          const baseY = 7.8 + (i % 3) * 0.9;
          const baseZ = ((i * 17) % (CLOUD_SPAN * 2)) - CLOUD_SPAN;
          skyGroup.add(cMesh);
          clouds.push({ mesh: cMesh, baseX, baseY, baseZ });
        }
      }

      const updateSkyForTime = (mins: number) => {
        const m = ((Math.floor(mins) % 1440) + 1440) % 1440;
        const vis = getEffectiveVisibility(map.type, weather, m);
        const isDay = m >= 360 && m < 1080;
        const isSunny = !weather || weather.condition === 'sunny';

        let skyColor: THREE.Color;
        if (!isDay) {
          skyColor = new THREE.Color(
            weather?.condition === 'rainy'
              ? '#141a24'
              : weather?.condition === 'cloudy'
                ? '#1b2333'
                : '#0b1528',
          );
        } else if (isSunny && (m < 480 || m > 960)) {
          const tDay = Math.max(0, Math.min(1, (vis - 0.75) / 0.25));
          skyColor = new THREE.Color('#e08d58').lerp(
            new THREE.Color('#4f95d9'),
            tDay,
          );
        } else {
          skyColor = new THREE.Color(
            weather?.condition === 'rainy'
              ? '#4a5669'
              : weather?.condition === 'cloudy'
                ? weather.foggy
                  ? '#94a0b2'
                  : '#7b899c'
                : '#4f95d9',
          );
        }

        scene.background = skyColor;
        const fogNear =
          vis <= 0.25 ? 1.2 : 3.5 + Math.max(0, (vis - 0.75) / 0.25) * 2.5;
        const fogFar =
          vis <= 0.25 ? 6.5 : 15 + Math.max(0, (vis - 0.75) / 0.25) * 9;
        scene.fog = new THREE.Fog(skyColor.getHex(), fogNear, fogFar);

        const weatherLightMult =
          vis <= 0.25
            ? 0.65
            : 0.85 + Math.max(0, (vis - 0.75) / 0.25) * 0.15;
        ambient.intensity = Math.min(
          1.5,
          map.ambientLight * 0.85 * lightMult * weatherLightMult,
        );

        // 晴天太陽（06:00 正東方升起 -> 正午最高仰角 ~25° -> 18:00 正西方落下，維持在 70° 視野內）
        sunMesh.visible = isDay && isSunny;
        if (sunMesh.visible) {
          const t = (m - 360) / 720;
          const theta = t * Math.PI;
          const R = 28;
          sunMesh.position.set(
            Math.cos(theta) * R,
            Math.sin(theta) * 8.5 + 2.0,
            -Math.sin(theta) * 22,
          );
        }

        // 日落月亮（18:00 正東方升起 -> 06:00 正西方落下）
        moonMesh.visible = !isDay && weather?.condition !== 'rainy';
        if (moonMesh.visible) {
          const nightM = m >= 1080 ? m - 1080 : m + 360;
          const t = nightM / 720;
          const theta = t * Math.PI;
          const R = 28;
          moonMesh.position.set(
            Math.cos(theta) * R,
            Math.sin(theta) * 8.5 + 2.0,
            -Math.sin(theta) * 22,
          );
        }

        // 雲層每 10 分鐘由北 (-Z) 向南 (+Z) 循環移動（夜間改為淺灰色）
        if (cloudMat) {
          cloudMat.color.set(!isDay ? '#94a3b8' : isCloudy ? '#cbd5e1' : '#f8fafc');
        }
        const phase = (m % 10) / 10;
        const span = CLOUD_SPAN * 2;
        for (const c of clouds) {
          const z = ((c.baseZ + phase * span + CLOUD_SPAN) % span) - CLOUD_SPAN;
          c.mesh.position.set(c.baseX, c.baseY, z);
        }
      };

      updateSkyForTime(timeMinutesRef.current);
      skyUpdaterRef.current = updateSkyForTime;
    } else {
      skyUpdaterRef.current = null;
    }

    // 建置地磚與四向牆面
    const floorGeo = new THREE.PlaneGeometry(TILE_SIZE, TILE_SIZE);
    const wallGeo = new THREE.PlaneGeometry(TILE_SIZE, WALL_HEIGHT);
    const createdMaterials: THREE.Material[] = [];
    const matCache = new Map<string, THREE.Material>();

    const getMat = (texId: string, doubleSide = false) => {
      const cacheKey = `${texId}_${doubleSide ? '1' : '0'}`;
      const cached = matCache.get(cacheKey);
      if (cached) return cached;
      const tex = assetResolver.getThreeTexture(texId);
      const mat = new THREE.MeshLambertMaterial({
        map: tex,
        side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
      });
      createdMaterials.push(mat);
      matCache.set(cacheKey, mat);
      return mat;
    };

    const resolveFloorTex = (tile: TileData): string =>
      terrains?.find((t) => t.id === tile.floorType)?.defaultTextureId ??
      tile.floorTextureId;

    const resolveTerrainIcon = (tile: TileData): string | undefined =>
      terrains?.find((t) => t.id === tile.floorType)?.defaultIconId;

    const terrainIconPlacements: Array<{ iconId: string; gx: number; gy: number }> = [];

    const addEdge = (
      edgeType: string,
      wallTextureId: string,
      px: number,
      pz: number,
      rotY: number,
    ) => {
      if (edgeType === 'none') return;
      const texId =
        edgeType === 'door' || edgeType === 'locked_door'
          ? 'wall_door'
          : wallTextureId;
      const mesh = new THREE.Mesh(wallGeo, getMat(texId, true));
      mesh.position.set(px, WALL_HEIGHT / 2, pz);
      mesh.rotation.y = rotY;
      scene.add(mesh);
    };

    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const tile = map.tiles[y][x];
        const cx = x * TILE_SIZE;
        const cz = y * TILE_SIZE;

        // 地板
        const floorMesh = new THREE.Mesh(
          floorGeo,
          getMat(resolveFloorTex(tile)),
        );
        floorMesh.rotation.x = -Math.PI / 2;
        floorMesh.position.set(cx, 0, cz);
        scene.add(floorMesh);

        const terrainIconId = resolveTerrainIcon(tile);
        if (terrainIconId) {
          terrainIconPlacements.push({ iconId: terrainIconId, gx: x, gy: y });
        }

        // 地下城天花板
        if (isDungeon) {
          const ceilMesh = new THREE.Mesh(floorGeo, getMat('wall_stone'));
          ceilMesh.rotation.x = Math.PI / 2;
          ceilMesh.position.set(cx, WALL_HEIGHT, cz);
          scene.add(ceilMesh);
        }

        // 四向牆壁或門（野外地圖最外圍邊界不繪製舊有山壁，改由外側延展渲染深海或相鄰地圖）
        const skipOuterN = map.type === 'outdoor' && y === 0;
        const skipOuterS = map.type === 'outdoor' && y === map.height - 1;
        const skipOuterW = map.type === 'outdoor' && x === 0;
        const skipOuterE = map.type === 'outdoor' && x === map.width - 1;
        if (!skipOuterN) addEdge(tile.edges.N, tile.wallTextureId, cx, cz - TILE_SIZE / 2, 0);
        if (!skipOuterS) addEdge(tile.edges.S, tile.wallTextureId, cx, cz + TILE_SIZE / 2, Math.PI);
        if (!skipOuterW) addEdge(tile.edges.W, tile.wallTextureId, cx - TILE_SIZE / 2, cz, Math.PI / 2);
        if (!skipOuterE) addEdge(tile.edges.E, tile.wallTextureId, cx + TILE_SIZE / 2, cz, -Math.PI / 2);
      }
    }

    // 野外地圖外圍延展：相鄰有野外地圖則顯示相鄰地圖地形，無相鄰側則延伸顯示深海海域
    if (map.type === 'outdoor') {
      const OUTER_PAD = 8;
      const wc = map.worldCoord;
      for (let gy = -OUTER_PAD; gy < map.height + OUTER_PAD; gy++) {
        for (let gx = -OUTER_PAD; gx < map.width + OUTER_PAD; gx++) {
          if (gx >= 0 && gx < map.width && gy >= 0 && gy < map.height) continue;

          const dx = gx < 0 ? -1 : gx >= map.width ? 1 : 0;
          const dy = gy < 0 ? -1 : gy >= map.height ? 1 : 0;
          const neighbor =
            wc && allMaps
              ? allMaps.find(
                  (m) =>
                    m.type === 'outdoor' &&
                    m.worldCoord?.gx === wc.gx + dx &&
                    m.worldCoord?.gy === wc.gy + dy,
                )
              : undefined;

          const cx = gx * TILE_SIZE;
          const cz = gy * TILE_SIZE;

          if (neighbor) {
            const nx =
              dx === -1
                ? neighbor.width + gx
                : dx === 1
                  ? gx - map.width
                  : Math.min(
                      neighbor.width - 1,
                      Math.max(
                        0,
                        Math.round(
                          (gx / Math.max(1, map.width - 1)) *
                            (neighbor.width - 1),
                        ),
                      ),
                    );
            const ny =
              dy === -1
                ? neighbor.height + gy
                : dy === 1
                  ? gy - map.height
                  : Math.min(
                      neighbor.height - 1,
                      Math.max(
                        0,
                        Math.round(
                          (gy / Math.max(1, map.height - 1)) *
                            (neighbor.height - 1),
                        ),
                      ),
                    );
            const nTile = neighbor.tiles[ny]?.[nx];
            const texId = nTile ? resolveFloorTex(nTile) : 'floor_water';
            const floorMesh = new THREE.Mesh(floorGeo, getMat(texId));
            floorMesh.rotation.x = -Math.PI / 2;
            floorMesh.position.set(cx, 0, cz);
            scene.add(floorMesh);

            if (nTile) {
              const nIconId = resolveTerrainIcon(nTile);
              if (nIconId) {
                terrainIconPlacements.push({ iconId: nIconId, gx, gy });
              }
              addEdge(nTile.edges.N, nTile.wallTextureId, cx, cz - TILE_SIZE / 2, 0);
              addEdge(nTile.edges.S, nTile.wallTextureId, cx, cz + TILE_SIZE / 2, Math.PI);
              addEdge(nTile.edges.W, nTile.wallTextureId, cx - TILE_SIZE / 2, cz, Math.PI / 2);
              addEdge(nTile.edges.E, nTile.wallTextureId, cx + TILE_SIZE / 2, cz, -Math.PI / 2);
            }
          } else {
            const seaMesh = new THREE.Mesh(floorGeo, getMat('floor_water'));
            seaMesh.rotation.x = -Math.PI / 2;
            seaMesh.position.set(cx, 0, cz);
            scene.add(seaMesh);
          }
        }
      }
    }

    // 怪物 Billboard Sprites
    billboardsRef.current = [];
    const spriteMatCache = new Map<string, THREE.SpriteMaterial>();
    const getSpriteMat = (assetId: string): THREE.SpriteMaterial => {
      const existing = spriteMatCache.get(assetId);
      if (existing) return existing;
      const tex = assetResolver.getThreeTexture(assetId);
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
      createdMaterials.push(mat);
      spriteMatCache.set(assetId, mat);
      return mat;
    };

    const registerSprite = (
      sprite: THREE.Sprite,
      tileX: number,
      tileY: number,
    ) => {
      const p = playerPosRef.current;
      const fwd = BUMP_DELTA[p.facing];
      const sameTile = tileX === p.x && tileY === p.y;
      if (sameTile) {
        sprite.position.set(
          tileX * TILE_SIZE + fwd.dx * 0.85,
          0.85,
          tileY * TILE_SIZE + fwd.dz * 0.85,
        );
        sprite.scale.set(1.05, 1.05, 1);
      } else {
        sprite.position.set(tileX * TILE_SIZE, 0.85, tileY * TILE_SIZE);
        sprite.scale.set(1.4, 1.4, 1);
      }
      scene.add(sprite);
      billboardsRef.current.push({ sprite, tileX, tileY });
    };

    // 地格預設 2D 圖示（森林、山脈、傳送點、陷阱坑等）
    for (const placement of terrainIconPlacements) {
      const sprite = new THREE.Sprite(getSpriteMat(placement.iconId));
      registerSprite(sprite, placement.gx, placement.gy);
    }

    for (const spawn of map.spawns) {
      if (defeatedSpawnIds.includes(spawn.id)) continue;
      const monsterDef = monsters.find((m) => m.id === spawn.monsterIds[0]);
      if (!monsterDef) continue;

      const tex = assetResolver.getThreeTexture(monsterDef.spriteAssetId);
      const spriteMat = new THREE.SpriteMaterial({ map: tex, transparent: true });
      createdMaterials.push(spriteMat);

      const sprite = new THREE.Sprite(spriteMat);
      registerSprite(sprite, spawn.position.x, spawn.position.y);
    }

    // 事件 / NPC Billboard Sprites
    for (const evt of events) {
      if (evt.mapId !== map.id || !evt.spriteAssetId) continue;
      const tex = assetResolver.getThreeTexture(evt.spriteAssetId);
      const spriteMat = new THREE.SpriteMaterial({ map: tex, transparent: true });
      createdMaterials.push(spriteMat);

      const sprite = new THREE.Sprite(spriteMat);
      registerSprite(sprite, evt.x, evt.y);
    }

    // 相鄰野外地圖外圍 8 格內的怪物與事件圖示
    if (map.type === 'outdoor' && map.worldCoord && allMaps) {
      const OUTER_PAD = 8;
      const wc = map.worldCoord;
      const dirs = [
        { dx: -1, dy: 0 },
        { dx: 1, dy: 0 },
        { dx: 0, dy: -1 },
        { dx: 0, dy: 1 },
      ];
      for (const { dx, dy } of dirs) {
        const neighbor = allMaps.find(
          (m) =>
            m.type === 'outdoor' &&
            m.worldCoord?.gx === wc.gx + dx &&
            m.worldCoord?.gy === wc.gy + dy,
        );
        if (!neighbor) continue;
        const offsetX = dx === -1 ? -neighbor.width : dx === 1 ? map.width : 0;
        const offsetY = dy === -1 ? -neighbor.height : dy === 1 ? map.height : 0;

        for (const spawn of neighbor.spawns) {
          if (defeatedSpawnIds.includes(spawn.id)) continue;
          const gx = spawn.position.x + offsetX;
          const gy = spawn.position.y + offsetY;
          if (
            gx < -OUTER_PAD ||
            gx >= map.width + OUTER_PAD ||
            gy < -OUTER_PAD ||
            gy >= map.height + OUTER_PAD
          ) {
            continue;
          }
          const monsterDef = monsters.find((m) => m.id === spawn.monsterIds[0]);
          if (!monsterDef) continue;
          const tex = assetResolver.getThreeTexture(monsterDef.spriteAssetId);
          const spriteMat = new THREE.SpriteMaterial({ map: tex, transparent: true });
          createdMaterials.push(spriteMat);
          const sprite = new THREE.Sprite(spriteMat);
          registerSprite(sprite, gx, gy);
        }

        for (const evt of events) {
          if (evt.mapId !== neighbor.id || !evt.spriteAssetId) continue;
          const gx = evt.x + offsetX;
          const gy = evt.y + offsetY;
          if (
            gx < -OUTER_PAD ||
            gx >= map.width + OUTER_PAD ||
            gy < -OUTER_PAD ||
            gy >= map.height + OUTER_PAD
          ) {
            continue;
          }
          const tex = assetResolver.getThreeTexture(evt.spriteAssetId);
          const spriteMat = new THREE.SpriteMaterial({ map: tex, transparent: true });
          createdMaterials.push(spriteMat);
          const sprite = new THREE.Sprite(spriteMat);
          registerSprite(sprite, gx, gy);
        }
      }
    }

    // Resize 處理（含 ResizeObserver 確保容器尺寸變化時即時更新）
    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w === 0 || h === 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);
    onResize();

    // 渲染迴圈
    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      basePosRef.current.lerp(targetPosRef.current, 0.22);
      camera.position.copy(basePosRef.current);

      if (bumpProgressRef.current > 0) {
        bumpProgressRef.current = Math.max(0, bumpProgressRef.current - 0.11);
        const lunge = Math.sin(bumpProgressRef.current * Math.PI) * 0.42;
        camera.position.x += bumpDirRef.current.dx * lunge;
        camera.position.z += bumpDirRef.current.dz * lunge;
        camera.rotation.z =
          Math.sin(bumpProgressRef.current * Math.PI * 2) * 0.025;
      } else {
        camera.rotation.z = 0;
      }

      camera.rotation.y = lerpAngle(camera.rotation.y, targetYawRef.current, 0.25);
      pointLight.position.copy(camera.position);
      if (skyGroup) {
        skyGroup.position.copy(camera.position);
        skyGroup.children.forEach((child, idx) => {
          if (idx < 2) child.lookAt(camera.position);
        });
      }
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      skyUpdaterRef.current = null;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      resizeObserver.disconnect();
      floorGeo.dispose();
      wallGeo.dispose();
      skyGeometries.forEach((g) => g.dispose());
      skyMaterials.forEach((m) => m.dispose());
      createdMaterials.forEach((m) => m.dispose());
      renderer.dispose();
    };
  }, [map, allMaps, terrains, monsters, events, defeatedSpawnIds, lightBoost, weather]);

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        background: '#000',
      }}
    >
      <div
        ref={containerRef}
        style={{ width: '100%', height: '100%', background: '#000' }}
      />
      {restAnimKey > 0 && (
        <>
          <div key={`lid-top-${restAnimKey}`} className="eyelid-shutter top" />
          <div key={`lid-bot-${restAnimKey}`} className="eyelid-shutter bottom" />
        </>
      )}
    </div>
  );
}
