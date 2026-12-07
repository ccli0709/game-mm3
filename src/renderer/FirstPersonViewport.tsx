import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  getEffectiveVisibility,
  type EventData,
  type Facing,
  type MapData,
  type MonsterDef,
  type WeatherState,
} from '../core/index.ts';
import { assetResolver } from '../assets/index.ts';

interface FirstPersonViewportProps {
  map: MapData;
  position: { x: number; y: number; facing: Facing };
  monsters: MonsterDef[];
  events: EventData[];
  defeatedSpawnIds: string[];
  bumpEvent?: { id: number; dir: Facing } | null;
  lightBoost?: boolean;
  weather?: WeatherState;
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
  position,
  monsters,
  events,
  defeatedSpawnIds,
  bumpEvent,
  lightBoost = false,
  weather,
}: FirstPersonViewportProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const targetPosRef = useRef(new THREE.Vector3());
  const basePosRef = useRef(new THREE.Vector3());
  const targetYawRef = useRef(0);
  const bumpProgressRef = useRef(0);
  const bumpDirRef = useRef<{ dx: number; dz: number }>({ dx: 0, dz: 0 });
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

  // 初始化 Three.js 場景並根據地圖重建幾何體
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const isDungeon = map.type === 'dungeon';
    const visibility = getEffectiveVisibility(map.type, weather);

    if (isDungeon) {
      scene.background = new THREE.Color('#0b0d12');
      scene.fog = new THREE.Fog('#0b0d12', 4, 18);
    } else {
      const skyId =
        weather?.condition === 'rainy'
          ? 'sky_rainy'
          : weather?.condition === 'cloudy'
            ? 'sky_cloudy'
            : 'sky_sunny';
      scene.background = assetResolver.getThreeTexture(skyId);
      const fogColor =
        weather?.condition === 'rainy'
          ? '#4a5669'
          : weather?.condition === 'cloudy'
            ? weather.foggy
              ? '#94a0b2'
              : '#7b899c'
            : '#82b5e5';
      const fogNear = visibility <= 0.25 ? 1.2 : visibility <= 0.75 ? 3.5 : 6;
      const fogFar = visibility <= 0.25 ? 6.5 : visibility <= 0.75 ? 15 : 24;
      scene.fog = new THREE.Fog(fogColor, fogNear, fogFar);
    }

    const camera = new THREE.PerspectiveCamera(
      70,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      40,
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

    // 燈光（照明術會強化環境與火炬亮度；陰天/雨天會降低戶外環境亮度）
    const lightMult = lightBoost ? 1.45 : 1;
    const weatherLightMult =
      isDungeon ? 1 : visibility <= 0.25 ? 0.65 : visibility <= 0.75 ? 0.85 : 1;
    const ambient = new THREE.AmbientLight(
      0xffffff,
      Math.min(1.5, map.ambientLight * 0.85 * lightMult * weatherLightMult),
    );
    scene.add(ambient);
    const pointLight = new THREE.PointLight(
      0xffe6b3,
      (isDungeon ? 1.2 : 0.4) * lightMult,
      lightBoost ? 22 : 12,
    );
    scene.add(pointLight);

    // 建置地磚與四向牆面
    const floorGeo = new THREE.PlaneGeometry(TILE_SIZE, TILE_SIZE);
    const wallGeo = new THREE.PlaneGeometry(TILE_SIZE, WALL_HEIGHT);
    const createdMaterials: THREE.Material[] = [];

    const getMat = (texId: string, doubleSide = false) => {
      const tex = assetResolver.getThreeTexture(texId);
      const mat = new THREE.MeshLambertMaterial({
        map: tex,
        side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
      });
      createdMaterials.push(mat);
      return mat;
    };

    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const tile = map.tiles[y][x];
        const cx = x * TILE_SIZE;
        const cz = y * TILE_SIZE;

        // 地板
        const floorMesh = new THREE.Mesh(floorGeo, getMat(tile.floorTextureId));
        floorMesh.rotation.x = -Math.PI / 2;
        floorMesh.position.set(cx, 0, cz);
        scene.add(floorMesh);

        // 地下城天花板
        if (isDungeon) {
          const ceilMesh = new THREE.Mesh(floorGeo, getMat('wall_stone'));
          ceilMesh.rotation.x = Math.PI / 2;
          ceilMesh.position.set(cx, WALL_HEIGHT, cz);
          scene.add(ceilMesh);
        }

        // 四向牆壁或門
        const addEdge = (
          edgeType: string,
          px: number,
          pz: number,
          rotY: number,
        ) => {
          if (edgeType === 'none') return;
          const texId =
            edgeType === 'door' || edgeType === 'locked_door'
              ? 'wall_door'
              : tile.wallTextureId;
          const mesh = new THREE.Mesh(wallGeo, getMat(texId, true));
          mesh.position.set(px, WALL_HEIGHT / 2, pz);
          mesh.rotation.y = rotY;
          scene.add(mesh);
        };

        addEdge(tile.edges.N, cx, cz - TILE_SIZE / 2, 0);
        addEdge(tile.edges.S, cx, cz + TILE_SIZE / 2, Math.PI);
        addEdge(tile.edges.W, cx - TILE_SIZE / 2, cz, Math.PI / 2);
        addEdge(tile.edges.E, cx + TILE_SIZE / 2, cz, -Math.PI / 2);
      }
    }

    // 怪物 Billboard Sprites
    billboardsRef.current = [];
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
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      resizeObserver.disconnect();
      floorGeo.dispose();
      wallGeo.dispose();
      createdMaterials.forEach((m) => m.dispose());
      renderer.dispose();
    };
  }, [map, monsters, events, defeatedSpawnIds, lightBoost, weather]);

  return (
    <div
      ref={containerRef}
      style={{ width: '100%', height: '100%', background: '#000' }}
    />
  );
}
