import * as THREE from 'three';
import * as xb from 'xrblocks';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CELESTIAL_DATA, CELESTIAL_MAP } from '../data/celestialData';
import {
  clampSphericalCamera,
  computeBlinkScaleY,
  computeCircularOrbitPos,
  computeFocusDistance,
  computeKeplerSpeedFactor,
  computeMeteorOrbitPos,
  computeSquashStretch,
  dampValue,
  pickCanvasHitId,
} from '../game/gameLogic';
import {
  buildSolarSystemWorld,
  type CelestialSceneRefs,
} from './celestialBuilders';

interface ConfettiSlot {
  mesh: THREE.Mesh;
  active: boolean;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface ShootingStarSlot {
  group: THREE.Group;
  headSprite: THREE.Sprite;
  tailMesh: THREE.Mesh;
  tailMat: THREE.MeshBasicMaterial;
  vel: THREE.Vector3;
  active: boolean;
  life: number;
  maxLife: number;
}

interface BounceAnimState {
  id: string;
  timer: number;
  duration: number;
}

const CONFETTI_POOL_SIZE = 44;
const SHOOTING_STAR_POOL_SIZE = 3;

export class SolarSystemScene extends xb.Script {
  public onCelestialTap: ((id: string) => void) | null = null;
  public onInteractionStart: (() => void) | null = null;

  private worldRoot = new THREE.Group();
  private refs: CelestialSceneRefs | null = null;
  private pmremEnv: THREE.WebGLRenderTarget | null = null;
  private cameraFillLight: THREE.DirectionalLight | null = null;

  private inXRSession = false;
  private isTitleMode = true;

  private targetLookAt = new THREE.Vector3(0, 0, 0);
  private currentLookAt = new THREE.Vector3(0, 0, 0);
  private targetAzimuth = 0.35;
  private currentAzimuth = 0.35;
  private targetPolar = 1.02;
  private currentPolar = 1.02;
  private targetDistance = 44;
  private currentDistance = 44;
  private focusedId: string | null = null;

  private activeBounce: BounceAnimState | null = null;

  // UFO wandering state
  private ufoTargetPos = new THREE.Vector3(-22, 7, 18);
  private ufoTimer = 0;
  private ufoNextHopDelay = 8.5;

  // Meteor orbital state & pre-allocated scratch vectors
  private meteorAngle = 0.6;
  private meteorPosNow = new THREE.Vector3();
  private meteorPosAhead = new THREE.Vector3();
  private meteorVelDir = new THREE.Vector3();
  private meteorTailTarget = new THREE.Vector3();
  private cometAwayDir = new THREE.Vector3();
  private cometTargetLook = new THREE.Vector3();
  private worldPosScratch = new THREE.Vector3();

  // Object pools (no runtime GC spikes)
  private confettiPool: ConfettiSlot[] = [];
  private shootingStarPool: ShootingStarSlot[] = [];
  private shootingTimer = 1.5;
  private elapsedTime = 0;

  // Pointer & pinch tracking
  private isDragging = false;
  private dragStart = { x: 0, y: 0 };
  private prevPointer = { x: 0, y: 0 };
  private pinchStartDist = 0;
  private pinchStartZoom = 54;
  private lastTouchInputTime = 0;
  private lastTapTimestamp = 0;
  private raycaster = new THREE.Raycaster();
  private pointerNDC = new THREE.Vector2();

  // XR Spatial Quick Card
  private xrCard: xb.UICard | null = null;

  // Bound event listeners for cleanup
  private boundMouseDown = (e: MouseEvent): void => this.onMouseDown(e);
  private boundMouseMove = (e: MouseEvent): void => this.onMouseMove(e);
  private boundMouseUp = (e: MouseEvent): void => this.onMouseUp(e);
  private boundWheel = (e: WheelEvent): void => this.onWheel(e);
  private boundTouchStart = (e: TouchEvent): void => this.onTouchStart(e);
  private boundTouchMove = (e: TouchEvent): void => this.onTouchMove(e);
  private boundTouchEnd = (e: TouchEvent): void => this.onTouchEnd(e);
  private boundResize = (): void => this.onWindowResize();

  public init(): void {
    const renderer = xb.core.renderer as THREE.WebGLRenderer;
    const scene = xb.core.scene;
    const camera = xb.core.camera;

    const isSoftwareGl = this.detectSoftwareWebGL(renderer);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );

    // Rich studio clay reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    this.pmremEnv = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = this.pmremEnv.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    scene.fog = new THREE.FogExp2(0x0c0724, 0.0009);

    // Studio stop-motion clay lights
    this.add(new THREE.AmbientLight(0xc8bfff, 0.4));
    this.add(new THREE.HemisphereLight(0xfff4e0, 0x261854, 0.42));

    const clayKeyLight = new THREE.DirectionalLight(0xfff6e5, 1.05);
    clayKeyLight.position.set(38, 52, 42);
    this.add(clayKeyLight);

    const clayRimLight = new THREE.DirectionalLight(0x6d5ce8, 0.34);
    clayRimLight.position.set(-42, -28, -36);
    this.add(clayRimLight);

    this.cameraFillLight = new THREE.DirectionalLight(0xffffff, 0.14);
    this.cameraFillLight.position.set(20, 30, 40);
    this.add(this.cameraFillLight);

    this.add(this.worldRoot);
    this.refs = buildSolarSystemWorld(this.worldRoot, isSoftwareGl);
    this.initPools();
    this.initXRSpatialCard();

    if (camera) {
      if (camera instanceof THREE.PerspectiveCamera) {
        camera.fov = 48;
      }
      camera.near = 0.1;
      camera.far = 1000;
      camera.updateProjectionMatrix();
    }

    if (renderer.domElement) {
      this.attachInputListeners(renderer.domElement);
    }
  }

  private detectSoftwareWebGL(renderer: THREE.WebGLRenderer): boolean {
    try {
      const gl = renderer.getContext();
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const gpuName = dbg
        ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL))
        : '';
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(
        gpuName
      );
    } catch {
      return false;
    }
  }

  private initPools(): void {
    const confettiGeom = new THREE.SphereGeometry(0.24, 12, 12);
    const colors = [0xffd166, 0xff6b9d, 0x4cc9f0, 0x7ae582, 0xc77dff];
    for (let i = 0; i < CONFETTI_POOL_SIZE; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: colors[i % colors.length],
        roughness: 0.7,
        metalness: 0.0,
      });
      const mesh = new THREE.Mesh(confettiGeom, mat);
      mesh.visible = false;
      this.worldRoot.add(mesh);
      this.confettiPool.push({
        mesh,
        active: false,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1.4,
      });
    }

    if (this.refs) {
      const tailGeom = new THREE.ConeGeometry(0.28, 4.2, 10, 1, false);
      tailGeom.rotateX(Math.PI / 2);
      tailGeom.translate(0, 0, 2.2);
      for (let i = 0; i < SHOOTING_STAR_POOL_SIZE; i++) {
        const group = new THREE.Group();
        group.visible = false;
        const headSprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.refs.clayStarTex,
            color: 0xffe66d,
            transparent: true,
            alphaTest: 0.2,
            opacity: 0.95,
          })
        );
        headSprite.scale.set(2.2, 2.2, 1);
        group.add(headSprite);

        const tailMat = new THREE.MeshBasicMaterial({
          color: 0xfdba74,
          transparent: true,
          opacity: 0.75,
        });
        const tailMesh = new THREE.Mesh(tailGeom, tailMat);
        group.add(tailMesh);
        this.worldRoot.add(group);
        this.shootingStarPool.push({
          group,
          headSprite,
          tailMesh,
          tailMat,
          vel: new THREE.Vector3(),
          active: false,
          life: 0,
          maxLife: 2.8,
        });
      }
    }
  }

  private initXRSpatialCard(): void {
    const title = new xb.UIText({
      text: 'Tata Surya Clay 3D',
      style: { fontSize: 22, fontWeight: 'bold', textAlign: 'center' },
    });
    const prevBtn = new xb.UIButton({
      label: 'Sebelumnya',
      icon: 'arrow_back',
      style: { flexGrow: 1 },
      onClick: () => {
        const idx = this.focusedId
          ? CELESTIAL_DATA.findIndex((c) => c.id === this.focusedId)
          : 0;
        const next =
          CELESTIAL_DATA[(idx - 1 + CELESTIAL_DATA.length) % CELESTIAL_DATA.length];
        this.onCelestialTap?.(next.id);
      },
    });
    const nextBtn = new xb.UIButton({
      label: 'Berikutnya',
      icon: 'arrow_forward',
      style: { flexGrow: 1 },
      onClick: () => {
        const idx = this.focusedId
          ? CELESTIAL_DATA.findIndex((c) => c.id === this.focusedId)
          : -1;
        const next = CELESTIAL_DATA[(idx + 1) % CELESTIAL_DATA.length];
        this.onCelestialTap?.(next.id);
      },
    });
    const bounceBtn = new xb.UIButton({
      label: 'Lompat!',
      icon: 'celebration',
      onClick: () => {
        this.triggerBounce(this.focusedId ?? 'earth');
      },
    });

    this.xrCard = new xb.UICard({
      size: { width: 0.62, height: 'auto' },
      manipulation: true,
      edge: true,
      style: { flexDirection: 'column', gap: 12, padding: 16 },
      children: [
        title,
        new xb.UIPanel({
          style: { width: '100%', flexDirection: 'row', gap: 10 },
          children: [prevBtn, nextBtn],
        }),
        bounceBtn,
        new xb.UIExitButton(),
      ],
    });
    this.xrCard.position.set(0, 1.38, -1.15);
    this.xrCard.visible = false;
    this.add(this.xrCard);
  }

  public onXRSessionStarted(): void {
    this.inXRSession = true;
    const xrScale = 0.032;
    this.worldRoot.scale.setScalar(xrScale);
    this.worldRoot.position.set(0, 1.05, -2.0);
    this.worldRoot.traverse((obj) => {
      if (obj instanceof THREE.Points && obj.material instanceof THREE.PointsMaterial) {
        obj.userData.origSize ??= obj.material.size;
        obj.material.size = (obj.userData.origSize as number) * xrScale;
      }
    });
    if (this.xrCard) this.xrCard.visible = true;
    xb.core.input?.addReticles();
  }

  public onSimulatorStarted(): void {
    this.onXRSessionStarted();
  }

  public onXRSessionEnded(): void {
    this.inXRSession = false;
    this.worldRoot.scale.setScalar(1);
    this.worldRoot.position.set(0, 0, 0);
    this.worldRoot.traverse((obj) => {
      if (obj instanceof THREE.Points && obj.material instanceof THREE.PointsMaterial && obj.userData.origSize) {
        obj.material.size = obj.userData.origSize as number;
      }
    });
    if (this.xrCard) this.xrCard.visible = false;
  }

  public onSelectStart(event: xb.SelectEvent): void {
    if (!this.inXRSession) return;
    const hitId = event.target?.userData?.celestialId as string | undefined;
    if (hitId) {
      this.onCelestialTap?.(hitId);
    }
  }

  public setTitleMode(titleMode: boolean): void {
    this.isTitleMode = titleMode;
  }

  public getFocusedId(): string | null {
    return this.focusedId;
  }

  public getWorldPositionForId(
    id: string,
    out = new THREE.Vector3()
  ): THREE.Vector3 | null {
    const grp = this.refs?.planetGroups[id];
    if (!grp) return null;
    grp.getWorldPosition(out);
    return out;
  }

  public focusCameraOn(id: string): void {
    const item = CELESTIAL_MAP.get(id);
    if (!item) return;
    this.focusedId = id;
    const isWide = window.innerWidth >= window.innerHeight;
    this.targetDistance = computeFocusDistance(item, isWide);
    const clamped = clampSphericalCamera(this.targetPolar, this.targetDistance);
    this.targetPolar = clamped.polar;
    this.targetDistance = clamped.distance;
  }

  public resetCameraOverview(): void {
    this.focusedId = null;
    this.targetLookAt.set(0, 0, 0);
    this.targetDistance = 54;
    this.targetPolar = 0.98;
    const clamped = clampSphericalCamera(this.targetPolar, this.targetDistance);
    this.targetPolar = clamped.polar;
    this.targetDistance = clamped.distance;
  }

  public adjustZoom(multiplier: number): void {
    this.targetDistance *= multiplier;
    const clamped = clampSphericalCamera(this.targetPolar, this.targetDistance);
    this.targetDistance = clamped.distance;
  }

  public triggerBounce(id: string, burstConfetti = true): void {
    this.activeBounce = {
      id,
      timer: 0,
      duration: 0.72,
    };
    const face = this.refs?.faceMap[id];
    if (face) {
      face.happyTimer = 1.3;
    }
    if (burstConfetti) {
      const pos = this.getWorldPositionForId(id, this.worldPosScratch);
      if (pos) {
        this.spawnCelebrationBurst(pos, 16);
      }
    }
  }

  public spawnCelebrationBurst(worldPos: THREE.Vector3, count = 28): void {
    // Convert worldPos to worldRoot local space so pools work in both normal and XR scale
    this.worldRoot.worldToLocal(this.worldPosScratch.copy(worldPos));
    let spawned = 0;
    for (let i = 0; i < this.confettiPool.length && spawned < count; i++) {
      const slot = this.confettiPool[i];
      if (slot.active) continue;
      slot.active = true;
      slot.life = 0;
      slot.maxLife = 1.2 + Math.random() * 0.45;
      slot.mesh.position.copy(this.worldPosScratch);
      slot.mesh.scale.setScalar(1);
      slot.mesh.visible = true;
      const angle = Math.random() * Math.PI * 2;
      const speed = 2.8 + Math.random() * 5.2;
      slot.vx = Math.cos(angle) * speed;
      slot.vy = 3.6 + Math.random() * 5.0;
      slot.vz = Math.sin(angle) * speed;
      spawned++;
    }
  }

  private spawnShootingStar(): void {
    const slot = this.shootingStarPool.find((s) => !s.active);
    if (!slot) return;
    slot.active = true;
    slot.life = 0;
    slot.group.position.set(
      (Math.random() - 0.5) * 110,
      26 + Math.random() * 18,
      (Math.random() - 0.5) * 110
    );
    slot.vel.set(
      (Math.random() - 0.5) * 14,
      -6 - Math.random() * 4.5,
      (Math.random() - 0.5) * 14
    );
    slot.tailMesh.lookAt(
      slot.group.position.x - slot.vel.x,
      slot.group.position.y - slot.vel.y,
      slot.group.position.z - slot.vel.z
    );
    slot.headSprite.material.opacity = 0.95;
    slot.tailMat.opacity = 0.75;
    slot.group.visible = true;
  }

  private pickRandomUfoDestination(): void {
    const dist = 11 + Math.random() * 34;
    const angle = Math.random() * Math.PI * 2;
    const height = (Math.random() - 0.35) * 12;
    this.ufoTargetPos.set(
      Math.cos(angle) * dist,
      height,
      Math.sin(angle) * dist
    );
  }

  public update(): void {
    if (!this.refs) return;
    const rawDt = xb.getDeltaTime();
    const dt = Math.min(rawDt > 0 ? rawDt : 0.016, 0.05);
    this.elapsedTime += dt;
    const elapsed = this.elapsedTime;
    const frameScale = dt * 60;

    // 1. Slow calm rotations
    this.refs.galaxyGroup.rotation.y += 0.00012 * frameScale;
    this.refs.asteroidBeltGroup.rotation.y += 0.00032 * frameScale;
    const asteroidHero = this.refs.celestialMeshes['asteroid'];
    if (asteroidHero) {
      asteroidHero.rotation.y += 0.0032 * frameScale;
    }

    // 2. Sun flares gentle spin & pulse
    if (this.refs.sunFlaresGroup && xb.core.camera) {
      this.refs.sunFlaresGroup.lookAt(xb.core.camera.position);
      this.refs.sunFlaresGroup.rotateZ(elapsed * 0.08);
      const sunPulse = 1 + Math.sin(elapsed * 2.2) * 0.035;
      this.refs.sunFlaresGroup.scale.setScalar(sunPulse);
    }

    // 3. Planet circular orbits & slow spin
    Object.keys(this.refs.orbitData).forEach((id) => {
      const od = this.refs!.orbitData[id];
      const grp = this.refs!.planetGroups[id];
      const mesh = this.refs!.celestialMeshes[id];
      if (!grp || !mesh) return;

      if (od.radius > 0) {
        od.angle += od.speed * frameScale;
        const pos = computeCircularOrbitPos(od.radius, od.angle);
        grp.position.set(pos.x, pos.y, pos.z);
      }
      mesh.rotation.y += od.rotSpeed * frameScale;
    });

    // 4. Cute astronaut floating, waving & gentle boot kick
    const earthGrp = this.refs.planetGroups['earth'];
    if (earthGrp) {
      const ep = earthGrp.position;
      this.refs.astronautGroup.position.set(
        ep.x + 2.4,
        ep.y + 1.5 + Math.sin(elapsed * 1.15) * 0.22,
        ep.z + 2.2
      );
      this.refs.astronautGroup.rotation.y = Math.sin(elapsed * 0.45) * 0.28;
      this.refs.astroRightArm.rotation.z = Math.sin(elapsed * 2.6) * 0.3;
      this.refs.astroLeftLeg.rotation.x = Math.sin(elapsed * 1.8) * 0.16;
      this.refs.astroRightLeg.rotation.x = -Math.sin(elapsed * 1.8) * 0.16;
    }

    // 5. Ice comet ellipse & tail away from Sun
    const cometAngle = elapsed * 0.045;
    this.refs.cometGroup.position.set(
      Math.cos(cometAngle) * 39,
      Math.sin(cometAngle * 2) * 5.0,
      Math.sin(cometAngle) * 33
    );
    this.cometAwayDir.copy(this.refs.cometGroup.position).normalize();
    this.cometTargetLook
      .copy(this.refs.cometGroup.position)
      .add(this.cometAwayDir);
    this.refs.cometTailGroup.lookAt(this.cometTargetLook);

    // 6. Elliptical meteor Kepler orbit with tail behind velocity
    const pNow = computeMeteorOrbitPos(this.meteorAngle);
    this.meteorPosNow.set(pNow.x, pNow.y, pNow.z);
    const keplerFactor = computeKeplerSpeedFactor(this.meteorPosNow.length());
    this.meteorAngle += 0.002 * keplerFactor * frameScale;

    const pCur = computeMeteorOrbitPos(this.meteorAngle);
    const pAhead = computeMeteorOrbitPos(this.meteorAngle + 0.015);
    this.meteorPosNow.set(pCur.x, pCur.y, pCur.z);
    this.meteorPosAhead.set(pAhead.x, pAhead.y, pAhead.z);
    this.meteorVelDir
      .subVectors(this.meteorPosAhead, this.meteorPosNow)
      .normalize();

    this.refs.meteorGroup.position.copy(this.meteorPosNow);
    this.refs.meteorHeadGroup.rotation.z += 0.015 * frameScale;
    this.refs.meteorHeadGroup.rotation.y += 0.01 * frameScale;
    this.meteorTailTarget.copy(this.meteorPosNow).sub(this.meteorVelDir);
    this.refs.meteorTailGroup.lookAt(this.meteorTailTarget);

    // 7. Earth satellite orbit
    const satAngle = elapsed * 0.18 + 1.8;
    const satPos = computeCircularOrbitPos(3.65, satAngle);
    this.refs.satelliteGroup.position.set(satPos.x, satPos.y, satPos.z);
    this.refs.satelliteGroup.rotation.y = -satAngle;

    // 8. Cute UFO wandering + sequential twinkling lights
    if (this.focusedId !== 'ufo') {
      this.ufoTimer += dt;
      if (this.ufoTimer >= this.ufoNextHopDelay) {
        this.ufoTimer = 0;
        this.ufoNextHopDelay = 8.0 + Math.random() * 4.5;
        this.pickRandomUfoDestination();
      }
      this.refs.ufoGroup.position.lerp(
        this.ufoTargetPos,
        1 - Math.exp(-0.5 * dt)
      );
    }
    this.refs.ufoGroup.position.y += Math.sin(elapsed * 1.4) * 0.006;
    this.refs.ufoGroup.rotation.y += 0.01 * frameScale;
    for (let i = 0; i < this.refs.ufoBulbs.length; i++) {
      const bulbMat = this.refs.ufoBulbs[i]
        .material as THREE.MeshStandardMaterial;
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 4.5 - i * 0.8);
      bulbMat.emissiveIntensity = 0.15 + pulse * 0.55;
    }

    // 9. Rubbery squash-and-stretch clay bounce animation
    Object.keys(this.refs.bouncePivots).forEach((id) => {
      const pivot = this.refs!.bouncePivots[id];
      if (this.activeBounce && this.activeBounce.id === id) {
        const progress = this.activeBounce.timer / this.activeBounce.duration;
        const sq = computeSquashStretch(progress, 0.25);
        pivot.scale.set(sq.scaleX, sq.scaleY, sq.scaleZ);
        pivot.position.y = sq.hopY;
      } else {
        pivot.scale.set(1, 1, 1);
        pivot.position.y = 0;
      }
    });
    if (this.activeBounce) {
      this.activeBounce.timer += dt;
      if (this.activeBounce.timer >= this.activeBounce.duration) {
        this.activeBounce = null;
      }
    }

    // 10. Cute blinking & happy eyes facing camera
    const camPos = xb.core.camera?.position;
    for (let i = 0; i < this.refs.faceHandles.length; i++) {
      const face = this.refs.faceHandles[i];
      if (camPos) {
        face.group.lookAt(camPos);
      }
      if (face.happyTimer > 0) {
        face.happyTimer = Math.max(0, face.happyTimer - dt);
      }
      const eyeY = computeBlinkScaleY(
        elapsed,
        face.phaseOffset,
        face.happyTimer > 0 ? 1 : 0
      );
      face.eyeLeft.scale.y = 1.15 * eyeY;
      face.eyeRight.scale.y = 1.15 * eyeY;
    }

    // 11. Pooled shooting stars
    this.shootingTimer += dt;
    if (this.shootingTimer > 5.5) {
      this.shootingTimer = 0;
      this.spawnShootingStar();
    }
    for (let i = 0; i < this.shootingStarPool.length; i++) {
      const s = this.shootingStarPool[i];
      if (!s.active) continue;
      s.life += dt;
      s.group.position.addScaledVector(s.vel, dt);
      const alpha = Math.max(0, 1 - s.life / s.maxLife);
      s.headSprite.material.opacity = alpha * 0.95;
      s.tailMat.opacity = alpha * 0.75;
      if (s.life >= s.maxLife) {
        s.active = false;
        s.group.visible = false;
      }
    }

    // 12. Pooled celebration confetti
    for (let i = 0; i < this.confettiPool.length; i++) {
      const p = this.confettiPool[i];
      if (!p.active) continue;
      p.life += dt;
      p.vy -= 7.2 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.scale.setScalar(Math.max(0.01, 1 - p.life / p.maxLife));
      if (p.life >= p.maxLife) {
        p.active = false;
        p.mesh.visible = false;
      }
    }

    // 13. Non-XR spherical camera damping & live Title Screen slow orbit
    if (!this.inXRSession && xb.core.camera) {
      if (this.isTitleMode && !this.focusedId && !this.isDragging) {
        this.targetAzimuth += 0.045 * dt;
      }
      if (this.focusedId && this.refs.planetGroups[this.focusedId]) {
        this.refs.planetGroups[this.focusedId].getWorldPosition(
          this.targetLookAt
        );
      }

      const camDt = Math.min(rawDt > 0 ? rawDt : 0.016, 0.12);
      const lookAlpha = 1 - Math.exp(-7.8 * camDt);
      this.currentLookAt.lerp(this.targetLookAt, lookAlpha);
      this.currentAzimuth = dampValue(
        this.currentAzimuth,
        this.targetAzimuth,
        8.0,
        camDt
      );
      this.currentPolar = dampValue(
        this.currentPolar,
        this.targetPolar,
        8.0,
        camDt
      );
      this.currentDistance = dampValue(
        this.currentDistance,
        this.targetDistance,
        8.0,
        camDt
      );

      const sinPolar = Math.sin(this.currentPolar);
      xb.core.camera.position.set(
        this.currentLookAt.x +
          this.currentDistance * sinPolar * Math.sin(this.currentAzimuth),
        this.currentLookAt.y +
          this.currentDistance * Math.cos(this.currentPolar),
        this.currentLookAt.z +
          this.currentDistance * sinPolar * Math.cos(this.currentAzimuth)
      );
      xb.core.camera.lookAt(this.currentLookAt);
      if (this.cameraFillLight) {
        this.cameraFillLight.position.copy(xb.core.camera.position);
      }
    }
  }

  private handleCanvasTap(clientX: number, clientY: number): void {
    const now = performance.now();
    if (now - this.lastTapTimestamp < 120) return;
    this.lastTapTimestamp = now;

    const domElement = xb.core.renderer?.domElement;
    if (!this.refs || !xb.core.camera || !domElement) return;
    const rect = domElement.getBoundingClientRect();
    this.pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointerNDC, xb.core.camera);
    const intersects = this.raycaster.intersectObjects(
      this.refs.clickableMeshes,
      false
    );
    if (intersects.length > 0) {
      const hitIds: string[] = [];
      for (const hit of intersects) {
        const cid = hit.object.userData.celestialId as string | undefined;
        if (cid && !hitIds.includes(cid)) {
          hitIds.push(cid);
        }
      }
      const hitId = pickCanvasHitId(hitIds, this.focusedId);
      if (hitId) {
        this.onCelestialTap?.(hitId);
      }
    }
  }

  private onMouseDown(e: MouseEvent): void {
    if (performance.now() - this.lastTouchInputTime < 850) return;
    if (this.inXRSession || this.isTitleMode) return;
    this.isDragging = true;
    this.dragStart = { x: e.clientX, y: e.clientY };
    this.prevPointer = { x: e.clientX, y: e.clientY };
    this.onInteractionStart?.();
  }

  private onMouseMove(e: MouseEvent): void {
    if (performance.now() - this.lastTouchInputTime < 850) return;
    if (!this.isDragging || this.inXRSession || this.isTitleMode) return;
    const dx = e.clientX - this.prevPointer.x;
    const dy = e.clientY - this.prevPointer.y;
    this.targetAzimuth -= dx * 0.0065;
    this.targetPolar -= dy * 0.0065;
    const clamped = clampSphericalCamera(this.targetPolar, this.targetDistance);
    this.targetPolar = clamped.polar;
    this.prevPointer = { x: e.clientX, y: e.clientY };
  }

  private onMouseUp(e: MouseEvent): void {
    if (performance.now() - this.lastTouchInputTime < 850) {
      this.isDragging = false;
      return;
    }
    if (!this.isDragging) return;
    this.isDragging = false;
    const movedDist = Math.hypot(
      e.clientX - this.dragStart.x,
      e.clientY - this.dragStart.y
    );
    // Generous 14px tap threshold for toddlers
    if (movedDist < 14 && !this.isTitleMode) {
      this.handleCanvasTap(e.clientX, e.clientY);
    }
  }

  private onWheel(e: WheelEvent): void {
    if (this.inXRSession || this.isTitleMode) return;
    e.preventDefault();
    this.targetDistance += e.deltaY * 0.032;
    const clamped = clampSphericalCamera(this.targetPolar, this.targetDistance);
    this.targetDistance = clamped.distance;
  }

  private onTouchStart(e: TouchEvent): void {
    this.lastTouchInputTime = performance.now();
    if (this.inXRSession || this.isTitleMode) return;
    this.onInteractionStart?.();
    if (e.touches.length === 1) {
      this.isDragging = true;
      this.dragStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      this.prevPointer = { ...this.dragStart };
    } else if (e.touches.length === 2) {
      this.isDragging = false;
      this.pinchStartDist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      this.pinchStartZoom = this.targetDistance;
    }
  }

  private onTouchMove(e: TouchEvent): void {
    this.lastTouchInputTime = performance.now();
    if (this.inXRSession || this.isTitleMode) return;
    if (e.touches.length === 1 && this.isDragging) {
      const dx = e.touches[0].clientX - this.prevPointer.x;
      const dy = e.touches[0].clientY - this.prevPointer.y;
      this.targetAzimuth -= dx * 0.0072;
      this.targetPolar -= dy * 0.0072;
      const clamped = clampSphericalCamera(
        this.targetPolar,
        this.targetDistance
      );
      this.targetPolar = clamped.polar;
      this.prevPointer = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
      };
    } else if (e.touches.length === 2 && this.pinchStartDist > 0) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      this.targetDistance = this.pinchStartZoom * (this.pinchStartDist / dist);
      const clamped = clampSphericalCamera(
        this.targetPolar,
        this.targetDistance
      );
      this.targetDistance = clamped.distance;
    }
  }

  private onTouchEnd(e: TouchEvent): void {
    this.lastTouchInputTime = performance.now();
    if (!this.isDragging || e.touches.length !== 0) return;
    this.isDragging = false;
    const t = e.changedTouches[0];
    if (!t) return;
    const movedDist = Math.hypot(
      t.clientX - this.dragStart.x,
      t.clientY - this.dragStart.y
    );
    if (movedDist < 16 && !this.isTitleMode) {
      this.handleCanvasTap(t.clientX, t.clientY);
    }
  }

  private onWindowResize(): void {
    const cam = xb.core.camera;
    const ren = xb.core.renderer;
    if (!cam || !ren) return;
    cam.aspect = window.innerWidth / window.innerHeight;
    cam.updateProjectionMatrix();
    ren.setSize(window.innerWidth, window.innerHeight);
    if (this.focusedId) {
      this.focusCameraOn(this.focusedId);
    }
  }

  private attachInputListeners(domElement: HTMLElement): void {
    domElement.addEventListener('mousedown', this.boundMouseDown);
    window.addEventListener('mousemove', this.boundMouseMove);
    window.addEventListener('mouseup', this.boundMouseUp);
    domElement.addEventListener('wheel', this.boundWheel, { passive: false });
    domElement.addEventListener('touchstart', this.boundTouchStart, {
      passive: true,
    });
    domElement.addEventListener('touchmove', this.boundTouchMove, {
      passive: true,
    });
    domElement.addEventListener('touchend', this.boundTouchEnd, {
      passive: true,
    });
    window.addEventListener('resize', this.boundResize);
  }

  public dispose(): void {
    const domElement = xb.core.renderer?.domElement;
    if (domElement) {
      domElement.removeEventListener('mousedown', this.boundMouseDown);
      domElement.removeEventListener('wheel', this.boundWheel);
      domElement.removeEventListener('touchstart', this.boundTouchStart);
      domElement.removeEventListener('touchmove', this.boundTouchMove);
      domElement.removeEventListener('touchend', this.boundTouchEnd);
    }
    window.removeEventListener('mousemove', this.boundMouseMove);
    window.removeEventListener('mouseup', this.boundMouseUp);
    window.removeEventListener('resize', this.boundResize);

    if (this.refs) {
      this.refs.disposables.geometries.forEach((g) => g.dispose());
      this.refs.disposables.materials.forEach((m) => m.dispose());
      this.refs.disposables.textures.forEach((t) => t.dispose());
    }
    this.confettiPool.forEach((p) => {
      p.mesh.geometry.dispose();
      (p.mesh.material as THREE.Material).dispose();
    });
    this.shootingStarPool.forEach((s) => {
      s.headSprite.material.dispose();
      s.tailMesh.geometry.dispose();
      s.tailMat.dispose();
    });
    this.pmremEnv?.dispose();
  }
}
