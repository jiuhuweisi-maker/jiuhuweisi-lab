import { THREE, OrbitControls, GLTFLoader } from './vendor/three-bundle.js'

const loadingEl = document.getElementById('loading')
const loadingTextEl = document.getElementById('loading-text')

function setLoadingError(message) {
  if (!loadingEl || !loadingTextEl) return
  loadingEl.classList.remove('hidden')
  loadingEl.classList.add('error')
  loadingEl.setAttribute('aria-hidden', 'false')
  loadingTextEl.textContent = message
}

function hideLoading() {
  if (!loadingEl) return
  loadingEl.classList.add('hidden')
  setTimeout(() => {
    if (loadingEl.classList.contains('hidden')) {
      loadingEl.setAttribute('aria-hidden', 'true')
    }
  }, 260)
}

function getDistScale() {
  const aspect = innerWidth / Math.max(1, innerHeight)
  return aspect < 0.72 ? 1.28 : 1
}

const scene = new THREE.Scene()
scene.background = new THREE.Color(0xcce7f8)
scene.fog = new THREE.Fog(0xd5ecfa, 9, 26)

const camera = new THREE.PerspectiveCamera(36, innerWidth / innerHeight, 0.1, 60)
camera.position.set(0, 1.38, 4.1 * getDistScale())

let renderer
try {
  renderer = new THREE.WebGLRenderer({ antialias: true })
} catch (err) {
  console.error('WebGL init failed:', err)
  setLoadingError('当前浏览器暂不支持 WebGL 3D 渲染')
  throw err
}

renderer.setSize(innerWidth, innerHeight)
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFSoftShadowMap
document.body.append(renderer.domElement)

const controls = new OrbitControls(camera, renderer.domElement)
controls.enableDamping = true
controls.target.set(0, 0.88, 0)
controls.minDistance = 1.8
controls.maxDistance = 8.5
controls.maxPolarAngle = Math.PI * 0.49
controls.update()

// 柔和冰蓝雪地光
const hemi = new THREE.HemisphereLight(0xf6fbff, 0x8fb8d8, 1.35)
scene.add(hemi)
const sun = new THREE.DirectionalLight(0xfffdf8, 1.4)
sun.position.set(3.2, 5.5, 4.2)
sun.castShadow = true
sun.shadow.mapSize.set(1024, 1024)
sun.shadow.camera.near = 1
sun.shadow.camera.far = 16
sun.shadow.camera.left = -4
sun.shadow.camera.right = 4
sun.shadow.camera.top = 4
sun.shadow.camera.bottom = -4
scene.add(sun)
const rim = new THREE.DirectionalLight(0x9be0ff, 0.85)
rim.position.set(-3.5, 2.5, -3.5)
scene.add(rim)

// 冰面圆台与雪地背景
const iceGeo = new THREE.CylinderGeometry(2.6, 2.8, 0.24, 48)
const iceMat = new THREE.MeshStandardMaterial({
  color: 0xe6f6ff,
  roughness: 0.22,
  metalness: 0.08
})
const ice = new THREE.Mesh(iceGeo, iceMat)
ice.position.y = -0.12
ice.receiveShadow = true
scene.add(ice)

const snowGround = new THREE.Mesh(
  new THREE.CircleGeometry(28, 48),
  new THREE.MeshStandardMaterial({ color: 0xeef7fc, roughness: 0.92 })
)
snowGround.rotation.x = -Math.PI / 2
snowGround.position.y = -0.23
snowGround.receiveShadow = true
scene.add(snowGround)

// 缓落雪花粒子
const snowCount = 260
const snowPos = new Float32Array(snowCount * 3)
for (let i = 0; i < snowCount; i++) {
  snowPos[i * 3] = (Math.random() - 0.5) * 14
  snowPos[i * 3 + 1] = Math.random() * 8
  snowPos[i * 3 + 2] = (Math.random() - 0.5) * 14
}
const snowGeo = new THREE.BufferGeometry()
snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3))
const snow = new THREE.Points(
  snowGeo,
  new THREE.PointsMaterial({ color: 0xffffff, size: 0.08, transparent: true, opacity: 0.82 })
)
scene.add(snow)

// 轻量预览挂件：小太刀 & 墨镜
function makeKatanaProp() {
  const g = new THREE.Group()
  const hilt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.025, 0.26, 10),
    new THREE.MeshStandardMaterial({ color: 0x1a1e2e, roughness: 0.6 })
  )
  hilt.position.y = -0.12
  const guard = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.065, 0.022, 12),
    new THREE.MeshStandardMaterial({ color: 0xffd262, metalness: 0.7, roughness: 0.3 })
  )
  const blade = new THREE.Mesh(
    new THREE.BoxGeometry(0.026, 0.92, 0.048),
    new THREE.MeshStandardMaterial({
      color: 0xdff9ff,
      emissive: 0x2df6ff,
      emissiveIntensity: 1.1,
      roughness: 0.15
    })
  )
  blade.position.y = 0.46
  g.add(hilt, guard, blade)
  g.rotation.set(0.15, 0.0, Math.PI * 0.32)
  g.position.set(-0.18, 0.08, 0.04)
  return g
}

function makeGlassesProp() {
  const g = new THREE.Group()
  const lensMat = new THREE.MeshStandardMaterial({ color: 0x101420, roughness: 0.15, metalness: 0.65 })
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x0b0e16, roughness: 0.4 })
  const l = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.11, 0.03), lensMat)
  l.position.x = -0.15
  const r = l.clone()
  r.position.x = 0.15
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.025, 0.028), frameMat)
  bridge.position.y = 0.015
  g.add(l, r, bridge)
  g.rotation.set(-Math.PI * 0.5, 0, 0)
  g.position.set(0, -0.16, 0.16)
  return g
}

let model = null
let mixer = null
let actions = {}
let activeAction = null
let katanaProp = null
let glassesProp = null
let bounceT = 0
let bubbleTimer = null
const bubbleEl = document.getElementById('bubble')
const anchorVec = new THREE.Vector3()

// 轻量 hey? 音效播放（纯相对路径，支持连点与静音降级）
const heyAudioUrl = new URL('./hey.mp3', import.meta.url).href
const audioState = { loaded: false, decoded: false, playCount: 0 }
window.__PREVIEW_AUDIO__ = audioState
let audioCtx = null
let audioRawBytes = null
let audioBuffer = null
let audioLoadPromise = null

function fetchHeyAudio() {
  if (audioLoadPromise) return audioLoadPromise
  audioLoadPromise = fetch(heyAudioUrl)
    .then(res => (res.ok ? res.arrayBuffer() : null))
    .then(buf => {
      if (!buf) return null
      audioRawBytes = buf
      audioState.loaded = true
      return buf
    })
    .catch(() => null)
  return audioLoadPromise
}

// 预加载，避免第一次点击延迟
fetchHeyAudio()

function fallbackPlayHeyAudio() {
  try {
    const a = new Audio(heyAudioUrl)
    a.volume = 0.9
    a.play().catch(() => {})
  } catch {}
}

async function playHeySound() {
  audioState.playCount += 1
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) {
      fallbackPlayHeyAudio()
      return
    }
    if (!audioCtx) audioCtx = new AudioCtx()
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {})
    }
    if (!audioBuffer) {
      const bytes = audioRawBytes || (await fetchHeyAudio())
      if (!bytes) {
        fallbackPlayHeyAudio()
        return
      }
      audioBuffer = await audioCtx.decodeAudioData(bytes.slice(0))
      audioState.decoded = true
    }
    const src = audioCtx.createBufferSource()
    src.buffer = audioBuffer
    src.connect(audioCtx.destination)
    src.start(0)
  } catch {
    fallbackPlayHeyAudio()
  }
}

function playHey() {
  bounceT = 1.0
  bubbleEl.classList.add('show')
  playHeySound()
  clearTimeout(bubbleTimer)
  bubbleTimer = setTimeout(() => bubbleEl.classList.remove('show'), 1400)
}

function setAction(name) {
  if (!actions[name] || activeAction === actions[name]) return
  const next = actions[name]
  next.reset().fadeIn(0.2).play()
  if (activeAction) activeAction.fadeOut(0.2)
  activeAction = next
  document.getElementById('btn-idle').setAttribute('aria-pressed', String(name === 'idle'))
  document.getElementById('btn-waddle').setAttribute('aria-pressed', String(name === 'waddle'))
}

function setView(view) {
  const s = getDistScale()
  if (view === 'front') {
    camera.position.set(0, 1.28, 4.65 * s)
  } else if (view === 'side') {
    camera.position.set(4.4 * s, 1.28, 0.15)
  } else if (view === 'back') {
    camera.position.set(0, 1.32, -4.65 * s)
  }
  controls.target.set(0, 0.96, 0)
  controls.update()
}

const modelUrl = new URL('./minato-penguin.glb', import.meta.url).href
const loader = new GLTFLoader()
loader.load(
  modelUrl,
  gltf => {
    model = gltf.scene
    model.traverse(obj => {
      if (obj.isMesh) {
        obj.castShadow = !obj.name.endsWith('Outline')
        obj.receiveShadow = false
        if (obj.material?.name === 'PenguinFaceMat') {
          obj.material.transparent = true
          obj.material.alphaTest = 0.08
          obj.material.depthWrite = true
        }
      }
    })
    scene.add(model)

    const skKatana = model.getObjectByName('SOCKET_Katana')
    const skGlasses = model.getObjectByName('SOCKET_Glasses')
    katanaProp = makeKatanaProp()
    glassesProp = makeGlassesProp()
    glassesProp.visible = false
    if (skKatana) skKatana.add(katanaProp)
    if (skGlasses) skGlasses.add(glassesProp)

    mixer = new THREE.AnimationMixer(model)
    for (const clip of gltf.animations) {
      actions[clip.name] = mixer.clipAction(clip)
    }
    if (actions.idle) {
      activeAction = actions.idle
      activeAction.play()
    }

    hideLoading()

    window.__PREVIEW_READY__ = {
      actions: Object.keys(actions),
      sockets: ['SOCKET_Katana', 'SOCKET_Chest', 'SOCKET_Glasses'].filter(n => !!model.getObjectByName(n))
    }
  },
  xhr => {
    if (loadingTextEl && xhr.lengthComputable && xhr.total > 0) {
      const pct = Math.min(99, Math.round((xhr.loaded / xhr.total) * 100))
      loadingTextEl.textContent = `正在加载 3D 凑企鹅… ${pct}%`
    }
  },
  err => {
    console.error('Failed to load penguin model:', err)
    setLoadingError('模型加载失败，请刷新页面重试')
  }
)

// UI 按钮绑定
document.getElementById('btn-idle').onclick = () => setAction('idle')
document.getElementById('btn-waddle').onclick = () => setAction('waddle')
document.getElementById('btn-katana').onclick = e => {
  if (!katanaProp) return
  katanaProp.visible = !katanaProp.visible
  e.currentTarget.setAttribute('aria-pressed', String(katanaProp.visible))
}
document.getElementById('btn-glasses').onclick = e => {
  if (!glassesProp) return
  glassesProp.visible = !glassesProp.visible
  e.currentTarget.setAttribute('aria-pressed', String(glassesProp.visible))
}
document.getElementById('v-front').onclick = () => setView('front')
document.getElementById('v-side').onclick = () => setView('side')
document.getElementById('v-back').onclick = () => setView('back')
document.getElementById('v-hey').onclick = () => playHey()

// Raycaster 点击企鹅弹 hey?（兼容桌面鼠标与手机触控）
const raycaster = new THREE.Raycaster()
const pointer = new THREE.Vector2()
const activePointers = new Set()
let primaryPointerId = null
let multiTouchInvolved = false
let downPos = { x: 0, y: 0 }

renderer.domElement.addEventListener('pointerdown', e => {
  activePointers.add(e.pointerId)
  if (activePointers.size > 1) {
    multiTouchInvolved = true
    return
  }
  primaryPointerId = e.pointerId
  multiTouchInvolved = false
  downPos = { x: e.clientX, y: e.clientY }
})

renderer.domElement.addEventListener('pointercancel', e => {
  activePointers.delete(e.pointerId)
  if (e.pointerId === primaryPointerId) {
    primaryPointerId = null
  }
  if (activePointers.size === 0) {
    multiTouchInvolved = false
  }
})

renderer.domElement.addEventListener('pointerup', e => {
  activePointers.delete(e.pointerId)
  const isTapCandidate =
    !multiTouchInvolved &&
    primaryPointerId === e.pointerId &&
    activePointers.size === 0

  if (e.pointerId === primaryPointerId) {
    primaryPointerId = null
  }
  if (activePointers.size === 0) {
    multiTouchInvolved = false
  }
  if (!isTapCandidate || !model) return

  const tol = e.pointerType === 'touch' ? 14 : 6
  if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > tol) return

  const rect = renderer.domElement.getBoundingClientRect()
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
  raycaster.setFromCamera(pointer, camera)
  const hits = raycaster.intersectObject(model, true)
  if (hits.length > 0) playHey()
})

window.__PREVIEW__ = {
  setView,
  setAction,
  toggleKatana(v) {
    if (katanaProp) {
      katanaProp.visible = v
      document.getElementById('btn-katana').setAttribute('aria-pressed', String(v))
    }
  },
  toggleGlasses(v) {
    if (glassesProp) {
      glassesProp.visible = v
      document.getElementById('btn-glasses').setAttribute('aria-pressed', String(v))
    }
  },
  triggerHey() { playHey() },
  getCameraPosition() {
    return { x: camera.position.x, y: camera.position.y, z: camera.position.z }
  },
  getModelScreenPoint(yOffset = 0.9) {
    if (!model) return null
    const p = new THREE.Vector3(0, yOffset + model.position.y, 0).project(camera)
    return {
      x: (p.x * 0.5 + 0.5) * innerWidth,
      y: (-p.y * 0.5 + 0.5) * innerHeight
    }
  }
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(innerWidth, innerHeight)
})

const clock = new THREE.Clock()
function animate() {
  requestAnimationFrame(animate)
  const dt = Math.min(0.05, clock.getDelta())
  if (mixer) mixer.update(dt)

  // Q 弹跳跃反馈
  if (model) {
    if (bounceT > 0) {
      bounceT = Math.max(0, bounceT - dt * 3.2)
      const s = Math.sin(bounceT * Math.PI)
      model.position.y = s * 0.24
      model.scale.set(1 + s * 0.08, 1 - s * 0.06, 1 + s * 0.08)
    } else {
      model.position.y = 0
      model.scale.set(1, 1, 1)
    }
    anchorVec.set(0, 1.85 + model.position.y, 0).project(camera)
    const rawX = (anchorVec.x * 0.5 + 0.5) * innerWidth
    const rawY = (-anchorVec.y * 0.5 + 0.5) * innerHeight
    const clampedX = Math.max(64, Math.min(innerWidth - 64, rawX))
    const clampedY = Math.max(72, Math.min(innerHeight - 64, rawY))
    bubbleEl.style.left = `${clampedX}px`
    bubbleEl.style.top = `${clampedY}px`
  }

  // 雪花飘落
  const posAttr = snowGeo.attributes.position
  for (let i = 0; i < snowCount; i++) {
    let y = posAttr.getY(i) - dt * (0.45 + (i % 5) * 0.08)
    let x = posAttr.getX(i) + Math.sin(clock.elapsedTime + i) * dt * 0.15
    if (y < 0) y = 8
    posAttr.setXY(i, x, y)
  }
  posAttr.needsUpdate = true

  controls.update()
  renderer.render(scene, camera)
}
animate()
