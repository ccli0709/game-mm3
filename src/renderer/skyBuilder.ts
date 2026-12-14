import * as THREE from 'three';
import { getEffectiveVisibility, type MapData, type WeatherState } from '../core/index.ts';
import { hash2, oval, px } from '../assets/resolver/pixelArtHelpers.ts';

export interface DynamicSkyHandle {
  group: THREE.Group;
  updateForTime: (mins: number) => void;
  updateFrame: (cameraPos: THREE.Vector3, timeSec: number) => void;
  dispose: () => void;
}

/** 產生帶層次光暈的 64×64 像素正方形太陽貼圖 */
function createSunTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 64, 64);
    px(ctx, 4, 4, 56, 56, 'rgba(253, 224, 71, 0.14)');
    px(ctx, 10, 10, 44, 44, 'rgba(253, 224, 71, 0.28)');
    px(ctx, 16, 16, 32, 32, 'rgba(254, 240, 138, 0.52)');
    px(ctx, 20, 20, 24, 24, '#facc15');
    px(ctx, 22, 22, 20, 20, '#fef08a');
    px(ctx, 25, 25, 14, 14, '#fefce8');
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** 產生帶隕石坑與柔光的 64×64 像素月球貼圖 */
function createMoonTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 64, 64);
    oval(ctx, 32, 32, 26, 26, 'rgba(186, 230, 253, 0.12)');
    oval(ctx, 32, 32, 20, 20, 'rgba(226, 232, 240, 0.26)');
    oval(ctx, 32, 32, 15, 15, '#cbd5e1');
    oval(ctx, 31, 31, 13, 13, '#e2e8f0');
    oval(ctx, 29, 28, 10, 10, '#f8fafc');
    // 細緻月海陰影與隕石坑
    oval(ctx, 36, 34, 4, 4, '#94a3b8');
    oval(ctx, 25, 36, 3, 2.5, '#cbd5e1');
    oval(ctx, 34, 24, 2.5, 2, '#cbd5e1');
    px(ctx, 35, 33, 2, 2, '#64748b');
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** 建立精緻 3D 動態天空（漸層穹頂、星空、光暈日月、多層立體雲層、雨天動態雨絲） */
export function buildDynamicSky(
  scene: THREE.Scene,
  ambient: THREE.AmbientLight,
  mapType: MapData['type'],
  ambientLight: number,
  lightMult: number,
  weather?: WeatherState,
): DynamicSkyHandle {
  const group = new THREE.Group();
  scene.add(group);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  // 1. 漸層大氣穹頂 Shader
  const domeGeo = new THREE.SphereGeometry(52, 24, 16);
  const domeUniforms = {
    uTopColor: { value: new THREE.Color('#1d4ed8') },
    uHorizonColor: { value: new THREE.Color('#93c5fd') },
    uBottomColor: { value: new THREE.Color('#64748b') },
    uGlowColor: { value: new THREE.Color('#fde68a') },
    uSunDir: { value: new THREE.Vector3(1, 0.3, 0).normalize() },
    uGlowStrength: { value: 0.25 },
  };
  const domeMat = new THREE.ShaderMaterial({
    uniforms: domeUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uBottomColor;
      uniform vec3 uGlowColor;
      uniform vec3 uSunDir;
      uniform float uGlowStrength;
      varying vec3 vWorldDir;
      void main() {
        float h = vWorldDir.y;
        vec3 col = h >= 0.0
          ? mix(uHorizonColor, uTopColor, pow(clamp(h, 0.0, 1.0), 0.55))
          : mix(uHorizonColor, uBottomColor, clamp(-h * 3.0, 0.0, 1.0));
        float sunAmt = max(dot(normalize(vWorldDir), normalize(uSunDir)), 0.0);
        col += uGlowColor * pow(sunAmt, 14.0) * uGlowStrength;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  geometries.push(domeGeo);
  materials.push(domeMat);
  const domeMesh = new THREE.Mesh(domeGeo, domeMat);
  domeMesh.renderOrder = -10;
  group.add(domeMesh);

  // 2. 夜間星空（140 顆微閃像素星點）
  const STAR_COUNT = 140;
  const starPositions = new Float32Array(STAR_COUNT * 3);
  const starColors = new Float32Array(STAR_COUNT * 3);
  for (let i = 0; i < STAR_COUNT; i++) {
    const u = hash2(i, 1, 701);
    const v = hash2(i, 2, 701);
    const theta = u * Math.PI * 2;
    const phi = Math.acos(0.18 + v * 0.8);
    const r = 46;
    starPositions[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
    starPositions[i * 3 + 1] = Math.cos(phi) * r;
    starPositions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
    const tint = hash2(i, 3, 701);
    const c =
      tint > 0.8
        ? new THREE.Color('#fde68a')
        : tint > 0.4
          ? new THREE.Color('#e0f2fe')
          : new THREE.Color('#ffffff');
    starColors[i * 3] = c.r;
    starColors[i * 3 + 1] = c.g;
    starColors[i * 3 + 2] = c.b;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
  const starMat = new THREE.PointsMaterial({
    size: 2.0,
    sizeAttenuation: false,
    vertexColors: true,
    transparent: true,
    opacity: 0,
    fog: false,
    depthWrite: false,
  });
  geometries.push(starGeo);
  materials.push(starMat);
  const stars = new THREE.Points(starGeo, starMat);
  group.add(stars);

  // 3. 像素太陽（正方形）與月球（帶光暈）
  const sunTex = createSunTexture();
  textures.push(sunTex);
  const sunGeo = new THREE.PlaneGeometry(6.8, 6.8);
  const sunMat = new THREE.MeshBasicMaterial({
    map: sunTex,
    transparent: true,
    fog: false,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  geometries.push(sunGeo);
  materials.push(sunMat);
  const sunMesh = new THREE.Mesh(sunGeo, sunMat);
  group.add(sunMesh);

  const moonTex = createMoonTexture();
  textures.push(moonTex);
  const moonGeo = new THREE.PlaneGeometry(5.6, 5.6);
  const moonMat = new THREE.MeshBasicMaterial({
    map: moonTex,
    transparent: true,
    fog: false,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  geometries.push(moonGeo);
  materials.push(moonMat);
  const moonMesh = new THREE.Mesh(moonGeo, moonMat);
  group.add(moonMesh);

  // 4. 多層立體像素雲群（每 10 分鐘由北 -Z 移至南 +Z 循環）
  const CLOUD_SPAN = 34;
  const isCloudy = weather?.condition === 'cloudy';
  const isRainy = weather?.condition === 'rainy';
  let cloudTopMat: THREE.MeshBasicMaterial | null = null;
  let cloudBaseMat: THREE.MeshBasicMaterial | null = null;
  const clouds: Array<{
    cluster: THREE.Group;
    baseX: number;
    baseY: number;
    baseZ: number;
  }> = [];

  if (!isRainy) {
    const cloudCount = isCloudy ? 14 : 9;
    cloudTopMat = new THREE.MeshBasicMaterial({
      color: isCloudy ? '#cbd5e1' : '#ffffff',
      transparent: true,
      opacity: isCloudy ? 0.9 : 0.92,
      fog: false,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    cloudBaseMat = new THREE.MeshBasicMaterial({
      color: isCloudy ? '#64748b' : '#cfe3f5',
      transparent: true,
      opacity: isCloudy ? 0.78 : 0.75,
      fog: false,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    materials.push(cloudTopMat, cloudBaseMat);

    for (let i = 0; i < cloudCount; i++) {
      const cluster = new THREE.Group();
      const w = isCloudy ? 6.5 + (i % 3) * 2.2 : 4.2 + (i % 2) * 1.6;
      const d = isCloudy ? 4.2 + (i % 2) * 1.4 : 2.6 + (i % 3) * 0.9;

      // 雲底陰影層
      const baseGeo = new THREE.PlaneGeometry(w * 1.15, d * 1.05);
      const baseMesh = new THREE.Mesh(baseGeo, cloudBaseMat);
      baseMesh.rotation.x = Math.PI / 2;
      baseMesh.position.set(0, -0.35, 0);
      cluster.add(baseMesh);
      geometries.push(baseGeo);

      // 雲頂主層
      const topGeo = new THREE.PlaneGeometry(w, d);
      const topMesh = new THREE.Mesh(topGeo, cloudTopMat);
      topMesh.rotation.x = Math.PI / 2;
      cluster.add(topMesh);
      geometries.push(topGeo);

      // 兩側立體隆起
      const puffGeo = new THREE.PlaneGeometry(w * 0.55, d * 0.75);
      const puffL = new THREE.Mesh(puffGeo, cloudTopMat);
      puffL.rotation.x = Math.PI / 2;
      puffL.position.set(-w * 0.32, 0.2, d * 0.08);
      const puffR = new THREE.Mesh(puffGeo, cloudTopMat);
      puffR.rotation.x = Math.PI / 2;
      puffR.position.set(w * 0.3, 0.12, -d * 0.1);
      cluster.add(puffL, puffR);
      geometries.push(puffGeo);

      const baseX = (hash2(i, 1, 313) * 52) - 26;
      const baseY = 8.0 + (i % 3) * 1.0;
      const baseZ = (hash2(i, 2, 313) * CLOUD_SPAN * 2) - CLOUD_SPAN;
      group.add(cluster);
      clouds.push({ cluster, baseX, baseY, baseZ });
    }
  }

  // 5. 雨天動態 3D 雨絲
  let rainLines: THREE.LineSegments | null = null;
  let rainBasePos: Float32Array | null = null;
  const RAIN_COUNT = 180;
  if (isRainy) {
    const posArr = new Float32Array(RAIN_COUNT * 6);
    rainBasePos = new Float32Array(RAIN_COUNT * 3);
    for (let i = 0; i < RAIN_COUNT; i++) {
      const rx = (hash2(i, 1, 909) - 0.5) * 26;
      const ry = hash2(i, 2, 909) * 14 - 2;
      const rz = (hash2(i, 3, 909) - 0.5) * 26;
      rainBasePos[i * 3] = rx;
      rainBasePos[i * 3 + 1] = ry;
      rainBasePos[i * 3 + 2] = rz;
      posArr[i * 6] = rx;
      posArr[i * 6 + 1] = ry;
      posArr[i * 6 + 2] = rz;
      posArr[i * 6 + 3] = rx - 0.08;
      posArr[i * 6 + 4] = ry - 0.75;
      posArr[i * 6 + 5] = rz;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: 0.42,
      fog: false,
    });
    geometries.push(rainGeo);
    materials.push(rainMat);
    rainLines = new THREE.LineSegments(rainGeo, rainMat);
    group.add(rainLines);
  }

  const updateForTime = (mins: number) => {
    const m = ((Math.floor(mins) % 1440) + 1440) % 1440;
    const vis = getEffectiveVisibility(mapType, weather, m);
    const isDay = m >= 360 && m < 1080;
    const isSunny = !weather || weather.condition === 'sunny';
    const tDay = Math.max(0, Math.min(1, (vis - 0.75) / 0.25));

    // 天空頂部／地平線／底部漸層色
    let topHex: string;
    let horizonHex: string;
    let bottomHex: string;
    let glowHex = '#fde68a';
    let glowStrength = 0.0;

    if (!isDay) {
      topHex = isRainy ? '#0c111a' : isCloudy ? '#111827' : '#050a18';
      horizonHex = isRainy ? '#1e2736' : isCloudy ? '#243044' : '#13223e';
      bottomHex = '#090e1a';
      glowHex = '#bae6fd';
      glowStrength = isRainy ? 0.0 : isCloudy ? 0.08 : 0.22;
    } else if (isSunny && (m < 480 || m > 960)) {
      const cTop = new THREE.Color('#1e2a5c').lerp(new THREE.Color('#1d5da8'), tDay);
      const cHor = new THREE.Color('#f08c54').lerp(new THREE.Color('#a3d2fa'), tDay);
      topHex = `#${cTop.getHexString()}`;
      horizonHex = `#${cHor.getHexString()}`;
      bottomHex = '#5d6b7a';
      glowHex = '#fdba74';
      glowStrength = 0.55 - tDay * 0.25;
    } else if (isRainy) {
      topHex = '#232e3d';
      horizonHex = '#4f5c6e';
      bottomHex = '#374151';
    } else if (isCloudy) {
      topHex = weather?.foggy ? '#6c7a8c' : '#4a5568';
      horizonHex = weather?.foggy ? '#9aa6b8' : '#8594a8';
      bottomHex = '#5d6978';
    } else {
      topHex = '#1d5da8';
      horizonHex = '#a8d5fb';
      bottomHex = '#7294b5';
      glowHex = '#fef08a';
      glowStrength = 0.28;
    }

    domeUniforms.uTopColor.value.set(topHex);
    domeUniforms.uHorizonColor.value.set(horizonHex);
    domeUniforms.uBottomColor.value.set(bottomHex);
    domeUniforms.uGlowColor.value.set(glowHex);
    domeUniforms.uGlowStrength.value = glowStrength;

    // 霧色配合地平線
    const fogColor = new THREE.Color(horizonHex);
    scene.background = fogColor;
    const fogNear = vis <= 0.25 ? 1.2 : 3.5 + tDay * 2.5;
    const fogFar = vis <= 0.25 ? 6.5 : 15 + tDay * 9;
    scene.fog = new THREE.Fog(fogColor.getHex(), fogNear, fogFar);

    const weatherLightMult = vis <= 0.25 ? 0.65 : 0.85 + tDay * 0.15;
    ambient.intensity = Math.min(1.5, ambientLight * 0.85 * lightMult * weatherLightMult);

    // 星空透明度（夜間亮起，黃昏/黎明漸入漸出）
    let starAlpha = 0;
    if (!isRainy) {
      if (m < 330 || m >= 1110) starAlpha = 1;
      else if (m < 390) starAlpha = 1 - (m - 330) / 60;
      else if (m >= 1050) starAlpha = (m - 1050) / 60;
      if (isCloudy) starAlpha *= 0.35;
    }
    starMat.opacity = starAlpha;

    // 晴天太陽（06:00 正東方升起 -> 正午最高仰角 ~25° -> 18:00 正西方落下）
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
      domeUniforms.uSunDir.value.copy(sunMesh.position).normalize();
    }

    // 日落月亮（18:00 正東方升起 -> 06:00 正西方落下）
    moonMesh.visible = !isDay && !isRainy;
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
      domeUniforms.uSunDir.value.copy(moonMesh.position).normalize();
    }

    // 雲層配色與 10 分鐘北 (-Z) → 南 (+Z) 循環移動（夜間改為淺灰色）
    if (cloudTopMat && cloudBaseMat) {
      cloudTopMat.color.set(!isDay ? '#94a3b8' : isCloudy ? '#cbd5e1' : '#ffffff');
      cloudBaseMat.color.set(!isDay ? '#475569' : isCloudy ? '#64748b' : '#cfe3f5');
    }
    const phase = (m % 10) / 10;
    const span = CLOUD_SPAN * 2;
    for (const c of clouds) {
      const z = ((c.baseZ + phase * span + CLOUD_SPAN) % span) - CLOUD_SPAN;
      c.cluster.position.set(c.baseX, c.baseY, z);
    }
  };

  const updateFrame = (cameraPos: THREE.Vector3, timeSec: number) => {
    group.position.copy(cameraPos);
    if (sunMesh.visible) sunMesh.lookAt(cameraPos);
    if (moonMesh.visible) moonMesh.lookAt(cameraPos);

    if (rainLines && rainBasePos) {
      const attr = rainLines.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const fall = (timeSec * 16) % 14;
      for (let i = 0; i < RAIN_COUNT; i++) {
        const rx = rainBasePos[i * 3];
        let ry = rainBasePos[i * 3 + 1] - fall;
        if (ry < -2) ry += 14;
        const rz = rainBasePos[i * 3 + 2];
        arr[i * 6] = rx;
        arr[i * 6 + 1] = ry;
        arr[i * 6 + 2] = rz;
        arr[i * 6 + 3] = rx - 0.1;
        arr[i * 6 + 4] = ry - 0.78;
        arr[i * 6 + 5] = rz;
      }
      attr.needsUpdate = true;
    }
  };

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
  };

  return { group, updateForTime, updateFrame, dispose };
}
