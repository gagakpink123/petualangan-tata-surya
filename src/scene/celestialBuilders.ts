import * as THREE from 'three';
import { CELESTIAL_DATA, type CelestialItem } from '../data/celestialData';
import {
  computeCircularOrbitPos,
  computeMeteorOrbitPos,
} from '../game/gameLogic';
import {
  createClayBeadTexture,
  createClayStarTexture,
  createPlanetTextures,
} from './clayTextures';

export interface FaceAnimHandle {
  group: THREE.Group;
  eyeLeft: THREE.Mesh;
  eyeRight: THREE.Mesh;
  phaseOffset: number;
  happyTimer: number;
}

export interface OrbitState {
  radius: number;
  speed: number;
  rotSpeed: number;
  angle: number;
}

export interface CelestialSceneRefs {
  planetGroups: Record<string, THREE.Group>;
  bouncePivots: Record<string, THREE.Group>;
  celestialMeshes: Record<string, THREE.Object3D>;
  orbitData: Record<string, OrbitState>;
  clickableMeshes: THREE.Object3D[];
  faceHandles: FaceAnimHandle[];
  faceMap: Record<string, FaceAnimHandle>;
  galaxyGroup: THREE.Group;
  asteroidBeltGroup: THREE.Group;
  sunFlaresGroup: THREE.Group | null;
  astronautGroup: THREE.Group;
  astroRightArm: THREE.Group;
  astroLeftLeg: THREE.Group;
  astroRightLeg: THREE.Group;
  cometGroup: THREE.Group;
  cometTailGroup: THREE.Group;
  meteorGroup: THREE.Group;
  meteorHeadGroup: THREE.Group;
  meteorTailGroup: THREE.Group;
  satelliteGroup: THREE.Group;
  ufoGroup: THREE.Group;
  ufoBulbs: THREE.Mesh[];
  clayBeadTex: THREE.CanvasTexture;
  clayStarTex: THREE.CanvasTexture;
  disposables: {
    geometries: THREE.BufferGeometry[];
    materials: THREE.Material[];
    textures: THREE.Texture[];
  };
}

function trackGeom<T extends THREE.BufferGeometry>(
  refs: CelestialSceneRefs,
  geom: T
): T {
  refs.disposables.geometries.push(geom);
  return geom;
}

function trackMat<T extends THREE.Material>(
  refs: CelestialSceneRefs,
  mat: T
): T {
  refs.disposables.materials.push(mat);
  return mat;
}

function addHitProxy(
  refs: CelestialSceneRefs,
  parent: THREE.Object3D,
  id: string,
  hitRadius: number
): void {
  const geom = trackGeom(refs, new THREE.SphereGeometry(hitRadius, 12, 12));
  const mat = trackMat(
    refs,
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
      colorWrite: false,
    })
  );
  const proxy = new THREE.Mesh(geom, mat);
  proxy.userData = { celestialId: id };
  proxy.name = `${id}-hit-proxy`;
  parent.add(proxy);
  refs.clickableMeshes.push(proxy);
}

function createClayCuteFace(
  refs: CelestialSceneRefs,
  id: string,
  radius: number,
  phaseOffset: number
): FaceAnimHandle {
  const faceGroup = new THREE.Group();
  const zOffset = radius * 1.02;

  const eyeRadius = Math.max(0.08, radius * 0.115);
  const eyeX = radius * 0.3;
  const eyeY = radius * 0.1;

  const eyeMat = trackMat(
    refs,
    new THREE.MeshStandardMaterial({
      color: 0x1e1b4b,
      roughness: 0.42,
    })
  );
  const shineMat = trackMat(
    refs,
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );

  const eyeGeom = trackGeom(refs, new THREE.SphereGeometry(eyeRadius, 18, 18));
  const shineGeom = trackGeom(
    refs,
    new THREE.SphereGeometry(eyeRadius * 0.38, 12, 12)
  );

  const eyes: THREE.Mesh[] = [];
  [-eyeX, eyeX].forEach((xPos) => {
    const eye = new THREE.Mesh(eyeGeom, eyeMat);
    eye.scale.set(0.95, 1.15, 0.55);
    eye.position.set(xPos, eyeY, zOffset);
    faceGroup.add(eye);
    eyes.push(eye);

    const shine = new THREE.Mesh(shineGeom, shineMat);
    shine.position.set(
      xPos - eyeRadius * 0.26,
      eyeY + eyeRadius * 0.28,
      zOffset + eyeRadius * 0.45
    );
    faceGroup.add(shine);
  });

  const blushMat = trackMat(
    refs,
    new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      roughness: 0.75,
      metalness: 0.0,
    })
  );
  const blushGeom = trackGeom(
    refs,
    new THREE.SphereGeometry(eyeRadius * 1.15, 16, 16)
  );
  [-radius * 0.46, radius * 0.46].forEach((bx) => {
    const blush = new THREE.Mesh(blushGeom, blushMat);
    blush.scale.set(1.25, 0.72, 0.38);
    blush.position.set(bx, -radius * 0.06, zOffset - radius * 0.03);
    faceGroup.add(blush);
  });

  const smileCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-radius * 0.19, -radius * 0.14, zOffset),
    new THREE.Vector3(0, -radius * 0.31, zOffset + radius * 0.04),
    new THREE.Vector3(radius * 0.19, -radius * 0.14, zOffset)
  );
  const smileGeom = trackGeom(
    refs,
    new THREE.TubeGeometry(
      smileCurve,
      16,
      Math.max(0.026, radius * 0.038),
      10,
      false
    )
  );
  const smileMesh = new THREE.Mesh(smileGeom, eyeMat);
  faceGroup.add(smileMesh);

  const handle: FaceAnimHandle = {
    group: faceGroup,
    eyeLeft: eyes[0],
    eyeRight: eyes[1],
    phaseOffset,
    happyTimer: 0,
  };
  refs.faceHandles.push(handle);
  refs.faceMap[id] = handle;
  return handle;
}

function buildStarfield(
  refs: CelestialSceneRefs,
  root: THREE.Group,
  lowPower: boolean
): void {
  const count = lowPower ? 700 : 1800;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const palette = [
    new THREE.Color('#fef3c7'),
    new THREE.Color('#fde68a'),
    new THREE.Color('#bae6fd'),
    new THREE.Color('#fed7aa'),
    new THREE.Color('#e0f2fe'),
    new THREE.Color('#fcd34d'),
  ];

  for (let i = 0; i < count; i++) {
    const r = 115 + Math.random() * 240;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.cos(phi);
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

    const col = palette[i % palette.length];
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }

  const geom = trackGeom(refs, new THREE.BufferGeometry());
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mat = trackMat(
    refs,
    new THREE.PointsMaterial({
      size: 2.8,
      map: refs.clayStarTex,
      vertexColors: true,
      transparent: true,
      alphaTest: 0.28,
      opacity: 0.9,
    })
  );

  root.add(new THREE.Points(geom, mat));
}

function buildMilkyWaySpiral(
  refs: CelestialSceneRefs,
  lowPower: boolean
): void {
  const count = lowPower ? 1200 : 3600;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const arms = 4;
  const innerColor = new THREE.Color('#fbbf24');
  const midColor1 = new THREE.Color('#f59e0b');
  const midColor2 = new THREE.Color('#ec4899');
  const outerColor = new THREE.Color('#0ea5e9');
  const tempCol = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const armIdx = i % arms;
    const t = Math.pow(Math.random(), 0.78);
    const radius = 8 + t * 235;
    const baseAngle = (armIdx / arms) * Math.PI * 2;
    const spinAngle = radius * 0.026;
    const spread = (Math.random() - 0.5) * (0.38 + t * 0.62);
    const angle = baseAngle + spinAngle + spread;
    const verticalThickness = (1 - t * 0.65) * 14.0;
    const y = (Math.random() - 0.5) * verticalThickness;

    positions[i * 3] = Math.cos(angle) * radius;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = Math.sin(angle) * radius;

    if (t < 0.3) {
      tempCol.copy(innerColor).lerp(midColor1, t / 0.3);
    } else if (t < 0.62) {
      tempCol.copy(midColor1).lerp(midColor2, (t - 0.3) / 0.32);
    } else {
      tempCol.copy(midColor2).lerp(outerColor, (t - 0.62) / 0.38);
    }
    colors[i * 3] = tempCol.r;
    colors[i * 3 + 1] = tempCol.g;
    colors[i * 3 + 2] = tempCol.b;
  }

  const geom = trackGeom(refs, new THREE.BufferGeometry());
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mat = trackMat(
    refs,
    new THREE.PointsMaterial({
      size: 3.3,
      map: refs.clayBeadTex,
      vertexColors: true,
      transparent: true,
      alphaTest: 0.28,
      opacity: 0.88,
    })
  );
  refs.galaxyGroup.add(new THREE.Points(geom, mat));

  const galaxyCoreGroup = new THREE.Group();
  const bouncePivot = new THREE.Group();
  galaxyCoreGroup.add(bouncePivot);
  refs.galaxyGroup.add(galaxyCoreGroup);
  refs.planetGroups['galaxy'] = galaxyCoreGroup;
  refs.bouncePivots['galaxy'] = bouncePivot;

  const coreMat = trackMat(
    refs,
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.64,
      metalness: 0.02,
    })
  );
  const coreSphere = new THREE.Mesh(
    trackGeom(refs, new THREE.SphereGeometry(6.8, 32, 32)),
    coreMat
  );
  coreSphere.scale.set(1.38, 0.72, 1.38);
  coreSphere.userData = { celestialId: 'galaxy' };
  bouncePivot.add(coreSphere);
  refs.clickableMeshes.push(coreSphere);

  const innerSwirlRing = new THREE.Mesh(
    trackGeom(refs, new THREE.TorusGeometry(10.5, 1.3, 14, 56)),
    trackMat(
      refs,
      new THREE.MeshStandardMaterial({
        color: 0xb45309,
        roughness: 0.66,
        metalness: 0.02,
      })
    )
  );
  innerSwirlRing.rotation.x = Math.PI / 2;
  innerSwirlRing.userData = { celestialId: 'galaxy' };
  bouncePivot.add(innerSwirlRing);
  refs.clickableMeshes.push(innerSwirlRing);

  const outerSwirlRing = new THREE.Mesh(
    trackGeom(refs, new THREE.TorusGeometry(15.2, 1.05, 14, 56)),
    trackMat(
      refs,
      new THREE.MeshStandardMaterial({
        color: 0x0284c7,
        roughness: 0.66,
        metalness: 0.02,
      })
    )
  );
  outerSwirlRing.rotation.x = Math.PI / 2;
  outerSwirlRing.userData = { celestialId: 'galaxy' };
  bouncePivot.add(outerSwirlRing);
  refs.clickableMeshes.push(outerSwirlRing);
  addHitProxy(refs, bouncePivot, 'galaxy', 12.0);
}

function buildCorePlanets(
  refs: CelestialSceneRefs,
  root: THREE.Group,
  lowPower: boolean
): void {
  const skip = new Set([
    'astronaut',
    'comet',
    'meteor',
    'satellite',
    'ufo',
    'asteroid',
    'galaxy',
  ]);

  CELESTIAL_DATA.forEach((item: CelestialItem, index: number) => {
    if (skip.has(item.id)) return;

    const group = new THREE.Group();
    const bouncePivot = new THREE.Group();
    group.add(bouncePivot);
    refs.planetGroups[item.id] = group;
    refs.bouncePivots[item.id] = bouncePivot;

    if (item.parentId === 'earth' && refs.planetGroups['earth']) {
      refs.planetGroups['earth'].add(group);
    } else {
      root.add(group);
    }

    if (item.orbitRadius > 0) {
      const orbitRing = new THREE.Mesh(
        trackGeom(
          refs,
          new THREE.TorusGeometry(
            item.orbitRadius,
            item.parentId ? 0.038 : 0.09,
            10,
            140
          )
        ),
        trackMat(
          refs,
          new THREE.MeshStandardMaterial({
            color: new THREE.Color(item.color),
            roughness: 0.66,
            metalness: 0.02,
            transparent: true,
            opacity: item.parentId ? 0.72 : 0.64,
          })
        )
      );
      orbitRing.rotation.x = Math.PI / 2;
      if (item.parentId === 'earth' && refs.planetGroups['earth']) {
        refs.planetGroups['earth'].add(orbitRing);
      } else {
        root.add(orbitRing);
      }
    }

    const { colorMap, bumpMap } = createPlanetTextures(item.id, item.color);
    refs.disposables.textures.push(colorMap, bumpMap);

    const segs = lowPower ? 28 : 48;
    const sphereGeom = trackGeom(
      refs,
      new THREE.SphereGeometry(item.radius, segs, segs)
    );
    const sphereMat = trackMat(
      refs,
      new THREE.MeshStandardMaterial({
        map: colorMap,
        bumpMap,
        bumpScale: item.id === 'sun' ? 0.24 : 0.32,
        roughness: 0.56,
        metalness: 0.03,
      })
    );
    const sphereMesh = new THREE.Mesh(sphereGeom, sphereMat);
    sphereMesh.userData = { celestialId: item.id };
    bouncePivot.add(sphereMesh);

    refs.celestialMeshes[item.id] = sphereMesh;
    refs.clickableMeshes.push(sphereMesh);
    addHitProxy(refs, bouncePivot, item.id, item.hitRadius);

    const faceHolder = createClayCuteFace(refs, item.id, item.radius, index * 0.47);
    bouncePivot.add(faceHolder.group);

    if (item.id === 'sun') {
      const flares = new THREE.Group();
      const flareColors = [0xfbbf24, 0xf97316, 0xea580c];
      const flareCount = 14;
      const flareGeom = trackGeom(refs, new THREE.SphereGeometry(0.66, 20, 20));
      for (let i = 0; i < flareCount; i++) {
        const a = (i / flareCount) * Math.PI * 2;
        const flareMat = trackMat(
          refs,
          new THREE.MeshStandardMaterial({
            color: flareColors[i % flareColors.length],
            roughness: 0.56,
            metalness: 0.03,
          })
        );
        const flare = new THREE.Mesh(flareGeom, flareMat);
        flare.scale.set(0.84, 1.4, 0.74);
        flare.position.set(
          Math.cos(a) * (item.radius + 0.32),
          Math.sin(a) * (item.radius + 0.32),
          0
        );
        flare.rotation.z = a - Math.PI / 2;
        flares.add(flare);
      }
      bouncePivot.add(flares);
      refs.sunFlaresGroup = flares;
    } else if (item.id === 'earth') {
      const cloudMat = trackMat(
        refs,
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          roughness: 0.58,
          metalness: 0.02,
        })
      );
      const cloudSpots = [
        { lat: 0.55, lon: 0.4, s: 0.33 },
        { lat: -0.45, lon: 1.9, s: 0.31 },
        { lat: 0.35, lon: 3.4, s: 0.35 },
        { lat: -0.35, lon: 4.9, s: 0.29 },
      ];
      cloudSpots.forEach((cs) => {
        const cloudCluster = new THREE.Group();
        const rDist = item.radius * 1.03;
        cloudCluster.position.set(
          rDist * Math.cos(cs.lat) * Math.cos(cs.lon),
          rDist * Math.sin(cs.lat),
          rDist * Math.cos(cs.lat) * Math.sin(cs.lon)
        );
        cloudCluster.lookAt(0, 0, 0);

        const puff1 = new THREE.Mesh(
          trackGeom(refs, new THREE.SphereGeometry(cs.s, 14, 14)),
          cloudMat
        );
        const puff2 = new THREE.Mesh(
          trackGeom(refs, new THREE.SphereGeometry(cs.s * 0.78, 14, 14)),
          cloudMat
        );
        puff2.position.set(cs.s * 0.75, 0, 0);
        const puff3 = new THREE.Mesh(
          trackGeom(refs, new THREE.SphereGeometry(cs.s * 0.72, 14, 14)),
          cloudMat
        );
        puff3.position.set(-cs.s * 0.7, 0.05, 0);
        cloudCluster.add(puff1, puff2, puff3);
        sphereMesh.add(cloudCluster);
      });
    } else if (item.id === 'saturn') {
      const saturnRingGroup = new THREE.Group();
      saturnRingGroup.rotation.x = Math.PI / 2.35;
      saturnRingGroup.rotation.y = 0.22;

      const ringLayers = [
        { r: item.radius * 1.34, tube: 0.14, color: 0xd97706 },
        { r: item.radius * 1.62, tube: 0.25, color: 0xfde68a },
        { r: item.radius * 2.05, tube: 0.2, color: 0xf59e0b },
      ];
      ringLayers.forEach((rl) => {
        const torusMesh = new THREE.Mesh(
          trackGeom(refs, new THREE.TorusGeometry(rl.r, rl.tube, 18, 64)),
          trackMat(
            refs,
            new THREE.MeshStandardMaterial({
              color: rl.color,
              roughness: 0.56,
              metalness: 0.03,
            })
          )
        );
        torusMesh.scale.set(1, 1, 0.3);
        torusMesh.userData = { celestialId: 'saturn' };
        saturnRingGroup.add(torusMesh);
        refs.clickableMeshes.push(torusMesh);
      });
      bouncePivot.add(saturnRingGroup);
    } else if (item.id === 'uranus') {
      sphereMesh.rotation.z = Math.PI / 2.05;
      const uranusRing = new THREE.Mesh(
        trackGeom(
          refs,
          new THREE.TorusGeometry(item.radius * 1.48, 0.11, 16, 64)
        ),
        trackMat(
          refs,
          new THREE.MeshStandardMaterial({
            color: 0xbae6fd,
            roughness: 0.56,
            metalness: 0.03,
          })
        )
      );
      uranusRing.scale.set(1, 1, 0.38);
      uranusRing.rotation.y = Math.PI / 2.1;
      uranusRing.userData = { celestialId: 'uranus' };
      bouncePivot.add(uranusRing);
      refs.clickableMeshes.push(uranusRing);
    }

    const initialAngle = index * 1.15;
    refs.orbitData[item.id] = {
      radius: item.orbitRadius,
      speed: item.orbitSpeed,
      rotSpeed: item.rotSpeed,
      angle: initialAngle,
    };

    if (item.orbitRadius > 0) {
      const pos = computeCircularOrbitPos(item.orbitRadius, initialAngle);
      group.position.set(pos.x, pos.y, pos.z);
    }
  });
}

function buildOrganicAsteroidBelt(
  refs: CelestialSceneRefs,
  lowPower: boolean
): void {
  const count = lowPower ? 40 : 84;
  const colors = [0x78716c, 0x92400e, 0x57534e, 0xa16207, 0x6b7280, 0x9a3412];
  const baseGeoms: THREE.BufferGeometry[] = [];

  for (let g = 0; g < 4; g++) {
    const sGeom = trackGeom(refs, new THREE.SphereGeometry(1, 20, 20));
    const pos = sGeom.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const deform =
        1.0 +
        0.18 * Math.sin(vx * 3.1 + g) +
        0.14 * Math.cos(vy * 2.7 + g * 2) +
        0.12 * Math.sin(vz * 3.5);
      pos.setXYZ(i, vx * deform * 1.15, vy * deform * 0.85, vz * deform);
    }
    sGeom.computeVertexNormals();
    baseGeoms.push(sGeom);
  }

  const { colorMap: rockColor, bumpMap: rockBump } = createPlanetTextures(
    'mercury',
    '#78716c'
  );
  refs.disposables.textures.push(rockColor, rockBump);

  const heroGroup = new THREE.Group();
  const bouncePivot = new THREE.Group();
  heroGroup.add(bouncePivot);
  heroGroup.position.set(23.8, 0.25, 0);
  refs.planetGroups['asteroid'] = heroGroup;
  refs.bouncePivots['asteroid'] = bouncePivot;
  refs.asteroidBeltGroup.add(heroGroup);

  const heroMat = trackMat(
    refs,
    new THREE.MeshStandardMaterial({
      color: 0x92400e,
      bumpMap: rockBump,
      bumpScale: 0.26,
      roughness: 0.58,
      metalness: 0.03,
    })
  );
  const heroMesh = new THREE.Mesh(baseGeoms[0], heroMat);
  heroMesh.scale.setScalar(0.75);
  heroMesh.userData = { celestialId: 'asteroid' };
  bouncePivot.add(heroMesh);
  refs.celestialMeshes['asteroid'] = heroMesh;
  refs.clickableMeshes.push(heroMesh);
  addHitProxy(refs, bouncePivot, 'asteroid', 1.85);

  const heroFace = createClayCuteFace(refs, 'asteroid', 0.72, 2.3);
  bouncePivot.add(heroFace.group);

  const sharedMats = colors.map((col) =>
    trackMat(
      refs,
      new THREE.MeshStandardMaterial({
        color: col,
        bumpMap: rockBump,
        bumpScale: 0.22,
        roughness: 0.6,
        metalness: 0.03,
      })
    )
  );

  for (let i = 0; i < count; i++) {
    const rock = new THREE.Mesh(
      baseGeoms[i % baseGeoms.length],
      sharedMats[i % sharedMats.length]
    );
    const angle = ((i + 0.5) / count) * Math.PI * 2 + Math.random() * 0.12;
    const dist = 23.8 + (Math.random() - 0.5) * 2.1;
    const scale = 0.18 + Math.random() * 0.26;
    rock.position.set(
      Math.cos(angle) * dist,
      (Math.random() - 0.5) * 0.95,
      Math.sin(angle) * dist
    );
    rock.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    rock.scale.setScalar(scale);
    rock.userData = { celestialId: 'asteroid' };
    refs.asteroidBeltGroup.add(rock);
    refs.clickableMeshes.push(rock);
  }
}

function buildCuteAstronaut(refs: CelestialSceneRefs): void {
  const bouncePivot = new THREE.Group();
  refs.astronautGroup.add(bouncePivot);
  refs.planetGroups['astronaut'] = refs.astronautGroup;
  refs.bouncePivots['astronaut'] = bouncePivot;

  const suitWhite = trackMat(
    refs,
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.56,
      metalness: 0.02,
    })
  );
  const accentOrange = trackMat(
    refs,
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      roughness: 0.56,
      metalness: 0.02,
    })
  );
  const accentCyan = trackMat(
    refs,
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      roughness: 0.56,
      metalness: 0.02,
    })
  );
  const visorGlass = trackMat(
    refs,
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.42,
      roughness: 0.3,
      metalness: 0.05,
    })
  );

  const torso = new THREE.Mesh(
    trackGeom(refs, new THREE.CapsuleGeometry(0.32, 0.34, 14, 22)),
    suitWhite
  );
  torso.userData = { celestialId: 'astronaut' };
  bouncePivot.add(torso);
  refs.clickableMeshes.push(torso);

  const belt = new THREE.Mesh(
    trackGeom(refs, new THREE.TorusGeometry(0.32, 0.055, 10, 22)),
    accentOrange
  );
  belt.rotation.x = Math.PI / 2;
  belt.position.y = -0.1;
  bouncePivot.add(belt);

  const chestBadge = new THREE.Mesh(
    trackGeom(refs, new THREE.SphereGeometry(0.085, 14, 14)),
    accentCyan
  );
  chestBadge.scale.set(1.2, 0.9, 0.45);
  chestBadge.position.set(0, 0.08, 0.31);
  bouncePivot.add(chestBadge);

  const backpack = new THREE.Mesh(
    trackGeom(refs, new THREE.CapsuleGeometry(0.24, 0.28, 12, 18)),
    accentOrange
  );
  backpack.position.set(0, 0.05, -0.28);
  backpack.userData = { celestialId: 'astronaut' };
  bouncePivot.add(backpack);
  refs.clickableMeshes.push(backpack);

  const headInner = new THREE.Mesh(
    trackGeom(refs, new THREE.SphereGeometry(0.28, 22, 22)),
    trackMat(
      refs,
      new THREE.MeshStandardMaterial({
        color: 0xfcd5b5,
        roughness: 0.72,
        metalness: 0.0,
      })
    )
  );
  headInner.position.set(0, 0.52, 0);
  bouncePivot.add(headInner);

  const eyeMat = trackMat(
    refs,
    new THREE.MeshBasicMaterial({ color: 0x1e1b4b })
  );
  const eyeGeom = trackGeom(refs, new THREE.SphereGeometry(0.035, 12, 12));
  [-0.08, 0.08].forEach((ex) => {
    const eye = new THREE.Mesh(eyeGeom, eyeMat);
    eye.position.set(ex, 0.54, 0.26);
    bouncePivot.add(eye);
  });

  const helmet = new THREE.Mesh(
    trackGeom(refs, new THREE.SphereGeometry(0.38, 24, 24)),
    visorGlass
  );
  helmet.position.set(0, 0.52, 0);
  helmet.userData = { celestialId: 'astronaut' };
  bouncePivot.add(helmet);
  refs.clickableMeshes.push(helmet);

  const leftArm = new THREE.Mesh(
    trackGeom(refs, new THREE.CapsuleGeometry(0.09, 0.24, 10, 14)),
    suitWhite
  );
  leftArm.position.set(-0.42, 0.08, 0);
  leftArm.rotation.z = 0.45;
  bouncePivot.add(leftArm);

  refs.astroRightArm.position.set(0.36, 0.16, 0);
  const rightArmMesh = new THREE.Mesh(
    trackGeom(refs, new THREE.CapsuleGeometry(0.09, 0.26, 10, 14)),
    suitWhite
  );
  rightArmMesh.position.set(0.12, 0.12, 0);
  rightArmMesh.rotation.z = -0.65;
  refs.astroRightArm.add(rightArmMesh);
  bouncePivot.add(refs.astroRightArm);

  const legGeom = trackGeom(
    refs,
    new THREE.CapsuleGeometry(0.1, 0.22, 10, 14)
  );
  const bootGeom = trackGeom(refs, new THREE.SphereGeometry(0.12, 14, 14));
  [
    { x: -0.14, grp: refs.astroLeftLeg },
    { x: 0.14, grp: refs.astroRightLeg },
  ].forEach(({ x, grp }) => {
    grp.position.set(x, -0.25, 0);
    const leg = new THREE.Mesh(legGeom, suitWhite);
    leg.position.set(0, -0.11, 0);
    grp.add(leg);
    const boot = new THREE.Mesh(bootGeom, accentOrange);
    boot.scale.set(1, 0.75, 1.3);
    boot.position.set(0, -0.27, 0.04);
    grp.add(boot);
    bouncePivot.add(grp);
  });

  addHitProxy(refs, bouncePivot, 'astronaut', 1.7);
  refs.astronautGroup.scale.setScalar(0.65);
}

function buildRainbowComet(refs: CelestialSceneRefs): void {
  const bouncePivot = new THREE.Group();
  refs.cometGroup.add(bouncePivot);
  refs.planetGroups['comet'] = refs.cometGroup;
  refs.bouncePivots['comet'] = bouncePivot;

  const { colorMap: iceColor, bumpMap: iceBump } = createPlanetTextures(
    'moon',
    '#94a3b8'
  );
  refs.disposables.textures.push(iceColor, iceBump);

  const head = new THREE.Mesh(
    trackGeom(refs, new THREE.SphereGeometry(0.55, 24, 24)),
    trackMat(
      refs,
      new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        bumpMap: iceBump,
        bumpScale: 0.22,
        roughness: 0.56,
        metalness: 0.03,
      })
    )
  );
  head.userData = { celestialId: 'comet' };
  bouncePivot.add(head);
  refs.clickableMeshes.push(head);

  const face = createClayCuteFace(refs, 'comet', 0.54, 3.1);
  bouncePivot.add(face.group);

  bouncePivot.add(refs.cometTailGroup);
  const tailStrands = [
    { offset: [0, 0.14, 0], radius: 0.21, length: 4.8, color: 0x0ea5e9 },
    { offset: [0.15, -0.05, 0], radius: 0.19, length: 4.3, color: 0x38bdf8 },
    { offset: [-0.15, -0.08, 0], radius: 0.2, length: 4.1, color: 0xfbbf24 },
    { offset: [0, -0.18, 0], radius: 0.18, length: 3.8, color: 0xf59e0b },
  ];

  tailStrands.forEach((strand) => {
    const coneGeom = trackGeom(
      refs,
      new THREE.ConeGeometry(strand.radius, strand.length, 16, 1, false)
    );
    coneGeom.rotateX(Math.PI / 2);
    coneGeom.translate(
      strand.offset[0],
      strand.offset[1],
      strand.length * 0.5 + 0.2
    );
    const cone = new THREE.Mesh(
      coneGeom,
      trackMat(
        refs,
        new THREE.MeshStandardMaterial({
          color: strand.color,
          roughness: 0.58,
          metalness: 0.02,
        })
      )
    );
    cone.userData = { celestialId: 'comet' };
    refs.cometTailGroup.add(cone);
    refs.clickableMeshes.push(cone);
  });

  addHitProxy(refs, bouncePivot, 'comet', 1.9);
}

function buildOrbitalMeteor(
  refs: CelestialSceneRefs,
  root: THREE.Group
): void {
  const bouncePivot = new THREE.Group();
  refs.meteorGroup.add(bouncePivot);
  refs.planetGroups['meteor'] = refs.meteorGroup;
  refs.bouncePivots['meteor'] = bouncePivot;

  bouncePivot.add(refs.meteorHeadGroup);
  bouncePivot.add(refs.meteorTailGroup);

  const orbitPts: THREE.Vector3[] = [];
  const segments = 160;
  for (let i = 0; i < segments; i++) {
    const t = (i / segments) * Math.PI * 2;
    const pos = computeMeteorOrbitPos(t);
    orbitPts.push(new THREE.Vector3(pos.x, pos.y, pos.z));
  }
  const orbitCurve = new THREE.CatmullRomCurve3(orbitPts, true);
  const orbitTube = new THREE.Mesh(
    trackGeom(refs, new THREE.TubeGeometry(orbitCurve, 140, 0.06, 8, true)),
    trackMat(
      refs,
      new THREE.MeshStandardMaterial({
        color: 0xfb923c,
        roughness: 0.62,
        metalness: 0.02,
        transparent: true,
        opacity: 0.56,
      })
    )
  );
  root.add(orbitTube);

  const { colorMap: meteorColor, bumpMap: meteorBump } = createPlanetTextures(
    'mercury',
    '#7c2d12'
  );
  refs.disposables.textures.push(meteorColor, meteorBump);

  const rockGeom = trackGeom(refs, new THREE.SphereGeometry(0.54, 22, 22));
  const posAttr = rockGeom.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);
    const deform =
      1.0 + 0.14 * Math.sin(vx * 4.2) + 0.11 * Math.cos(vy * 3.8);
    posAttr.setXYZ(i, vx * deform, vy * deform * 0.92, vz * deform);
  }
  rockGeom.computeVertexNormals();

  const meteorRock = new THREE.Mesh(
    rockGeom,
    trackMat(
      refs,
      new THREE.MeshStandardMaterial({
        color: 0x7c2d12,
        bumpMap: meteorBump,
        bumpScale: 0.26,
        roughness: 0.56,
        metalness: 0.04,
      })
    )
  );
  meteorRock.userData = { celestialId: 'meteor' };
  refs.meteorHeadGroup.add(meteorRock);
  refs.celestialMeshes['meteor'] = meteorRock;
  refs.clickableMeshes.push(meteorRock);

  const emberCore = new THREE.Mesh(
    trackGeom(refs, new THREE.SphereGeometry(0.46, 18, 18)),
    trackMat(
      refs,
      new THREE.MeshStandardMaterial({
        color: 0xf97316,
        roughness: 0.5,
        metalness: 0.02,
      })
    )
  );
  emberCore.position.set(0, 0, 0.14);
  emberCore.userData = { celestialId: 'meteor' };
  refs.meteorHeadGroup.add(emberCore);
  refs.clickableMeshes.push(emberCore);

  const meteorFace = createClayCuteFace(refs, 'meteor', 0.56, 1.4);
  bouncePivot.add(meteorFace.group);

  const tailLayers = [
    { offset: [0, 0, 0], radius: 0.34, length: 3.2, color: 0xfef08a },
    { offset: [0, 0.05, 0], radius: 0.45, length: 4.6, color: 0xfbbf24 },
    { offset: [0.06, -0.04, 0], radius: 0.52, length: 6.0, color: 0xf97316 },
    { offset: [-0.05, -0.02, 0], radius: 0.28, length: 7.2, color: 0xea580c },
  ];

  tailLayers.forEach((layer) => {
    const coneGeom = trackGeom(
      refs,
      new THREE.ConeGeometry(layer.radius, layer.length, 16, 1, false)
    );
    coneGeom.rotateX(Math.PI / 2);
    coneGeom.translate(
      layer.offset[0],
      layer.offset[1],
      layer.length * 0.5 + 0.16
    );
    const coneMesh = new THREE.Mesh(
      coneGeom,
      trackMat(
        refs,
        new THREE.MeshStandardMaterial({
          color: layer.color,
          roughness: 0.56,
          metalness: 0.02,
        })
      )
    );
    coneMesh.userData = { celestialId: 'meteor' };
    refs.meteorTailGroup.add(coneMesh);
    refs.clickableMeshes.push(coneMesh);
  });

  const crumbColors = [0xfef08a, 0xfbbf24, 0xf97316, 0xea580c];
  for (let i = 0; i < 6; i++) {
    const crumb = new THREE.Mesh(
      trackGeom(refs, new THREE.SphereGeometry(0.11 - i * 0.009, 10, 10)),
      trackMat(
        refs,
        new THREE.MeshStandardMaterial({
          color: crumbColors[i % crumbColors.length],
          roughness: 0.58,
        })
      )
    );
    crumb.position.set(
      Math.sin(i * 2.1) * 0.18,
      Math.cos(i * 1.7) * 0.16,
      1.5 + i * 0.85
    );
    crumb.userData = { celestialId: 'meteor' };
    refs.meteorTailGroup.add(crumb);
    refs.clickableMeshes.push(crumb);
  }

  addHitProxy(refs, bouncePivot, 'meteor', 1.9);
}

function buildEarthSatellite(refs: CelestialSceneRefs): void {
  const earthGroup = refs.planetGroups['earth'];
  if (!earthGroup) return;

  const bouncePivot = new THREE.Group();
  refs.satelliteGroup.add(bouncePivot);
  refs.planetGroups['satellite'] = refs.satelliteGroup;
  refs.bouncePivots['satellite'] = bouncePivot;
  earthGroup.add(refs.satelliteGroup);

  const satOrbitRing = new THREE.Mesh(
    trackGeom(refs, new THREE.TorusGeometry(3.65, 0.04, 10, 100)),
    trackMat(
      refs,
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        roughness: 0.58,
        metalness: 0.02,
        transparent: true,
        opacity: 0.72,
      })
    )
  );
  satOrbitRing.rotation.x = Math.PI / 2;
  earthGroup.add(satOrbitRing);

  const bodyMat = trackMat(
    refs,
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.52,
      metalness: 0.1,
    })
  );
  const panelMat = trackMat(
    refs,
    new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      roughness: 0.45,
      metalness: 0.08,
    })
  );
  const dishMat = trackMat(
    refs,
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.5,
      metalness: 0.05,
    })
  );

  const body = new THREE.Mesh(
    trackGeom(refs, new THREE.CapsuleGeometry(0.18, 0.24, 10, 18)),
    bodyMat
  );
  body.rotation.z = Math.PI / 2;
  body.userData = { celestialId: 'satellite' };
  bouncePivot.add(body);
  refs.celestialMeshes['satellite'] = body;
  refs.clickableMeshes.push(body);

  const wingGeom = trackGeom(refs, new THREE.BoxGeometry(0.12, 0.03, 0.44));
  [-0.36, 0.36].forEach((zOff) => {
    const panel = new THREE.Mesh(wingGeom, panelMat);
    panel.position.set(0, 0, zOff);
    panel.userData = { celestialId: 'satellite' };
    bouncePivot.add(panel);
    refs.clickableMeshes.push(panel);
  });

  const dish = new THREE.Mesh(
    trackGeom(
      refs,
      new THREE.SphereGeometry(0.12, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)
    ),
    dishMat
  );
  dish.position.set(0, 0.2, 0);
  dish.rotation.x = Math.PI;
  dish.userData = { celestialId: 'satellite' };
  bouncePivot.add(dish);
  refs.clickableMeshes.push(dish);

  addHitProxy(refs, bouncePivot, 'satellite', 1.7);
  refs.satelliteGroup.scale.setScalar(0.75);
}

function buildCuteUFO(refs: CelestialSceneRefs): void {
  const bouncePivot = new THREE.Group();
  refs.ufoGroup.add(bouncePivot);
  refs.planetGroups['ufo'] = refs.ufoGroup;
  refs.bouncePivots['ufo'] = bouncePivot;

  const saucer = new THREE.Mesh(
    trackGeom(refs, new THREE.SphereGeometry(0.95, 28, 20)),
    trackMat(
      refs,
      new THREE.MeshStandardMaterial({
        color: 0x7c3aed,
        metalness: 0.04,
        roughness: 0.56,
      })
    )
  );
  saucer.scale.set(1.3, 0.34, 1.3);
  saucer.userData = { celestialId: 'ufo' };
  bouncePivot.add(saucer);
  refs.clickableMeshes.push(saucer);

  const bulbColors = [0xfbbf24, 0x06b6d4, 0xf59e0b, 0x38bdf8];
  const bulbGeom = trackGeom(refs, new THREE.SphereGeometry(0.13, 14, 14));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const bulb = new THREE.Mesh(
      bulbGeom,
      trackMat(
        refs,
        new THREE.MeshStandardMaterial({
          color: bulbColors[i % bulbColors.length],
          emissive: bulbColors[i % bulbColors.length],
          emissiveIntensity: 0.2,
          roughness: 0.44,
          metalness: 0.02,
        })
      )
    );
    bulb.position.set(Math.cos(a) * 1.12, 0, Math.sin(a) * 1.12);
    bouncePivot.add(bulb);
    refs.ufoBulbs.push(bulb);
  }

  const dome = new THREE.Mesh(
    trackGeom(refs, new THREE.SphereGeometry(0.54, 24, 20)),
    trackMat(
      refs,
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.42,
        roughness: 0.3,
        metalness: 0.05,
      })
    )
  );
  dome.position.y = 0.24;
  dome.userData = { celestialId: 'ufo' };
  bouncePivot.add(dome);
  refs.clickableMeshes.push(dome);

  const alien = new THREE.Mesh(
    trackGeom(refs, new THREE.SphereGeometry(0.28, 18, 18)),
    trackMat(
      refs,
      new THREE.MeshStandardMaterial({
        color: 0x22c55e,
        roughness: 0.56,
        metalness: 0.02,
      })
    )
  );
  alien.position.y = 0.28;
  bouncePivot.add(alien);

  const eyeMat = trackMat(
    refs,
    new THREE.MeshBasicMaterial({ color: 0x1e1b4b })
  );
  const eyeGeom = trackGeom(refs, new THREE.SphereGeometry(0.045, 10, 10));
  [-0.09, 0.09].forEach((ex) => {
    const eye = new THREE.Mesh(eyeGeom, eyeMat);
    eye.position.set(ex, 0.31, 0.25);
    bouncePivot.add(eye);
  });

  addHitProxy(refs, bouncePivot, 'ufo', 2.4);
  refs.ufoGroup.scale.setScalar(0.45);
}

export function buildSolarSystemWorld(
  root: THREE.Group,
  lowPower = false
): CelestialSceneRefs {
  const clayBeadTex = createClayBeadTexture();
  const clayStarTex = createClayStarTexture();

  const galaxyGroup = new THREE.Group();
  galaxyGroup.position.set(-125, -14, -115);
  galaxyGroup.rotation.set(0.32, 0.18, -0.22);
  root.add(galaxyGroup);

  const asteroidBeltGroup = new THREE.Group();
  root.add(asteroidBeltGroup);

  const astronautGroup = new THREE.Group();
  root.add(astronautGroup);

  const cometGroup = new THREE.Group();
  root.add(cometGroup);

  const meteorGroup = new THREE.Group();
  root.add(meteorGroup);

  const ufoGroup = new THREE.Group();
  ufoGroup.position.set(16, 6, -14);
  root.add(ufoGroup);

  const refs: CelestialSceneRefs = {
    planetGroups: {},
    bouncePivots: {},
    celestialMeshes: {},
    orbitData: {},
    clickableMeshes: [],
    faceHandles: [],
    faceMap: {},
    galaxyGroup,
    asteroidBeltGroup,
    sunFlaresGroup: null,
    astronautGroup,
    astroRightArm: new THREE.Group(),
    astroLeftLeg: new THREE.Group(),
    astroRightLeg: new THREE.Group(),
    cometGroup,
    cometTailGroup: new THREE.Group(),
    meteorGroup,
    meteorHeadGroup: new THREE.Group(),
    meteorTailGroup: new THREE.Group(),
    satelliteGroup: new THREE.Group(),
    ufoGroup,
    ufoBulbs: [],
    clayBeadTex,
    clayStarTex,
    disposables: {
      geometries: [],
      materials: [],
      textures: [clayBeadTex, clayStarTex],
    },
  };

  buildStarfield(refs, root, lowPower);
  buildMilkyWaySpiral(refs, lowPower);
  buildCorePlanets(refs, root, lowPower);
  buildOrganicAsteroidBelt(refs, lowPower);
  buildCuteAstronaut(refs);
  buildRainbowComet(refs);
  buildOrbitalMeteor(refs, root);
  buildEarthSatellite(refs);
  buildCuteUFO(refs);

  return refs;
}
