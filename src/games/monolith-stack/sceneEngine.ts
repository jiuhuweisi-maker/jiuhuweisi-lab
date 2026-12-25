import * as THREE from 'three';
import type { PerfTier } from '../../utils/perfTier';
import type {
  GamePhase,
  GameSnapshot,
  MonolithEngineOptions,
  SlideAxis,
  StudioTheme,
} from './types';

// ===== 尺寸与手感常量 =====
const INITIAL_SIZE = 3.0;
const BLOCK_HEIGHT = 0.56;
const BASE_SLIDE_RANGE = 4.35;
const PERFECT_TOLERANCE = 0.11;
const EXPAND_COMBO_STEP = 4;
const EXPAND_AMOUNT = 0.24;
const MIN_OVERLAP = 0.08;
const GRAVITY = -19.5;

const BASE_SPEED = 2.65;
const MAX_SPEED = 6.15;

// 等轴相机默认距离与视锥大小
const BASE_FRUSTUM = 10.6;
const CAMERA_OFFSET = new THREE.Vector3(12, 10.8, 12);

interface StackBlock {
  group: THREE.Group;
  mesh: THREE.Mesh;
  edge: THREE.LineSegments;
  x: number;
  z: number;
  y: number;
  width: number;
  depth: number;
  colorIndex: number;
}

interface FallingPiece {
  group: THREE.Group;
  mesh: THREE.Mesh;
  edge: THREE.LineSegments;
  vy: number;
  vx: number;
  vz: number;
  rx: number;
  rz: number;
  age: number;
  maxAge: number;
}

interface PulseRing {
  mesh: THREE.LineSegments;
  mat: THREE.LineBasicMaterial;
  age: number;
  duration: number;
  startScale: number;
  endScale: number;
}

interface BurstParticle {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
}

interface ThemePalette {
  bg: number;
  fog: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  keyColor: number;
  keyIntensity: number;
  fillColor: number;
  fillIntensity: number;
  rimColor: number;
  rimIntensity: number;
  shadowOpacity: number;
  plinthColors: readonly [number, number];
  plinthEdge: number;
  blockEdge: number;
  blockEdgeOpacity: number;
  ringColor: number;
  dustColor: number;
  dustOpacity: number;
  blocks: readonly number[];
}

// 极简棚拍低饱和莫兰迪陶瓷/石膏色阶（白昼呼应 #f7f7f4，暗夜呼应 #0d1520 / #0d111a）
const THEME_PALETTES: Record<StudioTheme, ThemePalette> = {
  studio: {
    bg: 0xf4f3ef,
    fog: 0xf4f3ef,
    hemiSky: 0xffffff,
    hemiGround: 0xd9d5cc,
    hemiIntensity: 1.15,
    keyColor: 0xfff8ee,
    keyIntensity: 1.45,
    fillColor: 0xcfe2f5,
    fillIntensity: 0.65,
    rimColor: 0xfff3de,
    rimIntensity: 0.55,
    shadowOpacity: 0.14,
    plinthColors: [0xe6e3dc, 0xd8d5cd],
    plinthEdge: 0x9b968c,
    blockEdge: 0x1d1e26,
    blockEdgeOpacity: 0.16,
    ringColor: 0x1d1e26,
    dustColor: 0x8e8a80,
    dustOpacity: 0.34,
    blocks: [
      0xe7e3da, // 暖陶白
      0xd5dde4, // 雾灰蓝
      0xd6dcd4, // 鼠尾草灰
      0xe4d9cb, // 砂岩米
      0xcfd8e2, // 浅石板蓝
      0xe5d4cc, // 暖杏灰
      0xdce0e5, // 云母灰
      0xdcd5cb, // 浅卡其灰
    ],
  },
  night: {
    bg: 0x0d1520,
    fog: 0x0d1520,
    hemiSky: 0xaec6e8,
    hemiGround: 0x101722,
    hemiIntensity: 0.72,
    keyColor: 0xffe9cc,
    keyIntensity: 1.55,
    fillColor: 0x6ea8df,
    fillIntensity: 0.85,
    rimColor: 0xdbeafe,
    rimIntensity: 0.9,
    shadowOpacity: 0.34,
    plinthColors: [0x1c2635, 0x141d2b],
    plinthEdge: 0x7c97b8,
    blockEdge: 0xdbeafe,
    blockEdgeOpacity: 0.28,
    ringColor: 0xf4e4c7,
    dustColor: 0xb7cbe4,
    dustOpacity: 0.36,
    blocks: [
      0x263244, // 磨砂石板
      0x2e3b4e, // 雾蓝黑曜
      0x34414f, // 浅铅灰
      0x3c3a44, // 暖灰褐
      0x2b3e4c, // 冷青石
      0x433d3a, // 暖陶灰
      0x303b49, // 烟灰蓝
      0x383e48, // 暮石灰
    ],
  },
};

function createSoftDustTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 32;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.35)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export class MonolithStackEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.OrthographicCamera;

  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private shadowGround: THREE.Mesh;
  private plinthGroup: THREE.Group;
  private towerGroup: THREE.Group;
  private fxGroup: THREE.Group;
  private dustPoints: THREE.Points;
  private dustMat: THREE.PointsMaterial;
  private dustTexture: THREE.CanvasTexture | null;

  private theme: StudioTheme;
  private perfTier: PerfTier;
  private onStateChange: (snapshot: GameSnapshot) => void;
  private onSound?: MonolithEngineOptions['onSound'];

  private stack: StackBlock[] = [];
  private activeBlock: StackBlock | null = null;
  private fallingPieces: FallingPiece[] = [];
  private pulseRings: PulseRing[] = [];
  private burstParticles: BurstParticle[] = [];

  private phase: GamePhase = 'idle';
  private score = 0;
  private bestScore = 0;
  private combo = 0;
  private maxCombo = 0;
  private perfectTick = 0;
  private expandedTick = 0;
  private isNewBest = false;
  private areaRatio = 1;

  private activeAxis: SlideAxis = 'x';
  private slideDir = 1;
  private slidePos = 0;

  // 相机与旋转平滑状态
  private lookTargetY = 0.6;
  private targetLookY = 0.6;
  private currentFrustum = BASE_FRUSTUM;
  private targetFrustum = BASE_FRUSTUM;
  private orbitYaw = 0;
  private targetOrbitYaw = 0;
  private microShakeY = 0;
  private microShakeVel = 0;
  private colorCursor = 0;

  private rafId = 0;
  private lastTs = 0;
  private elapsedTime = 0;
  private disposed = false;
  private pausedForHidden = false;

  private resizeObserver: ResizeObserver | null = null;
  private sharedParticleGeo: THREE.BoxGeometry;

  constructor(options: MonolithEngineOptions) {
    this.container = options.container;
    this.theme = options.theme;
    this.perfTier = options.perfTier;
    this.bestScore = options.initialBestScore;
    this.onStateChange = options.onStateChange;
    this.onSound = options.onSound;

    const palette = THEME_PALETTES[this.theme];

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.theme === 'studio' ? 1.02 : 1.12;
    this.renderer.shadowMap.enabled = this.perfTier < 2;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('aria-label', '静物叠塔 3D 舞台');
    this.container.appendChild(this.renderer.domElement);

    // Scene & Fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(palette.bg);
    this.scene.fog = new THREE.Fog(palette.fog, 24, 52);

    // Camera (Orthographic isometric)
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    const aspect = width / height;
    this.camera = new THREE.OrthographicCamera(
      (-BASE_FRUSTUM * aspect) / 2,
      (BASE_FRUSTUM * aspect) / 2,
      BASE_FRUSTUM / 2,
      -BASE_FRUSTUM / 2,
      0.1,
      100
    );
    this.camera.position.copy(CAMERA_OFFSET);
    this.camera.lookAt(0, this.lookTargetY, 0);

    // Studio three-point lighting + hemisphere ambient
    this.hemiLight = new THREE.HemisphereLight(
      palette.hemiSky,
      palette.hemiGround,
      palette.hemiIntensity
    );
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(palette.keyColor, palette.keyIntensity);
    this.keyLight.position.set(8, 16, 6);
    this.keyLight.castShadow = this.perfTier < 2;
    const shadowRes = this.perfTier === 0 ? 1024 : 512;
    this.keyLight.shadow.mapSize.set(shadowRes, shadowRes);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 42;
    const sBound = 7.5;
    this.keyLight.shadow.camera.left = -sBound;
    this.keyLight.shadow.camera.right = sBound;
    this.keyLight.shadow.camera.top = sBound;
    this.keyLight.shadow.camera.bottom = -sBound;
    this.keyLight.shadow.bias = -0.0008;
    this.keyLight.shadow.normalBias = 0.025;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.fillLight = new THREE.DirectionalLight(palette.fillColor, palette.fillIntensity);
    this.fillLight.position.set(-10, 7, 8);
    this.scene.add(this.fillLight);

    this.rimLight = new THREE.DirectionalLight(palette.rimColor, palette.rimIntensity);
    this.rimLight.position.set(-7, 10, -10);
    this.scene.add(this.rimLight);

    // Groups
    this.plinthGroup = new THREE.Group();
    this.towerGroup = new THREE.Group();
    this.fxGroup = new THREE.Group();
    this.scene.add(this.plinthGroup);
    this.scene.add(this.towerGroup);
    this.scene.add(this.fxGroup);

    // Shadow-receiving studio floor plane
    const groundGeo = new THREE.CircleGeometry(18, 48);
    const groundMat = new THREE.ShadowMaterial({ opacity: palette.shadowOpacity });
    this.shadowGround = new THREE.Mesh(groundGeo, groundMat);
    this.shadowGround.rotation.x = -Math.PI / 2;
    this.shadowGround.position.y = -1.16;
    this.shadowGround.receiveShadow = true;
    this.scene.add(this.shadowGround);

    // Shared small particle geometry
    this.sharedParticleGeo = new THREE.BoxGeometry(0.085, 0.085, 0.085);

    // Build architectural studio plinth
    this.buildPlinth();

    // Subtle floating dust particles
    this.dustTexture = createSoftDustTexture();
    const dustCount = this.perfTier >= 2 ? 26 : 56;
    const positions = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * 16;
      positions[i * 3 + 1] = Math.random() * 14 - 1;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 16;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.dustMat = new THREE.PointsMaterial({
      color: palette.dustColor,
      size: 0.14,
      map: this.dustTexture ?? undefined,
      transparent: true,
      opacity: palette.dustOpacity,
      depthWrite: false,
    });
    this.dustPoints = new THREE.Points(dustGeo, this.dustMat);
    this.scene.add(this.dustPoints);

    // Initial base slab
    this.resetWorld(false);

    // Resize & visibility listeners
    this.resize();
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.container);
    }
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    // Start render loop
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private buildPlinth(): void {
    const palette = THEME_PALETTES[this.theme];
    const specs = [
      { w: 4.5, h: 0.52, y: -0.9, cIdx: 1 },
      { w: 3.65, h: 0.36, y: -0.46, cIdx: 0 },
    ];
    for (const s of specs) {
      const geo = new THREE.BoxGeometry(s.w, s.h, s.w);
      const mat = this.createSurfaceMaterial(palette.plinthColors[s.cIdx], true);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.receiveShadow = true;
      mesh.castShadow = this.perfTier < 2;
      mesh.position.y = s.y;
      mesh.userData.plinthIdx = s.cIdx;

      const edgeGeo = new THREE.EdgesGeometry(geo);
      const edgeMat = new THREE.LineBasicMaterial({
        color: palette.plinthEdge,
        transparent: true,
        opacity: this.theme === 'studio' ? 0.24 : 0.28,
      });
      const edge = new THREE.LineSegments(edgeGeo, edgeMat);
      edge.position.y = s.y;
      edge.userData.plinthEdge = true;

      this.plinthGroup.add(mesh);
      this.plinthGroup.add(edge);
    }
  }

  private createSurfaceMaterial(colorHex: number, isPlinth = false): THREE.Material {
    if (this.perfTier >= 2) {
      return new THREE.MeshStandardMaterial({
        color: colorHex,
        roughness: isPlinth ? 0.78 : 0.42,
        metalness: this.theme === 'night' ? 0.2 : 0.04,
      });
    }
    return new THREE.MeshPhysicalMaterial({
      color: colorHex,
      roughness: isPlinth ? 0.72 : this.theme === 'night' ? 0.34 : 0.44,
      metalness: this.theme === 'night' ? 0.24 : 0.03,
      clearcoat: isPlinth ? 0.05 : this.theme === 'night' ? 0.45 : 0.22,
      clearcoatRoughness: 0.36,
      reflectivity: 0.55,
    });
  }

  private createBlock(
    x: number,
    y: number,
    z: number,
    width: number,
    depth: number,
    colorIndex: number,
    height = BLOCK_HEIGHT
  ): StackBlock {
    const palette = THEME_PALETTES[this.theme];
    const color = palette.blocks[colorIndex % palette.blocks.length];

    const geo = new THREE.BoxGeometry(width, height, depth);
    const mat = this.createSurfaceMaterial(color);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = this.perfTier < 2;
    mesh.receiveShadow = this.perfTier < 2;

    const edgeGeo = new THREE.EdgesGeometry(geo);
    const edgeMat = new THREE.LineBasicMaterial({
      color: palette.blockEdge,
      transparent: true,
      opacity: palette.blockEdgeOpacity,
    });
    const edge = new THREE.LineSegments(edgeGeo, edgeMat);

    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.add(mesh);
    group.add(edge);

    return { group, mesh, edge, x, z, y, width, depth, colorIndex };
  }

  private disposeBlockObject(obj: {
    group: THREE.Group;
    mesh: THREE.Mesh;
    edge: THREE.LineSegments;
  }): void {
    obj.group.removeFromParent();
    obj.mesh.geometry.dispose();
    if (Array.isArray(obj.mesh.material)) {
      obj.mesh.material.forEach((m) => m.dispose());
    } else {
      obj.mesh.material.dispose();
    }
    obj.edge.geometry.dispose();
    if (Array.isArray(obj.edge.material)) {
      obj.edge.material.forEach((m) => m.dispose());
    } else {
      obj.edge.material.dispose();
    }
  }

  private clearDynamicWorld(): void {
    for (const b of this.stack) {
      this.disposeBlockObject(b);
    }
    this.stack = [];

    if (this.activeBlock) {
      this.disposeBlockObject(this.activeBlock);
      this.activeBlock = null;
    }

    for (const fp of this.fallingPieces) {
      this.disposeBlockObject(fp);
    }
    this.fallingPieces = [];

    for (const r of this.pulseRings) {
      r.mesh.removeFromParent();
      r.mesh.geometry.dispose();
      r.mat.dispose();
    }
    this.pulseRings = [];

    for (const p of this.burstParticles) {
      p.mesh.removeFromParent();
      p.mat.dispose();
    }
    this.burstParticles = [];
  }

  private resetWorld(emitState = true): void {
    this.clearDynamicWorld();

    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.perfectTick = 0;
    this.expandedTick = 0;
    this.isNewBest = false;
    this.areaRatio = 1;
    this.colorCursor = 0;
    this.activeAxis = 'x';
    this.slideDir = 1;
    this.slidePos = 0;
    this.orbitYaw = 0;
    this.targetOrbitYaw = 0;
    this.microShakeY = 0;
    this.microShakeVel = 0;

    // 稳固基座方碑（不计分，作为第 0 层）
    const baseHeight = 0.56;
    const base = this.createBlock(0, 0, 0, INITIAL_SIZE, INITIAL_SIZE, 0, baseHeight);
    this.stack.push(base);
    this.towerGroup.add(base.group);

    this.lookTargetY = 0.55;
    this.targetLookY = 0.55;
    this.currentFrustum = BASE_FRUSTUM;
    this.targetFrustum = BASE_FRUSTUM;
    this.updateCameraProjection();

    if (emitState) {
      this.emitSnapshot();
    }
  }

  private emitSnapshot(): void {
    this.onStateChange({
      phase: this.phase,
      score: this.score,
      bestScore: this.bestScore,
      combo: this.combo,
      maxCombo: this.maxCombo,
      perfectTick: this.perfectTick,
      expandedTick: this.expandedTick,
      isNewBest: this.isNewBest,
      areaRatio: this.areaRatio,
    });
  }

  private spawnActiveBlock(): void {
    const prev = this.stack[this.stack.length - 1];
    this.colorCursor += 1;
    const nextY = prev.y + BLOCK_HEIGHT;
    this.activeAxis = this.score % 2 === 0 ? 'x' : 'z';
    this.slideDir = this.score % 4 < 2 ? 1 : -1;
    this.slidePos = -this.slideDir * BASE_SLIDE_RANGE;

    const startX = this.activeAxis === 'x' ? this.slidePos : prev.x;
    const startZ = this.activeAxis === 'z' ? this.slidePos : prev.z;

    const block = this.createBlock(
      startX,
      nextY,
      startZ,
      prev.width,
      prev.depth,
      this.colorCursor
    );
    this.activeBlock = block;
    this.towerGroup.add(block.group);
  }

  private spawnFallingSlice(
    x: number,
    y: number,
    z: number,
    width: number,
    depth: number,
    colorIndex: number,
    axis: SlideAxis,
    sign: number
  ): void {
    const slice = this.createBlock(x, y, z, width, depth, colorIndex);
    this.fxGroup.add(slice.group);

    const driftSpeed = 1.0 + Math.random() * 0.9;
    this.fallingPieces.push({
      group: slice.group,
      mesh: slice.mesh,
      edge: slice.edge,
      vx: axis === 'x' ? sign * driftSpeed : (Math.random() - 0.5) * 0.35,
      vz: axis === 'z' ? sign * driftSpeed : (Math.random() - 0.5) * 0.35,
      vy: 0.9,
      rx: axis === 'z' ? sign * (1.8 + Math.random() * 1.4) : (Math.random() - 0.5) * 0.6,
      rz: axis === 'x' ? -sign * (1.8 + Math.random() * 1.4) : (Math.random() - 0.5) * 0.6,
      age: 0,
      maxAge: 1.75,
    });
  }

  private spawnPerfectRing(
    x: number,
    y: number,
    z: number,
    width: number,
    depth: number,
    expanded: boolean
  ): void {
    const palette = THEME_PALETTES[this.theme];
    const hw = width / 2;
    const hd = depth / 2;
    const pts = [
      new THREE.Vector3(-hw, 0, -hd),
      new THREE.Vector3(hw, 0, -hd),
      new THREE.Vector3(hw, 0, -hd),
      new THREE.Vector3(hw, 0, hd),
      new THREE.Vector3(hw, 0, hd),
      new THREE.Vector3(-hw, 0, hd),
      new THREE.Vector3(-hw, 0, hd),
      new THREE.Vector3(-hw, 0, -hd),
    ];
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({
      color: expanded ? (this.theme === 'studio' ? 0x0f766e : 0x7dd3fc) : palette.ringColor,
      transparent: true,
      opacity: expanded ? 0.92 : 0.72,
    });
    const line = new THREE.LineSegments(geo, mat);
    line.position.set(x, y - BLOCK_HEIGHT / 2 + 0.015, z);
    this.fxGroup.add(line);

    this.pulseRings.push({
      mesh: line,
      mat,
      age: 0,
      duration: expanded ? 0.68 : 0.48,
      startScale: 1.0,
      endScale: expanded ? 1.42 : 1.28,
    });
  }

  private spawnPerfectParticles(x: number, y: number, z: number, width: number, depth: number): void {
    const palette = THEME_PALETTES[this.theme];
    const count = this.perfTier >= 2 ? 8 : this.perfTier === 1 ? 12 : 18;
    const color = this.theme === 'studio' ? 0x4b5563 : 0xe6d5b8;

    for (let i = 0; i < count; i += 1) {
      const edgePick = i % 4;
      let px = x;
      let pz = z;
      let vx = 0;
      let vz = 0;
      if (edgePick === 0) {
        px += (Math.random() - 0.5) * width;
        pz += depth / 2;
        vz = 1.1 + Math.random() * 1.4;
      } else if (edgePick === 1) {
        px += (Math.random() - 0.5) * width;
        pz -= depth / 2;
        vz = -(1.1 + Math.random() * 1.4);
      } else if (edgePick === 2) {
        px += width / 2;
        pz += (Math.random() - 0.5) * depth;
        vx = 1.1 + Math.random() * 1.4;
      } else {
        px -= width / 2;
        pz += (Math.random() - 0.5) * depth;
        vx = -(1.1 + Math.random() * 1.4);
      }

      const mat = new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? palette.ringColor : color,
        transparent: true,
        opacity: 0.78,
      });
      const mesh = new THREE.Mesh(this.sharedParticleGeo, mat);
      mesh.position.set(px, y - BLOCK_HEIGHT / 2 + 0.04, pz);
      this.fxGroup.add(mesh);

      this.burstParticles.push({
        mesh,
        mat,
        vx,
        vy: 1.2 + Math.random() * 1.6,
        vz,
        age: 0,
        maxAge: 0.45 + Math.random() * 0.25,
      });
    }
  }

  public start(): void {
    if (this.disposed) return;
    this.resetWorld(false);
    this.phase = 'playing';
    this.spawnActiveBlock();
    this.targetLookY = 0.9;
    this.targetFrustum = BASE_FRUSTUM;
    this.emitSnapshot();
  }

  public restart(): void {
    this.start();
  }

  public drop(): void {
    if (this.disposed || this.phase !== 'playing' || !this.activeBlock) return;

    const current = this.activeBlock;
    const prev = this.stack[this.stack.length - 1];
    const axis = this.activeAxis;

    const delta = axis === 'x' ? current.x - prev.x : current.z - prev.z;
    const absDelta = Math.abs(delta);
    const prevSize = axis === 'x' ? prev.width : prev.depth;
    const overlap = prevSize - absDelta;

    // 1. 完全未重叠 -> 游戏结束
    if (overlap <= MIN_OVERLAP) {
      const sign = delta >= 0 ? 1 : -1;
      this.spawnFallingSlice(
        current.x,
        current.y,
        current.z,
        current.width,
        current.depth,
        current.colorIndex,
        axis,
        sign
      );
      this.disposeBlockObject(current);
      this.activeBlock = null;
      this.finishGame();
      return;
    }

    // 2. 精准吸附（Perfect）判定
    let newX = prev.x;
    let newZ = prev.z;
    let newWidth = prev.width;
    let newDepth = prev.depth;
    let isPerfect = false;
    let expanded = false;

    if (absDelta <= PERFECT_TOLERANCE) {
      isPerfect = true;
      this.combo += 1;
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;
      this.perfectTick += 1;

      // 连续 4 次 Perfect -> 轻微共振延展（不超过初始尺寸）
      if (this.combo % EXPAND_COMBO_STEP === 0) {
        if (axis === 'x' && newWidth < INITIAL_SIZE) {
          newWidth = Math.min(INITIAL_SIZE, newWidth + EXPAND_AMOUNT);
          expanded = true;
        } else if (axis === 'z' && newDepth < INITIAL_SIZE) {
          newDepth = Math.min(INITIAL_SIZE, newDepth + EXPAND_AMOUNT);
          expanded = true;
        }
        if (expanded) this.expandedTick += 1;
      }

      this.microShakeVel = -1.15;
      this.spawnPerfectRing(newX, current.y, newZ, newWidth, newDepth, expanded);
      this.spawnPerfectParticles(newX, current.y, newZ, newWidth, newDepth);

      if (expanded) {
        this.onSound?.expand();
      } else {
        this.onSound?.perfect(this.combo);
      }
    } else {
      // 3. 普通切落
      this.combo = 0;
      const cutSize = prevSize - overlap;
      const sign = delta >= 0 ? 1 : -1;

      if (axis === 'x') {
        newWidth = overlap;
        newX = prev.x + delta / 2;
        const cutX = newX + sign * (overlap / 2 + cutSize / 2);
        this.spawnFallingSlice(
          cutX,
          current.y,
          current.z,
          cutSize,
          prev.depth,
          current.colorIndex,
          'x',
          sign
        );
      } else {
        newDepth = overlap;
        newZ = prev.z + delta / 2;
        const cutZ = newZ + sign * (overlap / 2 + cutSize / 2);
        this.spawnFallingSlice(
          current.x,
          current.y,
          cutZ,
          prev.width,
          cutSize,
          current.colorIndex,
          'z',
          sign
        );
      }

      this.microShakeVel = -0.65;
    }

    // 替换当前层块为精准尺寸的静态层块
    const layerY = current.y;
    const layerColorIndex = current.colorIndex;
    this.disposeBlockObject(current);
    this.activeBlock = null;

    const placed = this.createBlock(newX, layerY, newZ, newWidth, newDepth, layerColorIndex);
    this.stack.push(placed);
    this.towerGroup.add(placed.group);

    // 分数与最佳纪录
    this.score += 1;
    this.areaRatio = (newWidth * newDepth) / (INITIAL_SIZE * INITIAL_SIZE);
    if (!isPerfect) {
      this.onSound?.drop(this.areaRatio);
    }

    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      this.isNewBest = true;
    }

    // 抬升相机目标与主光阴影边界（确保高层阴影不被裁切）
    this.targetLookY = Math.max(0.9, layerY - 0.15);

    this.spawnActiveBlock();
    this.emitSnapshot();
  }

  private finishGame(): void {
    this.phase = 'gameover';
    this.combo = 0;

    // 优雅拉远镜头展示整座雕塑全貌
    const topY = this.stack[this.stack.length - 1]?.y ?? 0;
    const towerHeight = topY + 1.4;
    this.targetLookY = Math.max(0.6, topY * 0.48);
    this.targetFrustum = Math.max(BASE_FRUSTUM * 1.08, towerHeight * 1.28 + 3.2);

    this.onSound?.gameOver();
    this.emitSnapshot();
  }

  public rotateInspect(deltaX: number): void {
    if (this.phase === 'gameover' || this.phase === 'idle') {
      this.targetOrbitYaw -= deltaX * 0.0085;
    }
  }

  public setTheme(nextTheme: StudioTheme): void {
    if (this.theme === nextTheme || this.disposed) return;
    this.theme = nextTheme;
    const palette = THEME_PALETTES[nextTheme];

    this.scene.background = new THREE.Color(palette.bg);
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.setHex(palette.fog);
    }
    this.renderer.toneMappingExposure = nextTheme === 'studio' ? 1.02 : 1.12;

    this.hemiLight.color.setHex(palette.hemiSky);
    this.hemiLight.groundColor.setHex(palette.hemiGround);
    this.hemiLight.intensity = palette.hemiIntensity;
    this.keyLight.color.setHex(palette.keyColor);
    this.keyLight.intensity = palette.keyIntensity;
    this.fillLight.color.setHex(palette.fillColor);
    this.fillLight.intensity = palette.fillIntensity;
    this.rimLight.color.setHex(palette.rimColor);
    this.rimLight.intensity = palette.rimIntensity;

    const groundMat = this.shadowGround.material as THREE.ShadowMaterial;
    groundMat.opacity = palette.shadowOpacity;

    this.dustMat.color.setHex(palette.dustColor);
    this.dustMat.opacity = palette.dustOpacity;

    // 更新底座材质
    this.plinthGroup.children.forEach((child) => {
      if (child instanceof THREE.Mesh && typeof child.userData.plinthIdx === 'number') {
        const oldMat = child.material;
        child.material = this.createSurfaceMaterial(
          palette.plinthColors[child.userData.plinthIdx],
          true
        );
        if (oldMat instanceof THREE.Material) oldMat.dispose();
      } else if (child instanceof THREE.LineSegments && child.userData.plinthEdge) {
        const mat = child.material as THREE.LineBasicMaterial;
        mat.color.setHex(palette.plinthEdge);
        mat.opacity = nextTheme === 'studio' ? 0.24 : 0.28;
      }
    });

    // 更新已堆叠与滑行中方块材质
    const updateBlockTheme = (b: StackBlock) => {
      const oldMat = b.mesh.material;
      const color = palette.blocks[b.colorIndex % palette.blocks.length];
      b.mesh.material = this.createSurfaceMaterial(color);
      if (oldMat instanceof THREE.Material) oldMat.dispose();
      const edgeMat = b.edge.material as THREE.LineBasicMaterial;
      edgeMat.color.setHex(palette.blockEdge);
      edgeMat.opacity = palette.blockEdgeOpacity;
    };

    for (const b of this.stack) updateBlockTheme(b);
    if (this.activeBlock) updateBlockTheme(this.activeBlock);
  }

  public setPerfTier(tier: PerfTier): void {
    if (this.perfTier === tier || this.disposed) return;
    this.perfTier = tier;
    this.renderer.shadowMap.enabled = tier < 2;
    this.keyLight.castShadow = tier < 2;
    const dprCap = tier === 0 ? 2 : tier === 1 ? 1.25 : 1;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
    this.resize();
  }

  public resize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    const dprCap = this.perfTier === 0 ? 2 : this.perfTier === 1 ? 1.25 : 1;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
    this.renderer.setSize(width, height, false);
    this.updateCameraProjection();
  }

  private updateCameraProjection(): void {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    const aspect = width / height;
    // 窄屏自动略微放大视锥，确保 3D 方碑左右滑动轨迹不被裁切
    const aspectBoost = aspect < 0.85 ? 1.22 : 1.0;
    const frustum = this.currentFrustum * aspectBoost;
    this.camera.left = (-frustum * aspect) / 2;
    this.camera.right = (frustum * aspect) / 2;
    this.camera.top = frustum / 2;
    this.camera.bottom = -frustum / 2;
    this.camera.updateProjectionMatrix();
  }

  private handleVisibilityChange = (): void => {
    this.pausedForHidden = document.hidden;
    if (!document.hidden) {
      this.lastTs = performance.now();
    }
  };

  private loop = (ts: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);
    if (this.pausedForHidden) return;

    const rawDt = (ts - this.lastTs) / 1000;
    this.lastTs = ts;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    this.elapsedTime += dt;

    // 1. 滑行方块运动
    if (this.phase === 'playing' && this.activeBlock) {
      const speed = Math.min(MAX_SPEED, BASE_SPEED + this.score * 0.088);
      this.slidePos += this.slideDir * speed * dt;
      if (this.slidePos > BASE_SLIDE_RANGE) {
        this.slidePos = BASE_SLIDE_RANGE;
        this.slideDir = -1;
      } else if (this.slidePos < -BASE_SLIDE_RANGE) {
        this.slidePos = -BASE_SLIDE_RANGE;
        this.slideDir = 1;
      }

      if (this.activeAxis === 'x') {
        this.activeBlock.x = this.slidePos;
        this.activeBlock.group.position.x = this.slidePos;
      } else {
        this.activeBlock.z = this.slidePos;
        this.activeBlock.group.position.z = this.slidePos;
      }
    }

    // 2. 待机/结束态极克制的慢速呼吸与旋转
    if (this.phase === 'idle') {
      this.targetOrbitYaw = Math.sin(this.elapsedTime * 0.28) * 0.14;
    } else if (this.phase === 'gameover') {
      this.targetOrbitYaw += dt * 0.16;
    }

    // 3. 切落碎片物理
    for (let i = this.fallingPieces.length - 1; i >= 0; i -= 1) {
      const fp = this.fallingPieces[i];
      fp.age += dt;
      fp.vy += GRAVITY * dt;
      fp.group.position.x += fp.vx * dt;
      fp.group.position.y += fp.vy * dt;
      fp.group.position.z += fp.vz * dt;
      fp.group.rotation.x += fp.rx * dt;
      fp.group.rotation.z += fp.rz * dt;

      if (fp.age > fp.maxAge * 0.6) {
        const fade = Math.max(0, 1 - (fp.age - fp.maxAge * 0.6) / (fp.maxAge * 0.4));
        const mat = fp.mesh.material as THREE.Material;
        mat.transparent = true;
        mat.opacity = fade;
        const edgeMat = fp.edge.material as THREE.LineBasicMaterial;
        edgeMat.opacity = fade * 0.22;
      }

      if (fp.age >= fp.maxAge || fp.group.position.y < this.lookTargetY - 18) {
        this.disposeBlockObject(fp);
        this.fallingPieces.splice(i, 1);
      }
    }

    // 4. Perfect 扩散光环
    for (let i = this.pulseRings.length - 1; i >= 0; i -= 1) {
      const r = this.pulseRings[i];
      r.age += dt;
      const t = Math.min(1, r.age / r.duration);
      const easeOut = 1 - Math.pow(1 - t, 3);
      const s = r.startScale + (r.endScale - r.startScale) * easeOut;
      r.mesh.scale.set(s, 1, s);
      r.mat.opacity = (1 - t) * 0.85;
      if (t >= 1) {
        r.mesh.removeFromParent();
        r.mesh.geometry.dispose();
        r.mat.dispose();
        this.pulseRings.splice(i, 1);
      }
    }

    // 5. Perfect 微尘粒子爆发
    for (let i = this.burstParticles.length - 1; i >= 0; i -= 1) {
      const p = this.burstParticles[i];
      p.age += dt;
      const t = Math.min(1, p.age / p.maxAge);
      p.vy -= 5.8 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const s = 1 - t * 0.65;
      p.mesh.scale.setScalar(s);
      p.mat.opacity = (1 - t) * 0.8;
      if (t >= 1) {
        p.mesh.removeFromParent();
        p.mat.dispose();
        this.burstParticles.splice(i, 1);
      }
    }

    // 6. 极轻微阻尼回弹
    const springK = 160;
    const damp = 14;
    const acc = -springK * this.microShakeY - damp * this.microShakeVel;
    this.microShakeVel += acc * dt;
    this.microShakeY += this.microShakeVel * dt;

    // 7. 柔和相机追踪与主光跟随（保证高层阴影完整）
    const smooth = 1 - Math.exp(-5.4 * dt);
    this.lookTargetY += (this.targetLookY - this.lookTargetY) * smooth;
    this.orbitYaw += (this.targetOrbitYaw - this.orbitYaw) * smooth;
    if (Math.abs(this.targetFrustum - this.currentFrustum) > 0.005) {
      this.currentFrustum += (this.targetFrustum - this.currentFrustum) * (1 - Math.exp(-3.6 * dt));
      this.updateCameraProjection();
    }

    const rotatedOffset = CAMERA_OFFSET.clone().applyAxisAngle(
      new THREE.Vector3(0, 1, 0),
      this.orbitYaw
    );
    this.camera.position.set(
      rotatedOffset.x,
      this.lookTargetY + rotatedOffset.y + this.microShakeY,
      rotatedOffset.z
    );
    this.camera.lookAt(0, this.lookTargetY + this.microShakeY * 0.5, 0);

    // 关键：同步抬升主光与 target，防止叠到 15 层以上阴影被裁切
    this.keyLight.position.set(8, this.lookTargetY + 16, 6);
    this.keyLight.target.position.set(0, this.lookTargetY, 0);
    this.keyLight.target.updateMatrixWorld();

    // 尘埃轻微漂浮跟随镜头高度
    this.dustPoints.position.y = this.lookTargetY * 0.85 + Math.sin(this.elapsedTime * 0.3) * 0.3;
    this.dustPoints.rotation.y = this.elapsedTime * 0.025;

    this.renderer.render(this.scene, this.camera);
  };

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.resizeObserver?.disconnect();

    this.clearDynamicWorld();
    this.sharedParticleGeo.dispose();

    this.plinthGroup.children.forEach((child) => {
      if (child instanceof THREE.Mesh || child instanceof THREE.LineSegments) {
        child.geometry.dispose();
        if (Array.isArray(child.material)) {
          child.material.forEach((m) => m.dispose());
        } else {
          child.material.dispose();
        }
      }
    });

    this.shadowGround.geometry.dispose();
    if (this.shadowGround.material instanceof THREE.Material) {
      this.shadowGround.material.dispose();
    }

    this.dustPoints.geometry.dispose();
    this.dustMat.dispose();
    this.dustTexture?.dispose();

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
