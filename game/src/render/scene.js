// three.js view of the B1 trial (render only, lisibility only: B1_SPEC §10.3, T-047). It reads the simulation state and
// never writes it; no render setting changes a step (parity rule). Ground, relief, rocks and wind streaks are built from the
// simulation's own world (zones.js, criterion A4). No third-party asset: every shape and texture is made here.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Fog, BufferGeometry, BufferAttribute, Mesh, MeshLambertMaterial,
  MeshBasicMaterial, InstancedMesh, Object3D, BoxGeometry, CylinderGeometry, SphereGeometry, ConeGeometry, DodecahedronGeometry,
  CircleGeometry, PlaneGeometry, Points, PointsMaterial, LineSegments, LineBasicMaterial, Sprite, SpriteMaterial, CanvasTexture,
  DataTexture, RGBAFormat, UnsignedByteType, LinearFilter, ClampToEdgeWrapping, SRGBColorSpace, HemisphereLight,
  DirectionalLight, PointLight, Group, Vector3, Matrix4, AdditiveBlending, DoubleSide,
} from 'three';
import { rule } from '../data/load.js';
import { hash2 } from '../sim/rng.js';
import { zoneGrid, heightGrid, exposedCells, rockSpots, surfaceAt, vertexAt, rockPose, ZONE } from './zones.js';
import { LOOK } from './look.js';

const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

function canvasTexture(size, draw) {
  const c = document.createElement('canvas');
  c.width = size[0]; c.height = size[1];
  draw(c.getContext('2d'), c.width, c.height);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

function glowTexture(rgb) {
  return canvasTexture([128, 128], (g, w) => {
    const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    r.addColorStop(0, `rgba(${rgb},1)`); r.addColorStop(0.22, `rgba(${rgb},0.55)`); r.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = r; g.fillRect(0, 0, w, w);
  });
}

/** Cracks of the snow bridge, three levels (walking alone, running alone, at two: B1_SPEC §6.3). */
function crackTexture(level) {
  return canvasTexture([128, 256], (g, w, h) => {
    g.fillStyle = '#e4e9ef'; g.fillRect(0, 0, w, h);
    const n = [5, 11, 18][level], width = [1.2, 2.2, 3.4][level];
    g.strokeStyle = level === 2 ? '#2b3440' : '#4a5562';
    g.lineCap = 'round';
    for (let k = 0; k < n; k++) {
      let x = w * hash2(k, 1, 40 + level), y = h * hash2(k, 2, 40 + level);
      g.lineWidth = width * (0.6 + hash2(k, 3, 9));
      g.beginPath(); g.moveTo(x, y);
      for (let s = 0; s < 6; s++) { x += (hash2(k, s + 10, 7) - 0.5) * 36; y += (hash2(k, s + 20, 7) - 0.5) * 60; g.lineTo(x, y); }
      g.stroke();
    }
  });
}

export function createView(data, parent) {
  const R = (id) => rule(data, id);
  const eye = R('hauteur_yeux'), half = R('largeur_couloir') / 2, corridor = R('couloir_longueur');
  const visibility = data.weather.map((w) => w.visibility);
  const rect = { xMin: R('carte_x_min'), xMax: R('carte_x_max'), yMin: R('carte_y_min'), yMax: R('carte_y_max') };
  const base = (y) => LOOK.slope * y;

  const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  const canvas = renderer.domElement;
  canvas.id = 'view';
  canvas.tabIndex = -1;
  parent.prepend(canvas);

  const scene = new Scene();
  const fogColor = new Color(LOOK.sky[0]), skyTarget = new Color();
  scene.background = fogColor;
  scene.fog = new Fog(fogColor, visibility[0] * LOOK.fogNearK, visibility[0]);
  const camera = new PerspectiveCamera(LOOK.fov, window.innerWidth / window.innerHeight, 0.1, 500);
  camera.rotation.order = 'YXZ';
  scene.add(camera);
  scene.add(new HemisphereLight(LOOK.hemiSky, LOOK.hemiGround, LOOK.hemiI));
  const sun = new DirectionalLight(LOOK.sunColor, LOOK.sunI);
  sun.position.set(-60, 40, 30);
  scene.add(sun);

  // ---- Terrain: one mesh over the map and a margin; heights from heightGrid, tint from zoneGrid (same world as the rules).
  const M = LOOK.terrainMargin, step = LOOK.terrainStep;
  const TX0 = rect.xMin - M, TY0 = rect.yMin - M;
  const tnx = Math.round((rect.xMax - rect.xMin + 2 * M) / step) + 1, tny = Math.round((rect.yMax - rect.yMin + 2 * M) / step) + 1;
  const tPos = new Float32Array(tnx * tny * 3), tCol = new Float32Array(tnx * tny * 3), tUv = new Float32Array(tnx * tny * 2);
  const tIdx = new Uint32Array((tnx - 1) * (tny - 1) * 6);
  for (let j = 0; j < tny; j++) for (let i = 0; i < tnx; i++) {
    const k = j * tnx + i, x = TX0 + i * step, y = TY0 + j * step;
    tPos[k * 3] = x; tPos[k * 3 + 2] = -y;
    tUv[k * 2] = (x - rect.xMin) / (rect.xMax - rect.xMin); tUv[k * 2 + 1] = (y - rect.yMin) / (rect.yMax - rect.yMin);
  }
  {
    let q = 0;
    for (let j = 0; j < tny - 1; j++) for (let i = 0; i < tnx - 1; i++) {
      const a = j * tnx + i, b = a + 1, c = a + tnx, d = c + 1; // counter-clockwise seen from above: normals up
      tIdx[q++] = a; tIdx[q++] = b; tIdx[q++] = d; tIdx[q++] = a; tIdx[q++] = d; tIdx[q++] = c;
    }
  }
  const terrainGeo = new BufferGeometry();
  terrainGeo.setAttribute('position', new BufferAttribute(tPos, 3));
  terrainGeo.setAttribute('color', new BufferAttribute(tCol, 3));
  terrainGeo.setAttribute('uv', new BufferAttribute(tUv, 2));
  terrainGeo.setIndex(new BufferAttribute(tIdx, 1));
  const zc = LOOK.zoneCell, znx = Math.round((rect.xMax - rect.xMin) / zc), zny = Math.round((rect.yMax - rect.yMin) / zc);
  const tintData = new Uint8Array(znx * zny * 4);
  const tintTex = new DataTexture(tintData, znx, zny, RGBAFormat, UnsignedByteType);
  tintTex.colorSpace = SRGBColorSpace;
  tintTex.magFilter = tintTex.minFilter = LinearFilter;
  tintTex.wrapS = tintTex.wrapT = ClampToEdgeWrapping;
  const terrain = new Mesh(terrainGeo, new MeshLambertMaterial({ vertexColors: true, map: tintTex }));
  scene.add(terrain);
  const cSnow = new Color(LOOK.snow), cRock = new Color(LOOK.rock), cRavine = new Color(LOOK.ravineRock), cTmp = new Color();

  // ---- Rocks of the sheltered corridors ("rochers = abri"), one instanced mesh.
  const rockMat = new MeshLambertMaterial({ color: 0xffffff, flatShading: true });
  const rocks = new InstancedMesh(new DodecahedronGeometry(1, 0), rockMat, LOOK.maxRocks);
  scene.add(rocks);

  // ---- Orange clues (B1_SPEC §10.3): bag at the flag, glove, pole, bottle, bonnet; the flag of the last known position.
  const orange = new MeshLambertMaterial({ color: LOOK.orange, emissive: LOOK.orangeGlow });
  const poleMat = new MeshLambertMaterial({ color: LOOK.pole });
  const items = new Group();
  scene.add(items);
  const mk = (geo, mat, parentGroup = items) => { const m = new Mesh(geo, mat); parentGroup.add(m); return m; };
  const bag = mk(new BoxGeometry(0.55, 0.4, 0.75), orange);
  const flagPole = mk(new CylinderGeometry(0.04, 0.05, 2.8, 8), poleMat);
  const flag = mk(new PlaneGeometry(0.8, 0.5), new MeshLambertMaterial({ color: LOOK.flag, side: DoubleSide }));
  const glove = mk(new BoxGeometry(0.4, 0.14, 0.5), orange);
  const stick = mk(new CylinderGeometry(0.035, 0.035, 1.4, 6), orange);
  const bottle = mk(new CylinderGeometry(0.12, 0.12, 0.38, 10), orange);
  const bonnet = mk(new SphereGeometry(0.24, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), orange);
  const pompom = mk(new SphereGeometry(0.08, 8, 6), orange);

  // ---- Tracks of the hiker (they fade at the storm, B1_SPEC §5) and the short trace of the bonnet (it stays: §6.4).
  const printGeo = new CircleGeometry(0.5, 10).rotateX(-Math.PI / 2);
  const trackMat = new MeshBasicMaterial({ color: LOOK.track, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const bonnetTraceMat = new MeshBasicMaterial({ color: LOOK.track, transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const tracks = new InstancedMesh(printGeo, trackMat, 400);
  const bonnetTrace = new InstancedMesh(printGeo, bonnetTraceMat, 12);
  scene.add(tracks, bonnetTrace);

  // ---- Snow bridge with its cracks.
  const cracks = [crackTexture(0), crackTexture(1), crackTexture(2)];
  const bridgeMat = new MeshLambertMaterial({ color: 0xffffff, map: cracks[0] });
  const bridgeMesh = new Mesh(new BoxGeometry(1, 0.5, 1), bridgeMat);
  scene.add(bridgeMesh);

  // ---- Refuge: cabin, warm window, warm light (never removed: no shader recompilation), glow seen from afar on the way back.
  const refuge = new Group();
  scene.add(refuge);
  mk(new BoxGeometry(5, 3, 4.2), new MeshLambertMaterial({ color: LOOK.refugeWall }), refuge).position.set(0, 1.5, 3);
  const roof = mk(new ConeGeometry(4.2, 1.8, 4, 1), new MeshLambertMaterial({ color: LOOK.refugeRoof }), refuge);
  roof.position.set(0, 3.9, 3); roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, 0.85);
  const windowMat = new MeshBasicMaterial({ color: LOOK.windowLight });
  mk(new PlaneGeometry(1.1, 0.8), windowMat, refuge).position.set(1.4, 1.7, 0.89);
  mk(new PlaneGeometry(0.9, 1.9), windowMat, refuge).position.set(-0.8, 0.95, 0.89);
  const refugeLight = new PointLight(LOOK.refugeLight, LOOK.refugeLightI, LOOK.refugeLightRange, 1.4);
  refugeLight.position.set(0, 2.4, -1.5);
  refuge.add(refugeLight);
  const refugeGlow = new Sprite(new SpriteMaterial({ map: glowTexture('255,190,110'), color: 0xffd08a, blending: AdditiveBlending, transparent: true, depthWrite: false, depthTest: false, fog: false }));
  refugeGlow.scale.setScalar(9); refugeGlow.position.set(0, 2.2, -0.5);
  refuge.add(refugeGlow);

  // ---- Milestones of the way back (J1 to J8): thin poles with a warm yellow band, never orange, all alike (§6.6).
  const milestonePoles = new InstancedMesh(new CylinderGeometry(0.035, 0.04, 1.8, 6), poleMat, 8);
  const milestoneBands = new InstancedMesh(new CylinderGeometry(0.05, 0.05, 0.32, 8), new MeshLambertMaterial({ color: LOOK.milestoneBand, emissive: 0x4a3200 }), 8);
  scene.add(milestonePoles, milestoneBands);

  // ---- The hiker: half buried until dug out (barely visible beyond 5 m), then up and following you on the way back.
  const hikerMats = [new MeshLambertMaterial({ color: LOOK.orange, emissive: LOOK.orangeGlow, transparent: true }), new MeshLambertMaterial({ color: LOOK.skin, transparent: true }),
    new MeshLambertMaterial({ color: LOOK.snow, transparent: true })];
  const buried = new Group();
  scene.add(buried);
  const mound = mk(new SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), hikerMats[2], buried);
  mound.scale.set(1.0, 0.45, 0.8);
  const torso = mk(new BoxGeometry(0.5, 0.42, 0.75), hikerMats[0], buried);
  torso.position.set(0, 0.32, 0.15); torso.rotation.x = -0.45;
  const head = mk(new SphereGeometry(0.15, 10, 8), hikerMats[1], buried);
  head.position.set(0, 0.62, -0.18);
  const arm = mk(new BoxGeometry(0.14, 0.62, 0.14), hikerMats[0], buried);
  arm.position.set(0.32, 0.62, 0.05); arm.rotation.z = -0.5;
  const lamp = new Sprite(new SpriteMaterial({ map: glowTexture('255,248,220'), color: 0xfff6d8, blending: AdditiveBlending, transparent: true, depthWrite: false, depthTest: false, fog: false, sizeAttenuation: false }));
  lamp.scale.setScalar(0.09);
  lamp.position.set(0, 0.72, -0.25);
  buried.add(lamp);
  const follower = new Group();
  scene.add(follower);
  mk(new CylinderGeometry(0.24, 0.26, 1.1, 10), hikerMats[0], follower).position.y = 0.95;
  mk(new SphereGeometry(0.15, 10, 8), hikerMats[1], follower).position.y = 1.66;
  mk(new CylinderGeometry(0.1, 0.1, 0.45, 6), hikerMats[2], follower).position.set(0.12, 0.22, 0);
  mk(new CylinderGeometry(0.1, 0.1, 0.45, 6), hikerMats[2], follower).position.set(-0.12, 0.22, 0);

  // ---- Falling snow around the camera, and wind streaks in the exposed cells only (snow streaming horizontally).
  const flakes = LOOK.snowFlakes, B = LOOK.snowBox;
  const snowPos = new Float32Array(flakes * 3);
  for (let i = 0; i < flakes; i++) { snowPos[i * 3] = (hash2(i, 1, 3) - 0.5) * 2 * B; snowPos[i * 3 + 1] = (hash2(i, 2, 3) - 0.5) * B; snowPos[i * 3 + 2] = (hash2(i, 3, 3) - 0.5) * 2 * B; }
  const snowGeo = new BufferGeometry();
  snowGeo.setAttribute('position', new BufferAttribute(snowPos, 3));
  const dot = canvasTexture([32, 32], (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
  const snow = new Points(snowGeo, new PointsMaterial({ size: 0.11, map: dot, transparent: true, opacity: 0.9, depthWrite: false, color: 0xffffff }));
  snow.frustumCulled = false;
  scene.add(snow);
  const S = LOOK.streaks;
  const streakPos = new Float32Array(S * 6), streakState = new Float32Array(S * 4); // x, y, h, life
  const streakGeo = new BufferGeometry();
  streakGeo.setAttribute('position', new BufferAttribute(streakPos, 3));
  const streaks = new LineSegments(streakGeo, new LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 }));
  streaks.frustumCulled = false;
  scene.add(streaks);
  const [wdx, wdy] = LOOK.streakWind;

  // ---- Per-game state (load) and per-state geometry (applyState: return or not, bridge intact or not).
  let world = null, zones = null, heights = null, curBack = null, curIntact = null;
  // Rocks (T-048: review C1, then the Boss's ruling on the rocks outside the ravine): the spots of the world (load), set down on
  // the relief of each state (applyState): the crevasse once the bridge is gone, the descent corridors of the return. Only
  // their height changes; on the way out it is the height of T-047, bit for bit (the relief outside the ravine is the same).
  let rockList = [];
  let streakCells = []; // per exposed segment: Int32Array of cell indices (zoneGrid) where that segment charges "expose"
  // Grids per (side of the fork, return, bridge intact): the world depends only on the side drawn by the seed, so the grids
  // of a side are kept from one game to the next ("Rejouer"). Missing ones are prepared in the background (warm()).
  const zoneCache = new Map(), heightCache = new Map();
  const STATES = [[false, true], [true, true], [false, false], [true, false]];
  const cacheKey = (back, intact) => world.side * 4 + (back ? 2 : 0) + (intact ? 1 : 0);
  function grids(back, intact) {
    const key = cacheKey(back, intact);
    if (!zoneCache.has(key)) zoneCache.set(key, zoneGrid(world, back, intact, zc));
    if (!heightCache.has(key)) heightCache.set(key, heightGrid(world, back, intact, { x0: TX0, y0: TY0, step, nx: tnx, ny: tny }, LOOK, corridor));
    zones = zoneCache.get(key); heights = heightCache.get(key);
  }
  let fogFar = visibility[0], followX = 0, followY = 0, rnd = 1;
  const rand = () => { rnd = (rnd * 16807) % 2147483647; return rnd / 2147483647; }; // render-only randomness (streak respawns)
  const o = new Object3D(), v3 = new Vector3();

  /** Height of the nearest terrain vertex: where the rocks and the clues are set down (unchanged from T-047). */
  function vertexHeight(x, y) {
    const h = heights ? vertexAt(heights, x, y) : NaN;
    return Number.isNaN(h) ? base(y) : base(y) + h;
  }

  /** Height of the drawn terrain under a point, on the triangles of the mesh (T-048: exact on the slopes of the gully). */
  function terrainHeight(x, y) {
    const h = heights ? surfaceAt(heights, x, y) : NaN;
    return base(y) + (Number.isNaN(h) ? 0 : h);
  }

  function applyState(back, intact) {
    curBack = back; curIntact = intact;
    grids(back, intact);
    // Ground tint, cell by cell, from the exposure the simulation charges there.
    for (let j = 0; j < zny; j++) for (let i = 0; i < znx; i++) {
      const k = j * znx + i, c = zones.cls[k];
      const t = c === ZONE.abri ? LOOK.tint.abri : c === ZONE.expose ? LOOK.tint.expose : c === ZONE.pont ? LOOK.tint.pont : LOOK.tint.normal;
      let dark = 0;
      if (c === ZONE.expose) { const x = rect.xMin + (i + 0.5) * zc, y = rect.yMin + (j + 0.5) * zc; dark = Math.sin(x * 2.6 - y * 0.7) > 0.55 ? LOOK.exposeStripe : 0; }
      tintData[k * 4] = t[0] - dark; tintData[k * 4 + 1] = t[1] - dark; tintData[k * 4 + 2] = t[2] - dark * 0.4; tintData[k * 4 + 3] = 255;
    }
    tintTex.needsUpdate = true;
    for (let j = 0; j < tny; j++) for (let i = 0; i < tnx; i++) {
      const k = j * tnx + i, y = TY0 + j * step, x = TX0 + i * step;
      tPos[k * 3 + 1] = base(y) + heights.h[k];
      const w = heights.wall[k];
      if (heights.h[k] < 0 && heights.wall[k] > 0) cTmp.copy(cRavine); // ravine rock; the gully floor (wall 0) is snow
      else cTmp.copy(cSnow).lerp(cRock, smooth(0.25, 0.9, w) * (0.55 + 0.45 * hash2(i, j, 5)));
      tCol[k * 3] = cTmp.r; tCol[k * 3 + 1] = cTmp.g; tCol[k * 3 + 2] = cTmp.b;
    }
    terrainGeo.attributes.position.needsUpdate = true;
    terrainGeo.attributes.color.needsUpdate = true;
    terrainGeo.computeVertexNormals();
    terrainGeo.computeBoundingSphere();
    // Wind streaks: one list of exposed cells per exposed segment active in this state.
    streakCells = exposedCells(zones);
    for (let i = 0; i < S; i++) respawnStreak(i);
    placeRocks(); // on the relief of this state (T-048: C1 and the Boss's ruling); unchanged on the way out outside the ravine
  }

  function respawnStreak(i) {
    if (streakCells.length === 0) { streakState[i * 4 + 3] = -1; return; }
    const cells = streakCells[i % streakCells.length];
    const k = cells[Math.floor(rand() * cells.length)];
    const ci = k % zones.nx, cj = (k - ci) / zones.nx;
    streakState[i * 4] = zones.xMin + (ci + rand()) * zc;
    streakState[i * 4 + 1] = zones.yMin + (cj + rand()) * zc;
    streakState[i * 4 + 2] = 0.15 + rand() * 1.9;
    streakState[i * 4 + 3] = rand() * 0.9;
  }

  function placeRocks() {
    const spots = rockList;
    for (let n = 0; n < spots.length; n++) {
      const r = spots[n], q = rockPose(r, LOOK, vertexHeight(r.x, r.y));
      o.position.set(r.x, q.h, -r.y);
      o.scale.set(q.sx, q.sy, q.sz);
      o.rotation.set(q.rx, q.ry, 0);
      o.updateMatrix();
      rocks.setMatrixAt(n, o.matrix);
      const g = 0.32 + 0.18 * r.h2;
      rocks.setColorAt(n, cTmp.setRGB(g, g * 1.02, g * 1.08));
    }
    rocks.count = spots.length;
    rocks.instanceMatrix.needsUpdate = true;
    if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
  }

  /**
   * Test measures (info, T-048), from the instances: band / other = highest rock bottom (lowest vertex) above the drawn ground
   * under the rock's centre, in the ravine band and elsewhere (review C1); above = highest rock bottom above the highest drawn
   * ground under the rock (its centre and its vertices): above 0, the rock touches the ground nowhere (Boss's ruling).
   */
  const rockPos = rocks.geometry.attributes.position, mRock = new Matrix4(), vRock = new Vector3();
  function rockLift() {
    let band = -Infinity, other = -Infinity, above = -Infinity;
    for (let n = 0; n < rocks.count; n++) {
      rocks.getMatrixAt(n, mRock);
      const x = mRock.elements[12], y = -mRock.elements[14];
      let lo = Infinity, top = terrainHeight(x, y);
      for (let k = 0; k < rockPos.count; k++) {
        vRock.fromBufferAttribute(rockPos, k).applyMatrix4(mRock);
        lo = Math.min(lo, vRock.y); top = Math.max(top, terrainHeight(vRock.x, -vRock.z));
      }
      const lift = lo - terrainHeight(x, y);
      if (world.inBand(y)) band = Math.max(band, lift); else other = Math.max(other, lift);
      above = Math.max(above, lo - top);
    }
    return { band, other, above, count: rocks.count };
  }

  function placePrints(mesh, chain, from) {
    let n = from, side = 1;
    for (let k = 0; k + 1 < chain.length; k++) {
      const a = world.nodes[chain[k]], b = world.nodes[chain[k + 1]];
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
      for (let t = 0.4; t < len && n < mesh.instanceMatrix.count; t += LOOK.trackStep) {
        side = -side;
        const x = a.x + ux * t - uy * LOOK.trackSide * side, y = a.y + uy * t + ux * LOOK.trackSide * side;
        o.position.set(x, base(y) + 0.03, -y); o.rotation.set(0, Math.atan2(dx, -dy) + Math.PI, 0); o.scale.set(0.22, 1, 0.4);
        o.updateMatrix(); mesh.setMatrixAt(n++, o.matrix);
      }
    }
    return n;
  }

  /** New game: the world of this seed (mirror of the fork, bonnet direction, hiker), then the state of the way out. */
  function load(sim) {
    world = sim.world;
    const st = sim.state, N = world.nodes;
    rockList = rockSpots(world, LOOK);
    applyState(st.back, st.bridge.intact);
    const at = (m, x, y, h) => m.position.set(x, vertexHeight(x, y) + h, -y);
    at(flagPole, N.F.x, N.F.y, 1.4); at(flag, N.F.x + 0.42, N.F.y, 2.5);
    at(bag, N.F.x + 0.9, N.F.y + 0.5, 0.2); bag.rotation.y = 0.4;
    at(glove, N.G.x, N.G.y, 0.07); glove.rotation.y = 0.7;
    at(stick, N.B.x, N.B.y, 0.5); stick.rotation.set(0.45, 0, 0.3);
    at(bottle, N.H.x, N.H.y, 0.12); bottle.rotation.z = Math.PI / 2;
    at(bonnet, N.L.x, N.L.y, 0); at(pompom, N.L.x, N.L.y, 0.26);
    let n = placePrints(tracks, world.chain('piste', 'F', 'P'), 0);
    n = placePrints(tracks, world.chain('pont', 'P', 'L').slice(1), n);
    n = placePrints(tracks, world.chain('fausse_trace', 'K', 'W'), n);
    tracks.count = n; tracks.instanceMatrix.needsUpdate = true;
    const dx = Math.sin(st.bonnetDir), dy = Math.cos(st.bonnetDir); // direction shown by the bonnet (radians from the north, east positive)
    let m = 0;
    for (let t = 0.7; t <= 5.2; t += 0.75) {
      const sgn = m % 2 ? 1 : -1, x = N.L.x + dx * t - dy * 0.16 * sgn, y = N.L.y + dy * t + dx * 0.16 * sgn;
      o.position.set(x, base(y) + 0.03, -y); o.rotation.set(0, Math.atan2(dx, -dy) + Math.PI, 0); o.scale.set(0.22, 1, 0.4);
      o.updateMatrix(); bonnetTrace.setMatrixAt(m++, o.matrix);
    }
    bonnetTrace.count = m; bonnetTrace.instanceMatrix.needsUpdate = true;
    const P = N.P, Q = N.Q, len = Math.hypot(Q.x - P.x, Q.y - P.y);
    bridgeMesh.scale.set(half * 2, 1, len);
    bridgeMesh.position.set((P.x + Q.x) / 2, base((P.y + Q.y) / 2) - 0.25, -(P.y + Q.y) / 2);
    bridgeMesh.rotation.set(Math.atan(LOOK.slope), Math.atan2(-(Q.x - P.x), Q.y - P.y), 0, 'YXZ');
    for (let i = 1; i <= 8; i++) {
      const p = N[`J${i}`];
      o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1);
      o.position.set(p.x, base(p.y) + 0.9, -p.y); o.updateMatrix(); milestonePoles.setMatrixAt(i - 1, o.matrix);
      o.position.set(p.x, base(p.y) + 1.62, -p.y); o.updateMatrix(); milestoneBands.setMatrixAt(i - 1, o.matrix);
    }
    milestonePoles.instanceMatrix.needsUpdate = true; milestoneBands.instanceMatrix.needsUpdate = true;
    refuge.position.set(N.R.x, base(N.R.y), -N.R.y);
    followX = st.victim.x; followY = st.victim.y;
    buried.rotation.y = hash2(st.seed, 1, 1) * 6.28;
  }

  /** Height of the eyes' ground under the player: flat walkable ground on the slope, or the bottom of the ravine (§6.3). */
  function groundY(st, x, y) {
    const r = st.ravine;
    if (!r.active) return base(y);
    const k = 1 - Math.abs(r.s - corridor) / corridor;
    return base(y) - LOOK.ravineDepth * Math.max(0, Math.min(1, k));
  }

  /**
   * Prepares one missing grid of the current world (about 50 ms each, measured under Node), so that the thermos choice or the
   * fall of the bridge does not compute it in play. Returns true while some grid is still missing. Render only.
   */
  function warm() {
    if (!world) return false;
    for (const [b, i] of STATES) {
      const key = cacheKey(b, i);
      if (zoneCache.has(key) && heightCache.has(key)) continue;
      const z = zones, h = heights;
      grids(b, i);
      zones = z; heights = h; // the drawn state does not change
      return true;
    }
    return false;
  }

  /** Compiles every material once, with the objects hidden during play made visible (no shader compilation in game). */
  function compile() {
    const hidden = [milestonePoles, milestoneBands, follower, buried, refugeGlow, lamp, bridgeMesh];
    const was = hidden.map((h) => h.visible);
    for (const h of hidden) h.visible = true;
    renderer.compile(scene, camera);
    hidden.forEach((h, i) => { h.visible = was[i]; });
  }

  /**
   * One frame. pose: { x, y, yaw, pitch, runHeld } (interpolated position of the player; yaw of the camera). dt: frame time (s).
   */
  function draw(st, pose, dt) {
    if (st.back !== curBack || st.bridge.intact !== curIntact) applyState(st.back, st.bridge.intact);
    const gy = groundY(st, pose.x, pose.y);
    camera.position.set(pose.x, gy + eye, -pose.y);
    camera.rotation.set(pose.pitch, pose.yaw, 0);
    // Fog on the level's visibility (b1_meteo.csv); thicker during a gust outside the shelter (the veil of §10.3).
    const lvl = st.weather.level;
    const gustHere = st.weather.gust && data.exposures[st.player.exposure].gusts;
    const target = visibility[lvl] * (gustHere ? LOOK.gustFogK : 1);
    const k = Math.min(1, dt / (gustHere || fogFar < target * 0.8 ? 0.35 : LOOK.fogLerpS));
    fogFar += (target - fogFar) * k;
    scene.fog.far = fogFar; scene.fog.near = fogFar * LOOK.fogNearK;
    skyTarget.setHex(LOOK.sky[lvl]);
    fogColor.lerp(skyTarget, Math.min(1, dt / LOOK.fogLerpS));
    // Bridge: drawn while intact; cracks by gait (walking alone, running alone, at two).
    bridgeMesh.visible = st.bridge.intact;
    const crackLevel = st.back ? 2 : st.player.running || pose.runHeld ? 1 : 0;
    if (bridgeMat.map !== cracks[crackLevel]) bridgeMat.map = cracks[crackLevel];
    // The hiker.
    const v = st.victim, p = st.player;
    if (!st.back) {
      buried.visible = true; follower.visible = false;
      buried.position.set(v.x, base(v.y), -v.y);
      const d = Math.hypot(p.x - v.x, p.y - v.y);
      const op = v.seen ? 1 : 1 - smooth(LOOK.hikerFadeFrom, LOOK.hikerFadeTo, d);
      for (let i = 0; i < hikerMats.length; i++) hikerMats[i].opacity = op;
      mound.visible = !v.cleared;
      torso.rotation.x = v.cleared ? -0.1 : -0.45;
      const answering = st.t < st.call.responseUntil;
      lamp.visible = answering ? Math.floor(st.t * LOOK.lampBlinkHz * 2) % 2 === 0 : op > 0.5;
      lamp.material.opacity = answering ? 1 : 0.5;
    } else {
      buried.visible = false; follower.visible = true;
      for (let i = 0; i < hikerMats.length; i++) hikerMats[i].opacity = 1;
      const fx = p.x - followX, fy = p.y - followY, fd = Math.hypot(fx, fy);
      if (fd > LOOK.followGap) { followX += (fx / fd) * (fd - LOOK.followGap); followY += (fy / fd) * (fd - LOOK.followGap); }
      // Bridge fallen, in its band (the gully): on the drawn floor, not at the height of the player's eyes (T-048, review R2).
      const fy0 = !st.bridge.intact && world.inBridgeBand(followX, followY) ? terrainHeight(followX, followY) : groundY(st, followX, followY);
      follower.position.set(followX, fy0, -followY);
      follower.rotation.y = Math.atan2(-fx, fy);
    }
    milestonePoles.visible = milestoneBands.visible = st.back;
    trackMat.opacity = 0.85 * st.weather.traceOpacity;
    tracks.visible = st.weather.traceOpacity > 0;
    refugeGlow.visible = st.light;
    flag.rotation.y = 0.35 * Math.sin(st.t * 5.3) + 0.15 * Math.sin(st.t * 11.1);
    // Falling snow: wind by level, horizontal during a gust.
    const wind = LOOK.windBase[lvl] * (st.weather.gust ? LOOK.gustWindK : 1);
    const ddt = Math.min(dt, 0.1);
    const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z, B2 = 2 * B;
    const fall = LOOK.snowFall * ddt * (st.weather.gust ? 0.4 : 1);
    for (let i = 0; i < flakes; i++) { // world-anchored flakes, wrapped in a box around the camera
      const x = snowPos[i * 3] + wind * wdx * ddt, y = snowPos[i * 3 + 1] - fall, z = snowPos[i * 3 + 2] - wind * wdy * ddt;
      snowPos[i * 3] = cx + ((((x - cx + B) % B2) + B2) % B2) - B;
      snowPos[i * 3 + 1] = cy + ((((y - cy + B / 2) % B) + B) % B) - B / 2;
      snowPos[i * 3 + 2] = cz + ((((z - cz + B) % B2) + B2) % B2) - B;
    }
    snowGeo.attributes.position.needsUpdate = true;
    // Wind streaks: only while inside an exposed cell; they respawn in the exposed cells of their segment.
    const sp = LOOK.streakSpeed * (st.weather.gust ? LOOK.streakGustK : 1) * ddt;
    for (let i = 0; i < S; i++) {
      const q = i * 4;
      if (streakState[q + 3] < 0) { streakPos.fill(0, i * 6, i * 6 + 6); continue; }
      streakState[q] += wdx * sp; streakState[q + 1] += wdy * sp; streakState[q + 3] += ddt;
      if (streakState[q + 3] > 1.1 || zones.at(streakState[q], streakState[q + 1]) !== ZONE.expose) respawnStreak(i);
      const x = streakState[q], y = streakState[q + 1], h = base(y) + streakState[q + 2];
      streakPos[i * 6] = x; streakPos[i * 6 + 1] = h; streakPos[i * 6 + 2] = -y;
      streakPos[i * 6 + 3] = x - wdx * LOOK.streakLen; streakPos[i * 6 + 4] = h; streakPos[i * 6 + 5] = -(y - wdy * LOOK.streakLen);
    }
    streakGeo.attributes.position.needsUpdate = true;
    renderer.render(scene, camera);
  }

  /** Screen position of a world point (x, y, height above the ground) in CSS pixels; behind = true behind the camera. */
  function project(x, y, h, out) {
    v3.set(x, base(y) + h, -y).project(camera);
    const w = renderer.domElement.clientWidth, hh = renderer.domElement.clientHeight;
    out.behind = v3.z > 1;
    out.x = ((v3.x + 1) / 2) * w; out.y = ((1 - v3.y) / 2) * hh;
    return out;
  }

  function resize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }

  return {
    dom: canvas, load, draw, project, resize, compile, warm,
    get zones() { return zones; },
    /** Height of the drawn terrain under a point (sim metres), for the tests: the eyes must stay above it. */
    terrainHeight,
    info: () => ({ eye: camera.position.y, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, programs: renderer.info.programs ? renderer.info.programs.length : 0, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, rocks: world ? rockLift() : null }),
  };
}
