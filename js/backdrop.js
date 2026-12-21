import * as THREE from 'three';
import { rbox } from './clay/kit.js';
import { bakeStatic } from './clay/bake.js';

/**
 * Atmospheric night-sky & living alpine valley backdrop for Christmas Eve Village.
 *
 * Encapsulates four zero-external-asset systems:
 *  1. Luminous Milky Way nebula band + tinted star band arching across the sky
 *  2. Periodic shooting stars with glowing tapered tails
 *  3. Santa Claus & 4 galloping reindeer (with glowing red Rudolph nose & gold
 *     stardust trail) periodically flying across the face of the moon
 *  4. Living distant background: snow-capped alpine mountain ring, raised snowy
 *     foothills, 22 glowing hillside cottages with flickering windows & smoke,
 *     twinkling valley town lights, and an illuminated Holiday Express Train
 */
export function createBackdrop(scene, { isCompactDevice = false, moonPosition = new THREE.Vector3(-16, 28, -64) } = {}) {
  const root = new THREE.Group();
  root.name = 'village-backdrop';
  scene.add(root);

  const disposableGeometries = [];
  const disposableMaterials = [];
  const disposableTextures = [];

  function trackGeo(geo) {
    disposableGeometries.push(geo);
    return geo;
  }

  function trackMat(mat) {
    disposableMaterials.push(mat);
    return mat;
  }

  function trackTex(tex) {
    disposableTextures.push(tex);
    return tex;
  }

  // Deterministic pseudo-random helper for repeatable scenic placement
  function seededRandom(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  // ---------------------------------------------------------------------------
  // Shared Procedural Textures
  // ---------------------------------------------------------------------------
  function createSoftDotTexture(inner, mid, outer = 'rgba(255,255,255,0)') {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(32, 32, 1, 32, 32, 31);
    grad.addColorStop(0, inner);
    grad.addColorStop(0.38, mid);
    grad.addColorStop(1, outer);
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return trackTex(tex);
  }

  const warmGlowTex = createSoftDotTexture(
    'rgba(255, 246, 205, 1)',
    'rgba(255, 198, 102, 0.55)',
    'rgba(255, 170, 60, 0)'
  );
  const redGlowTex = createSoftDotTexture(
    'rgba(255, 180, 180, 1)',
    'rgba(255, 48, 48, 0.72)',
    'rgba(255, 20, 20, 0)'
  );
  const starDotTex = createSoftDotTexture(
    'rgba(255, 255, 255, 1)',
    'rgba(218, 232, 255, 0.5)',
    'rgba(180, 210, 255, 0)'
  );

  // ---------------------------------------------------------------------------
  // 1. Milky Way Band + Dedicated Tinted Galactic Star Band
  // ---------------------------------------------------------------------------
  let milkyWayRibbonMat = null;
  let milkyWayStarsMat = null;

  function buildMilkyWay() {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 256;
    const g = c.getContext('2d');
    const rand = seededRandom(1224);

    g.clearRect(0, 0, 1024, 256);

    // Broad luminous indigo-violet-champagne galactic wash
    const bandGrad = g.createLinearGradient(0, 0, 0, 256);
    bandGrad.addColorStop(0.0, 'rgba(30, 42, 92, 0)');
    bandGrad.addColorStop(0.22, 'rgba(62, 82, 148, 0.16)');
    bandGrad.addColorStop(0.42, 'rgba(136, 148, 214, 0.34)');
    bandGrad.addColorStop(0.5, 'rgba(232, 212, 184, 0.42)');
    bandGrad.addColorStop(0.58, 'rgba(148, 144, 216, 0.32)');
    bandGrad.addColorStop(0.78, 'rgba(58, 76, 142, 0.15)');
    bandGrad.addColorStop(1.0, 'rgba(28, 38, 86, 0)');
    g.fillStyle = bandGrad;
    g.fillRect(0, 0, 1024, 256);

    // Layered cosmic nebula wisps (warm champagne core, cool sapphire & violet edges)
    const nebulaColors = [
      'rgba(246, 224, 188, 0.16)',
      'rgba(154, 174, 245, 0.15)',
      'rgba(182, 152, 235, 0.14)',
      'rgba(116, 156, 232, 0.12)',
    ];
    for (let i = 0; i < 68; i++) {
      const cx = rand() * 1024;
      const cy = 128 + (rand() + rand() - 1) * 52;
      const rx = 38 + rand() * 96;
      const ry = 14 + rand() * 34;
      const col = nebulaColors[i % nebulaColors.length];

      g.save();
      g.translate(cx, cy);
      g.rotate((rand() - 0.5) * 0.32);
      g.scale(1, ry / rx);
      const ng = g.createRadialGradient(0, 0, 2, 0, 0, rx);
      ng.addColorStop(0, col);
      ng.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.fillStyle = ng;
      g.beginPath();
      g.arc(0, 0, rx, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    // Subtle dark cosmic dust rift weaving down the galactic core
    g.save();
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 24; i++) {
      const cx = (i / 24) * 1024 + (rand() - 0.5) * 32;
      const cy = 128 + Math.sin(i * 0.65) * 14 + (rand() - 0.5) * 14;
      const rx = 28 + rand() * 44;
      const ry = 6 + rand() * 12;
      g.save();
      g.translate(cx, cy);
      g.rotate((rand() - 0.5) * 0.25);
      g.scale(1, ry / rx);
      const dg = g.createRadialGradient(0, 0, 1, 0, 0, rx);
      dg.addColorStop(0, 'rgba(0, 0, 0, 0.36)');
      dg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.fillStyle = dg;
      g.beginPath();
      g.arc(0, 0, rx, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    g.restore();

    // Dense painted micro-star clusters embedded in the band
    for (let i = 0; i < 520; i++) {
      const x = rand() * 1024;
      const y = 128 + (rand() + rand() + rand() - 1.5) * 58;
      const r = 0.45 + rand() * 1.15;
      const alpha = 0.28 + rand() * 0.65;
      const tintPick = i % 5;
      g.fillStyle =
        tintPick === 0
          ? `rgba(255, 240, 206, ${alpha})`
          : tintPick === 1
          ? `rgba(205, 226, 255, ${alpha})`
          : tintPick === 2
          ? `rgba(226, 208, 255, ${alpha})`
          : `rgba(255, 252, 245, ${alpha})`;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }

    const milkyTex = trackTex(new THREE.CanvasTexture(c));
    milkyTex.wrapS = THREE.RepeatWrapping;
    milkyTex.wrapT = THREE.ClampToEdgeWrapping;
    milkyTex.colorSpace = THREE.SRGBColorSpace;

    const milkyGroup = new THREE.Group();
    // Tilt the galactic equator so it arches high overhead across the northern winter sky
    milkyGroup.rotation.set(0.96, 0.18, -0.36);

    const ribbonGeo = trackGeo(new THREE.CylinderGeometry(106, 106, 40, 64, 1, true));
    milkyWayRibbonMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: milkyTex,
        side: THREE.BackSide,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    const ribbonMesh = new THREE.Mesh(ribbonGeo, milkyWayRibbonMat);
    milkyGroup.add(ribbonMesh);

    // Dedicated tinted star band along the exact same tilted galactic plane
    const bandStarCount = isCompactDevice ? 450 : 900;
    const starPositions = new Float32Array(bandStarCount * 3);
    const starColors = new Float32Array(bandStarCount * 3);
    const palette = [
      new THREE.Color(0xfff1d2), // warm cream
      new THREE.Color(0xcce2ff), // pale ice blue
      new THREE.Color(0xe1d0ff), // soft lavender
      new THREE.Color(0xffffff), // crisp starlight
    ];

    for (let i = 0; i < bandStarCount; i++) {
      const theta = rand() * Math.PI * 2;
      const spreadY = (rand() + rand() + rand() - 1.5) * 16.5;
      const r = 103.5 + rand() * 3.0;
      starPositions[i * 3] = Math.cos(theta) * r;
      starPositions[i * 3 + 1] = spreadY;
      starPositions[i * 3 + 2] = Math.sin(theta) * r;

      const col = palette[Math.floor(rand() * palette.length)];
      const brightness = 0.65 + rand() * 0.35;
      starColors[i * 3] = col.r * brightness;
      starColors[i * 3 + 1] = col.g * brightness;
      starColors[i * 3 + 2] = col.b * brightness;
    }

    const bandStarGeo = trackGeo(new THREE.BufferGeometry());
    bandStarGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    bandStarGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
    milkyWayStarsMat = trackMat(
      new THREE.PointsMaterial({
        size: isCompactDevice ? 1.15 : 1.0,
        map: starDotTex,
        vertexColors: true,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    milkyGroup.add(new THREE.Points(bandStarGeo, milkyWayStarsMat));

    root.add(milkyGroup);
  }

  // ---------------------------------------------------------------------------
  // 2. Shooting Stars System (Explicit 2-Slot State Machine)
  // ---------------------------------------------------------------------------
  function createShootingStarTailTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 32;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 16, 256, 16);
    grad.addColorStop(0.0, 'rgba(170, 210, 255, 0)');
    grad.addColorStop(0.45, 'rgba(210, 232, 255, 0.32)');
    grad.addColorStop(0.84, 'rgba(255, 246, 224, 0.85)');
    grad.addColorStop(1.0, 'rgba(255, 255, 255, 1)');
    g.fillStyle = grad;
    g.fillRect(0, 10, 256, 12);

    // Soft outer vertical halo
    const vGrad = g.createLinearGradient(0, 0, 0, 32);
    vGrad.addColorStop(0.0, 'rgba(255,255,255,0)');
    vGrad.addColorStop(0.5, 'rgba(255,255,255,1)');
    vGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
    g.globalCompositeOperation = 'destination-in';
    g.fillStyle = vGrad;
    g.fillRect(0, 0, 256, 32);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return trackTex(tex);
  }

  const shootingStarTailTex = createShootingStarTailTexture();
  const shootingStars = [];

  function createShootingStarSystem() {
    const slotCount = 2;
    const initialTimers = [2.3, 5.8];
    const tailGeo = trackGeo(new THREE.PlaneGeometry(11.5, 0.65));
    // Shift plane so its bright tip sits at x = 0 and tail trails along -x
    tailGeo.translate(-5.75, 0, 0);

    for (let i = 0; i < slotCount; i++) {
      const group = new THREE.Group();
      group.visible = false;

      const tailMat = trackMat(
        new THREE.MeshBasicMaterial({
          map: shootingStarTailTex,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
          fog: false,
        })
      );

      // Crossed planes so the glowing streak reads cleanly from every angle
      const planeA = new THREE.Mesh(tailGeo, tailMat);
      const planeB = new THREE.Mesh(tailGeo, tailMat);
      planeB.rotation.x = Math.PI / 2;
      group.add(planeA, planeB);

      const headMat = trackMat(
        new THREE.SpriteMaterial({
          map: starDotTex,
          color: 0xfff8e6,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
        })
      );
      const headSprite = new THREE.Sprite(headMat);
      headSprite.scale.set(2.1, 2.1, 1);
      group.add(headSprite);

      root.add(group);

      shootingStars.push({
        active: false,
        timer: initialTimers[i],
        age: 0,
        duration: 1.0,
        start: new THREE.Vector3(),
        velocity: new THREE.Vector3(),
        group,
        tailMat,
        headMat,
      });
    }
  }

  const _dirTmp = new THREE.Vector3();
  const _xAxis = new THREE.Vector3(1, 0, 0);

  function spawnShootingStar(slot) {
    // Bias azimuth toward the northern/upper sky so viewers see them naturally
    const azimuth = (Math.random() - 0.5) * Math.PI * 1.45;
    const radius = 86 + Math.random() * 10;
    const startY = 38 + Math.random() * 26;
    const sx = Math.sin(azimuth) * radius;
    const sz = -Math.cos(azimuth) * radius;

    slot.start.set(sx, startY, sz);

    // Tangent direction across the sky with a gentle downward streak
    const travelSign = Math.random() < 0.5 ? 1 : -1;
    const tangentX = Math.cos(azimuth) * travelSign;
    const tangentZ = Math.sin(azimuth) * travelSign;
    const speed = 38 + Math.random() * 16;

    slot.velocity
      .set(tangentX, -0.32 - Math.random() * 0.24, tangentZ)
      .normalize()
      .multiplyScalar(speed);

    slot.duration = 0.85 + Math.random() * 0.5;
    slot.age = 0;
    slot.active = true;
    slot.group.visible = true;
    slot.group.position.copy(slot.start);

    _dirTmp.copy(slot.velocity).normalize();
    slot.group.quaternion.setFromUnitVectors(_xAxis, _dirTmp);
  }

  function updateShootingStars(dt) {
    for (const slot of shootingStars) {
      if (!slot.active) {
        slot.timer -= dt;
        if (slot.timer <= 0) {
          spawnShootingStar(slot);
        }
        continue;
      }

      slot.age += dt;
      const t = slot.age / slot.duration;
      if (t >= 1) {
        slot.active = false;
        slot.group.visible = false;
        slot.timer = 3.5 + Math.random() * 4.0;
        continue;
      }

      slot.group.position
        .copy(slot.start)
        .addScaledVector(slot.velocity, slot.age);

      // Smooth fade-in then graceful fade-out
      const fadeIn = Math.min(t / 0.16, 1);
      const fadeOut = t > 0.55 ? 1 - (t - 0.55) / 0.45 : 1;
      const alpha = fadeIn * fadeOut;

      slot.tailMat.opacity = alpha * 0.95;
      slot.headMat.opacity = alpha;
    }
  }

  // ---------------------------------------------------------------------------
  // 3. Santa Claus & Reindeer Sleigh Crossing the Moon (Explicit State Machine)
  // ---------------------------------------------------------------------------
  const santaState = {
    phase: 'IDLE', // 'IDLE' | 'FLYING'
    cooldown: 6.5,
    progress: 0,
    duration: 7.4,
    flybyCount: 0,
  };

  let santaGroup = null;
  const reindeerEntries = [];
  let stardustSystem = null;

  // Compute exact flight midpoint along the line of sight from village spawn (0, 1.72, 15.8) to moonPosition
  const spawnEye = new THREE.Vector3(0, 1.72, 15.8);
  const flightT = (-55.5 - spawnEye.z) / (moonPosition.z - spawnEye.z);
  const moonPassCenter = new THREE.Vector3().lerpVectors(spawnEye, moonPosition, flightT);

  function buildReindeer(silhouetteMat, isRudolph) {
    const deer = new THREE.Group();

    // Torso
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.36, 0.34)), silhouetteMat);
    body.position.set(0, 0.45, 0);
    deer.add(body);

    // Arched neck + head + snout
    const neck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.46, 0.22)), silhouetteMat);
    neck.position.set(0.42, 0.72, 0);
    neck.rotation.z = -0.35;
    deer.add(neck);

    const head = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.22, 0.22)), silhouetteMat);
    head.position.set(0.62, 0.94, 0);
    deer.add(head);

    // Short tail
    const tail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.12, 0.12)), silhouetteMat);
    tail.position.set(-0.52, 0.56, 0);
    tail.rotation.z = 0.45;
    deer.add(tail);

    // Branching antlers (left & right)
    for (const side of [-1, 1]) {
      const mainBeam = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.022, 0.028, 0.44, 5)), silhouetteMat);
      mainBeam.position.set(0.5, 1.2, side * 0.11);
      mainBeam.rotation.z = 0.38;
      mainBeam.rotation.x = side * 0.28;
      deer.add(mainBeam);

      const tine = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.016, 0.02, 0.22, 5)), silhouetteMat);
      tine.position.set(0.58, 1.28, side * 0.16);
      tine.rotation.z = -0.32;
      deer.add(tine);
    }

    // Articulated front & rear leg pivots for galloping wave
    const legGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.48, 0.11));
    legGeo.translate(0, -0.22, 0);

    const frontLegs = new THREE.Group();
    frontLegs.position.set(0.34, 0.36, 0);
    for (const side of [-0.1, 0.1]) {
      const leg = new THREE.Mesh(legGeo, silhouetteMat);
      leg.position.z = side;
      frontLegs.add(leg);
    }
    deer.add(frontLegs);

    const backLegs = new THREE.Group();
    backLegs.position.set(-0.34, 0.36, 0);
    for (const side of [-0.1, 0.1]) {
      const leg = new THREE.Mesh(legGeo, silhouetteMat);
      leg.position.z = side;
      backLegs.add(leg);
    }
    deer.add(backLegs);

    // Rudolph's unmistakable glowing red nose!
    let rudolphSprite = null;
    if (isRudolph) {
      const noseMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xff2626,
          fog: false,
        })
      );
      const nose = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.095, 10, 10)), noseMat);
      nose.position.set(0.84, 0.94, 0);
      deer.add(nose);

      rudolphSprite = new THREE.Sprite(
        trackMat(
          new THREE.SpriteMaterial({
            map: redGlowTex,
            color: 0xff3b3b,
            transparent: true,
            opacity: 0.95,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            fog: false,
          })
        )
      );
      rudolphSprite.position.set(0.86, 0.94, 0);
      rudolphSprite.scale.set(0.92, 0.92, 1);
      deer.add(rudolphSprite);
    }

    return { group: deer, frontLegs, backLegs, rudolphSprite };
  }

  function createSantaFlyby() {
    santaGroup = new THREE.Group();
    santaGroup.visible = false;
    // Scale so the full sleigh + 4 reindeer silhouette spans clearly across the moon disc
    santaGroup.scale.setScalar(1.22);

    const silhouetteMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x090e1c,
        fog: false,
      })
    );
    const sleighAccentMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x261018,
        fog: false,
      })
    );
    const goldReinMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf7cf6c,
        fog: false,
      })
    );
    const santaRedMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x5c1118,
        fog: false,
      })
    );
    const whiteTrimMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xeaf0ff,
        fog: false,
      })
    );

    // --- Sleigh ---
    const sleigh = new THREE.Group();
    sleigh.position.set(-2.35, 0, 0);

    // Curved runners (left & right)
    for (const side of [-0.36, 0.36]) {
      const runnerBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.25, 0.08, 0.07)), goldReinMat);
      runnerBase.position.set(0, 0.08, side);
      sleigh.add(runnerBase);

      const runnerCurl = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.24, 0.04, 6, 12, Math.PI * 1.15)), goldReinMat);
      runnerCurl.position.set(1.12, 0.32, side);
      runnerCurl.rotation.z = -Math.PI * 0.55;
      sleigh.add(runnerCurl);

      // Struts
      for (const sx of [-0.65, 0.55]) {
        const strut = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.34, 0.06)), silhouetteMat);
        strut.position.set(sx, 0.26, side);
        sleigh.add(strut);
      }
    }

    // Sleigh body + high curved back + front dashboard
    const hull = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 0.54, 0.82)), sleighAccentMat);
    hull.position.set(-0.05, 0.62, 0);
    sleigh.add(hull);

    const backrest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.72, 0.84)), silhouetteMat);
    backrest.position.set(-0.88, 0.92, 0);
    backrest.rotation.z = 0.25;
    sleigh.add(backrest);

    const frontCurl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.52, 0.82)), silhouetteMat);
    frontCurl.position.set(0.82, 0.82, 0);
    frontCurl.rotation.z = -0.35;
    sleigh.add(frontCurl);

    // Bulging gift sack behind Santa
    const sack = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.46, 10, 10)), silhouetteMat);
    sack.scale.set(1.05, 1.15, 0.92);
    sack.position.set(-0.48, 1.14, 0);
    sleigh.add(sack);

    // Santa Claus silhouette seated in the sleigh
    const santaTorso = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.36, 10, 10)), santaRedMat);
    santaTorso.scale.set(0.95, 1.15, 0.95);
    santaTorso.position.set(0.24, 1.06, 0);
    sleigh.add(santaTorso);

    const santaHead = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.2, 10, 10)), silhouetteMat);
    santaHead.position.set(0.28, 1.48, 0);
    sleigh.add(santaHead);

    const beard = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.14, 0.26, 8)), whiteTrimMat);
    beard.position.set(0.42, 1.34, 0);
    beard.rotation.z = Math.PI + 0.32;
    sleigh.add(beard);

    // Iconic pointed Santa hat + pom-pom
    const hatCone = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.21, 0.44, 8)), santaRedMat);
    hatCone.position.set(0.16, 1.76, 0);
    hatCone.rotation.z = 0.45;
    sleigh.add(hatCone);

    const hatPom = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.075, 8, 8)), whiteTrimMat);
    hatPom.position.set(-0.02, 1.92, 0);
    sleigh.add(hatPom);

    // Raised waving arm
    const santaArm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.46, 0.14)), silhouetteMat);
    santaArm.position.set(0.42, 1.32, 0.22);
    santaArm.rotation.z = -0.58;
    sleigh.add(santaArm);

    santaGroup.add(sleigh);

    // --- 4 Leaping Reindeer Team (Rudolph leads at the front!) ---
    const reindeerOffsets = [
      { x: 0.25, y: 0.22, z: -0.22, phase: 0.0, rudolph: false },
      { x: 1.55, y: 0.32, z: 0.22, phase: 1.15, rudolph: false },
      { x: 2.85, y: 0.42, z: -0.2, phase: 2.3, rudolph: false },
      { x: 4.18, y: 0.54, z: 0.05, phase: 3.45, rudolph: true },
    ];

    for (const cfg of reindeerOffsets) {
      const entry = buildReindeer(silhouetteMat, cfg.rudolph);
      entry.group.position.set(cfg.x, cfg.y, cfg.z);
      santaGroup.add(entry.group);
      reindeerEntries.push({
        ...entry,
        baseY: cfg.y,
        phase: cfg.phase,
      });
    }

    // Golden reins connecting sleigh to the reindeer team
    const reinPoints = [
      new THREE.Vector3(-1.85, 1.12, 0),
      new THREE.Vector3(0.45, 0.82, -0.15),
      new THREE.Vector3(1.75, 0.92, 0.15),
      new THREE.Vector3(3.05, 1.02, -0.14),
      new THREE.Vector3(4.45, 1.18, 0.05),
    ];
    const reinCurve = new THREE.CatmullRomCurve3(reinPoints);
    const reinGeo = trackGeo(new THREE.TubeGeometry(reinCurve, 24, 0.025, 5, false));
    santaGroup.add(new THREE.Mesh(reinGeo, goldReinMat));

    root.add(santaGroup);

    // --- Magical Gold Stardust Trail ---
    const dustCount = isCompactDevice ? 28 : 48;
    const dustPositions = new Float32Array(dustCount * 3);
    const dustColors = new Float32Array(dustCount * 3);
    const dustParticles = [];

    for (let i = 0; i < dustCount; i++) {
      dustPositions[i * 3] = 0;
      dustPositions[i * 3 + 1] = -999;
      dustPositions[i * 3 + 2] = 0;
      dustParticles.push({
        age: 1,
        maxAge: 1,
        pos: new THREE.Vector3(0, -999, 0),
        vel: new THREE.Vector3(),
      });
    }

    const dustGeo = trackGeo(new THREE.BufferGeometry());
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    dustGeo.setAttribute('color', new THREE.BufferAttribute(dustColors, 3));

    const dustMat = trackMat(
      new THREE.PointsMaterial({
        size: isCompactDevice ? 1.05 : 0.95,
        map: warmGlowTex,
        vertexColors: true,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );

    const dustPoints = new THREE.Points(dustGeo, dustMat);
    dustPoints.frustumCulled = false;
    root.add(dustPoints);

    stardustSystem = {
      geo: dustGeo,
      particles: dustParticles,
      cursor: 0,
      emitAccum: 0,
    };
  }

  function updateSantaFlyby(dt, elapsed) {
    if (santaState.phase === 'IDLE') {
      santaState.cooldown -= dt;
      if (santaState.cooldown <= 0) {
        santaState.phase = 'FLYING';
        santaState.progress = 0;
        santaState.flybyCount += 1;
        santaGroup.visible = true;
      }
    } else if (santaState.phase === 'FLYING') {
      santaState.progress += dt / santaState.duration;
      if (santaState.progress >= 1) {
        santaState.phase = 'IDLE';
        santaState.progress = 0;
        santaState.cooldown = 20 + Math.random() * 12;
        santaGroup.visible = false;
      } else {
        const p = santaState.progress;
        // Glide left-to-right on a gentle upward arc directly across the moon disc
        const x = moonPassCenter.x + THREE.MathUtils.lerp(-20, 20, p);
        const y =
          moonPassCenter.y +
          THREE.MathUtils.lerp(-3.1, 4.1, p) +
          Math.sin(p * Math.PI) * 1.1 +
          Math.sin(elapsed * 4.8) * 0.14;
        const z = moonPassCenter.z + THREE.MathUtils.lerp(-1.2, 1.2, p);

        santaGroup.position.set(x, y, z);
        // Gentle upward pitch following the arc
        const slopePitch = 0.16 + Math.cos(p * Math.PI) * 0.08;
        santaGroup.rotation.set(0, -0.08, slopePitch);

        // Animate galloping reindeer wave
        for (const deer of reindeerEntries) {
          const gallop = elapsed * 9.5 + deer.phase;
          deer.group.position.y = deer.baseY + Math.sin(gallop) * 0.18;
          deer.group.rotation.z = Math.cos(gallop) * 0.14;
          deer.frontLegs.rotation.z = Math.sin(gallop) * 0.72 + 0.25;
          deer.backLegs.rotation.z = -Math.sin(gallop) * 0.72 - 0.2;
          if (deer.rudolphSprite) {
            const pulse = 0.85 + Math.sin(elapsed * 12) * 0.2;
            deer.rudolphSprite.scale.set(pulse, pulse, 1);
          }
        }

        // Emit golden stardust sparkles behind sleigh runners
        stardustSystem.emitAccum += dt * (isCompactDevice ? 16 : 28);
        while (stardustSystem.emitAccum >= 1) {
          stardustSystem.emitAccum -= 1;
          const pt = stardustSystem.particles[stardustSystem.cursor];
          stardustSystem.cursor = (stardustSystem.cursor + 1) % stardustSystem.particles.length;
          pt.age = 0;
          pt.maxAge = 0.95 + Math.random() * 0.65;
          pt.pos.set(
            x - 2.9 + (Math.random() - 0.5) * 0.9,
            y + 0.1 + (Math.random() - 0.5) * 0.7,
            z + (Math.random() - 0.5) * 0.6
          );
          pt.vel.set(
            -1.4 - Math.random() * 1.4,
            -0.85 - Math.random() * 0.8,
            (Math.random() - 0.5) * 0.5
          );
        }
      }
    }

    // Always update active stardust particles so the trail finishes fading even after IDLE
    const posArr = stardustSystem.geo.attributes.position.array;
    const colArr = stardustSystem.geo.attributes.color.array;
    let needsUpdate = false;
    for (let i = 0; i < stardustSystem.particles.length; i++) {
      const pt = stardustSystem.particles[i];
      if (pt.age < pt.maxAge) {
        pt.age += dt;
        pt.pos.addScaledVector(pt.vel, dt);
        const life = Math.max(0, 1 - pt.age / pt.maxAge);
        posArr[i * 3] = pt.pos.x;
        posArr[i * 3 + 1] = pt.pos.y;
        posArr[i * 3 + 2] = pt.pos.z;
        // Warm gold fading to amber
        colArr[i * 3] = life * 1.0;
        colArr[i * 3 + 1] = life * 0.84;
        colArr[i * 3 + 2] = life * 0.36;
        needsUpdate = true;
      } else if (posArr[i * 3 + 1] > -500) {
        posArr[i * 3 + 1] = -999;
        colArr[i * 3] = 0;
        colArr[i * 3 + 1] = 0;
        colArr[i * 3 + 2] = 0;
        needsUpdate = true;
      }
    }
    if (needsUpdate) {
      stardustSystem.geo.attributes.position.needsUpdate = true;
      stardustSystem.geo.attributes.color.needsUpdate = true;
    }
  }

  // ---------------------------------------------------------------------------
  // 4. Living Distant Background (Mountains, Foothills, Cottages, Lights, Train)
  // ---------------------------------------------------------------------------
  const flickeringWindows = [];
  const distantSmokePuffs = [];
  let valleyLightsMat = null;
  let distantCottageCount = 0;

  // Holiday Express Train state
  let trainCurve = null;
  let trainProgress = 0.14;
  const trainVehicles = [];
  const trainSteamPuffs = [];
  let trainSteamCursor = 0;
  let trainSteamAccum = 0;
  const _trainPos = new THREE.Vector3();
  const _trainTan = new THREE.Vector3();
  const _trainLookTarget = new THREE.Vector3();

  function buildLivingBackground() {
    const rand = seededRandom(20261224);

    // --- 4a. Snow-Capped Alpine Mountain Ring ---
    const mountainRockMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x22304c,
        roughness: 0.94,
      })
    );
    const mountainSnowMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xdce8fa,
        emissive: 0x1a2a46,
        emissiveIntensity: 0.32,
        roughness: 0.85,
      })
    );
    const distantRidgeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x192640,
        roughness: 0.96,
      })
    );

    // Rounded clay-style peaks: one unit profile, scaled per peak, drawn as instances.
    const peakSegs = isCompactDevice ? 14 : 24;
    // Sloped base, rounded top.
    const peakRadiusAt = (t) => Math.pow(1 - t, 1.3) * (1 + 2.2 * t * t);
    const peakProfile = (from, grow) => {
      const pts = [];
      for (let k = 0; k <= 16; k++) {
        const t = from + (1 - from) * (k / 16);
        const g = 1 + (grow - 1) * Math.min(k / 3, 1);
        pts.push(new THREE.Vector2(Math.max(peakRadiusAt(t) * g, 0.001), t));
      }
      return pts;
    };
    const peakBodyGeo = trackGeo(new THREE.LatheGeometry(peakProfile(0, 1), peakSegs));
    const peakCapGeo = trackGeo(new THREE.LatheGeometry(peakProfile(0.52, 1.04), peakSegs));

    const peakCount = 26;
    const outerPeakCount = 16;
    const peakBodies = new THREE.InstancedMesh(peakBodyGeo, mountainRockMat, peakCount);
    const peakCaps = new THREE.InstancedMesh(peakCapGeo, mountainSnowMat, peakCount);
    const ridges = new THREE.InstancedMesh(peakBodyGeo, distantRidgeMat, outerPeakCount);
    const pm = new THREE.Matrix4();
    const pq = new THREE.Quaternion();
    const yAxis = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < peakCount; i++) {
      const angle = (i / peakCount) * Math.PI * 2 + (rand() - 0.5) * 0.12;
      const dist = 73 + rand() * 13;
      const height = 18 + rand() * 17;
      const radius = 12 + rand() * 9;
      pq.setFromAxisAngle(yAxis, rand() * Math.PI * 2);
      pm.compose(new THREE.Vector3(Math.sin(angle) * dist, -1.5, Math.cos(angle) * dist), pq, new THREE.Vector3(radius, height, radius));
      peakBodies.setMatrixAt(i, pm);
      peakCaps.setMatrixAt(i, pm);
    }
    for (let i = 0; i < outerPeakCount; i++) {
      const angle = ((i + 0.5) / outerPeakCount) * Math.PI * 2;
      const dist = 88 + rand() * 8;
      const height = 24 + rand() * 16;
      const radius = 16 + rand() * 9;
      pq.setFromAxisAngle(yAxis, rand() * Math.PI);
      pm.compose(new THREE.Vector3(Math.sin(angle) * dist, -2, Math.cos(angle) * dist), pq, new THREE.Vector3(radius, height * 0.95, radius));
      ridges.setMatrixAt(i, pm);
    }
    for (const mesh of [peakBodies, peakCaps, ridges]) {
      mesh.computeBoundingSphere();
      root.add(mesh);
    }

    // --- 4b. Gentle Snowy Foothill Slopes (lifts distant town above perimeter pines) ---
    const foothillSnowMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xcfe0f5,
        emissive: 0x101c33,
        emissiveIntensity: 0.22,
        roughness: 0.9,
      })
    );

    const hillConfigs = [
      { angle: Math.PI, dist: 50, rx: 28, ry: 8.5, rz: 16 },      // North slope (behind Ross & tree)
      { angle: Math.PI - 0.62, dist: 52, rx: 24, ry: 9.2, rz: 16 }, // NW slope (below moon)
      { angle: Math.PI + 0.62, dist: 52, rx: 24, ry: 8.8, rz: 16 }, // NE slope
      { angle: -Math.PI * 0.5, dist: 50, rx: 22, ry: 7.4, rz: 15 }, // West slope
      { angle: Math.PI * 0.5, dist: 50, rx: 22, ry: 7.4, rz: 15 },  // East slope
      { angle: 0.58, dist: 52, rx: 22, ry: 6.5, rz: 14 },           // SE slope
      { angle: -0.58, dist: 52, rx: 22, ry: 6.5, rz: 14 },          // SW slope
    ];

    const hillGeo = trackGeo(new THREE.SphereGeometry(1, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55));
    for (const h of hillConfigs) {
      const hill = new THREE.Mesh(hillGeo, foothillSnowMat);
      hill.position.set(Math.sin(h.angle) * h.dist, -1.2, Math.cos(h.angle) * h.dist);
      hill.scale.set(h.rx, h.ry, h.rz);
      hill.rotation.y = h.angle;
      root.add(hill);
    }

    // Helper to approximate hillside elevation so cottages sit naturally on the snowy slopes
    function sampleHillHeight(x, z) {
      let maxY = 1.6;
      for (const h of hillConfigs) {
        const hx = Math.sin(h.angle) * h.dist;
        const hz = Math.cos(h.angle) * h.dist;
        const dx = x - hx;
        const dz = z - hz;
        const normDist = Math.hypot(dx / h.rx, dz / h.rz);
        if (normDist < 0.96) {
          const y = -1.2 + Math.sqrt(Math.max(0, 1 - normDist * normDist)) * h.ry;
          if (y > maxY) maxY = y;
        }
      }
      return maxY;
    }

    // --- 4c. Distant Hillside Neighborhoods (22 Cozy Lit Cottages + Smoke) ---
    const cottageWallColors = [0x6f5a50, 0x5c6978, 0x7d6b5d, 0x5f5069, 0x785952];
    const cottageRoofColors = [0x2f3b52, 0x4a2f38, 0x26443d, 0x3f334f];
    // Gable cottage: pentagon walls, two roof slabs, a snow layer on each slab.
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-1.15, 0);
    gableShape.lineTo(1.15, 0);
    gableShape.lineTo(1.15, 1.45);
    gableShape.lineTo(0, 2.3);
    gableShape.lineTo(-1.15, 1.45);
    gableShape.closePath();
    const cottageBodyGeo = trackGeo(
      new THREE.ExtrudeGeometry(gableShape, { depth: 1.8, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2 })
    );
    cottageBodyGeo.translate(0, 0, -0.9);
    const roofPitch = Math.atan2(0.85, 1.15);
    const slabLen = Math.hypot(1.15, 0.85) + 0.4;
    const cottageRoofGeo = trackGeo(rbox(slabLen, 0.16, 2.3, 0.06));
    const cottageSnowRoofGeo = trackGeo(rbox(slabLen - 0.05, 0.16, 2.2, 0.08));
    const chimneyGeo = trackGeo(rbox(0.34, 0.9, 0.34, 0.06));
    const windowGeo = trackGeo(new THREE.PlaneGeometry(0.42, 0.48));
    const smokeGeo = trackGeo(new THREE.SphereGeometry(0.28, 7, 7));

    // Clustered angles framing the northern, western, eastern, and southern slopes
    const cottageSpecs = [
      // Northern hillside cluster (visible directly behind the Christmas tree & Ross's study)
      { angle: Math.PI - 0.26, dist: 45, scale: 1.05 },
      { angle: Math.PI - 0.11, dist: 50, scale: 0.95 },
      { angle: Math.PI + 0.08, dist: 47, scale: 1.08 },
      { angle: Math.PI + 0.24, dist: 52, scale: 0.92 },
      { angle: Math.PI + 0.38, dist: 46, scale: 1.0 },
      // Northwest moonlit hillside cluster
      { angle: Math.PI - 0.54, dist: 44, scale: 1.1 },
      { angle: Math.PI - 0.68, dist: 49, scale: 0.96 },
      { angle: Math.PI - 0.82, dist: 54, scale: 0.88 },
      { angle: Math.PI - 0.96, dist: 46, scale: 1.02 },
      // Northeast hillside cluster
      { angle: Math.PI + 0.56, dist: 44, scale: 1.06 },
      { angle: Math.PI + 0.72, dist: 50, scale: 0.95 },
      { angle: Math.PI + 0.88, dist: 54, scale: 0.9 },
      { angle: Math.PI + 1.02, dist: 45, scale: 1.04 },
      // Western valley cluster
      { angle: -Math.PI * 0.5 - 0.18, dist: 46, scale: 1.0 },
      { angle: -Math.PI * 0.5 + 0.05, dist: 51, scale: 0.94 },
      { angle: -Math.PI * 0.5 + 0.26, dist: 47, scale: 1.02 },
      // Eastern valley cluster
      { angle: Math.PI * 0.5 - 0.22, dist: 47, scale: 1.0 },
      { angle: Math.PI * 0.5 + 0.04, dist: 51, scale: 0.94 },
      { angle: Math.PI * 0.5 + 0.25, dist: 46, scale: 1.05 },
      // Southern flanking hills
      { angle: 0.55, dist: 48, scale: 0.98 },
      { angle: -0.55, dist: 48, scale: 0.98 },
      { angle: -0.78, dist: 53, scale: 0.9 },
    ];

    distantCottageCount = cottageSpecs.length;

    // Walls and roofs of every cottage merge into a few meshes; windows and smoke stay per cottage.
    const cottageShells = new THREE.Group();
    const shellMats = new Map();
    const shellMat = (color) => {
      if (!shellMats.has(color)) {
        shellMats.set(color, trackMat(new THREE.MeshStandardMaterial({ color, roughness: 0.9 })));
      }
      return shellMats.get(color);
    };

    cottageSpecs.forEach((spec, idx) => {
      const cx = Math.sin(spec.angle) * spec.dist;
      const cz = Math.cos(spec.angle) * spec.dist;
      const cy = sampleHillHeight(cx, cz) - 0.35;

      const house = new THREE.Group();
      house.position.set(cx, cy, cz);
      house.rotation.y = Math.atan2(-cx, -cz) + (rand() - 0.5) * 0.45;
      house.scale.setScalar(spec.scale);

      const wallMat = shellMat(cottageWallColors[idx % cottageWallColors.length]);
      const roofMat = shellMat(cottageRoofColors[idx % cottageRoofColors.length]);
      const shell = new THREE.Group();
      shell.position.copy(house.position);
      shell.rotation.copy(house.rotation);
      shell.scale.copy(house.scale);
      cottageShells.add(shell);

      const body = new THREE.Mesh(cottageBodyGeo, wallMat);
      shell.add(body);

      for (const side of [-1, 1]) {
        const cx = side * 0.575;
        const roof = new THREE.Mesh(cottageRoofGeo, roofMat);
        roof.position.set(cx + side * 0.05, 1.92, 0);
        roof.rotation.z = -side * roofPitch;
        shell.add(roof);
        const snowRoof = new THREE.Mesh(cottageSnowRoofGeo, foothillSnowMat);
        snowRoof.position.set(cx + side * 0.03, 2.06, 0);
        snowRoof.rotation.z = -side * roofPitch;
        shell.add(snowRoof);
      }

      const chimney = new THREE.Mesh(chimneyGeo, wallMat);
      chimney.position.set(0.62, 2.3, -0.3);
      shell.add(chimney);

      // Warm glowing front windows (each with subtle fireplace flicker)
      const isWarmAmber = idx % 3 !== 0;
      const winMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: isWarmAmber ? 0xffcf70 : 0xffe49e,
        })
      );
      for (const wx of [-0.55, 0.55]) {
        const win = new THREE.Mesh(windowGeo, winMat);
        win.position.set(wx, 0.8, 1.0);
        house.add(win);
      }

      // Soft window halo sprite so distant lit cottages read warmly through winter air
      const halo = new THREE.Sprite(
        trackMat(
          new THREE.SpriteMaterial({
            map: warmGlowTex,
            color: 0xffc66b,
            transparent: true,
            opacity: 0.36,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        )
      );
      halo.position.set(0, 0.95, 1.15);
      halo.scale.set(2.4, 1.8, 1);
      house.add(halo);

      flickeringWindows.push({
        winMat,
        haloMat: halo.material,
        baseColor: new THREE.Color(isWarmAmber ? 0xffcf70 : 0xffe49e),
        phase: rand() * Math.PI * 2,
        speed: 2.2 + rand() * 3.4,
      });

      // Rising chimney smoke wisps on half of the hillside cottages
      if (idx % 2 === 0) {
        const puffCount = isCompactDevice ? 2 : 3;
        for (let p = 0; p < puffCount; p++) {
          const puffMat = trackMat(
            new THREE.MeshBasicMaterial({
              color: 0xdbe6f8,
              transparent: true,
              opacity: 0.18,
              depthWrite: false,
            })
          );
          const puff = new THREE.Mesh(smokeGeo, puffMat);
          puff.position.set(0.62, 3.1, -0.3);
          puff.userData.live = true;
          house.add(puff);
          distantSmokePuffs.push({
            mesh: puff,
            offset: p / puffCount + rand() * 0.2,
          });
        }
      }

      bakeStatic(house);
      root.add(house);
    });
    root.add(bakeStatic(cottageShells));

    // --- 4d. Twinkling Distant Valley Streetlights & Holiday Lights ---
    const lightCount = isCompactDevice ? 85 : 145;
    const lightPositions = new Float32Array(lightCount * 3);
    const lightColors = new Float32Array(lightCount * 3);
    const lightPalette = [
      new THREE.Color(0xffcf70), // warm streetlamp gold
      new THREE.Color(0xffb347), // cozy amber
      new THREE.Color(0xfff0c2), // cream bulb
      new THREE.Color(0xff7a6b), // distant holiday red
      new THREE.Color(0x7be0a8), // distant holiday emerald
    ];

    for (let i = 0; i < lightCount; i++) {
      const angle = rand() * Math.PI * 2;
      const dist = 39 + rand() * 24;
      const lx = Math.sin(angle) * dist;
      const lz = Math.cos(angle) * dist;
      const ly = sampleHillHeight(lx, lz) + 0.55 + rand() * 1.4;

      lightPositions[i * 3] = lx;
      lightPositions[i * 3 + 1] = ly;
      lightPositions[i * 3 + 2] = lz;

      // 80% warm gold/amber streetlights, 20% festive holiday accents
      const col = i % 5 === 0 ? lightPalette[3 + (i % 2)] : lightPalette[i % 3];
      lightColors[i * 3] = col.r;
      lightColors[i * 3 + 1] = col.g;
      lightColors[i * 3 + 2] = col.b;
    }

    const valleyLightsGeo = trackGeo(new THREE.BufferGeometry());
    valleyLightsGeo.setAttribute('position', new THREE.BufferAttribute(lightPositions, 3));
    valleyLightsGeo.setAttribute('color', new THREE.BufferAttribute(lightColors, 3));

    valleyLightsMat = trackMat(
      new THREE.PointsMaterial({
        size: isCompactDevice ? 1.45 : 1.25,
        map: warmGlowTex,
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    root.add(new THREE.Points(valleyLightsGeo, valleyLightsMat));

    // --- 4e. Cozy Illuminated Holiday Express Train on Hillside Loop ---
    buildHolidayTrain(sampleHillHeight);
  }

  function buildHolidayTrain(sampleHillHeight) {
    // Smooth closed loop encircling the valley on the elevated hillside slopes (r ≈ 44..50)
    const loopPts = [];
    const segs = 20;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const r = 46.5 + Math.sin(a * 2 + 0.4) * 2.6;
      const x = Math.sin(a) * r;
      const z = Math.cos(a) * r;
      // Keep the northern/visible stretch elevated (~6.8..8.2m) so the train glides cleanly above perimeter trees
      const hillY = sampleHillHeight(x, z);
      const y = Math.max(hillY + 0.35, 6.4 + Math.cos(a - Math.PI) * 1.4);
      loopPts.push(new THREE.Vector3(x, y, z));
    }
    trainCurve = new THREE.CatmullRomCurve3(loopPts, true, 'catmullrom', 0.5);

    // Subtle alpine railway viaduct & track bed
    const railTrackGeo = trackGeo(new THREE.TubeGeometry(trainCurve, 96, 0.22, 6, true));
    const railTrackMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x2c3242,
        roughness: 0.9,
      })
    );
    root.add(new THREE.Mesh(railTrackGeo, railTrackMat));

    // Wooden/stone viaduct trestle pillars around the elevated loop
    const pillarMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b353c,
        roughness: 0.92,
      })
    );
    const pillarGeo = trackGeo(new THREE.BoxGeometry(0.45, 7.5, 0.45));
    const pillarCount = 32;
    for (let i = 0; i < pillarCount; i++) {
      const pt = trainCurve.getPointAt(i / pillarCount);
      const pillar = new THREE.Mesh(pillarGeo, pillarMat);
      pillar.position.set(pt.x, pt.y - 3.85, pt.z);
      root.add(pillar);
    }

    // Shared train materials
    const locoMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1b2333,
        roughness: 0.55,
        metalness: 0.45,
      })
    );
    const brassMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd9a84e,
        roughness: 0.35,
        metalness: 0.65,
      })
    );
    const trainWindowMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffe28a,
      })
    );
    const snowCapMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe6f0fc,
        roughness: 0.85,
      })
    );

    // --- Locomotive ---
    const loco = new THREE.Group();

    const boiler = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.58, 0.58, 2.3, 12)), locoMat);
    boiler.rotation.x = Math.PI / 2;
    boiler.position.set(0, 0.95, 0.35);
    loco.add(boiler);

    const chassis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.25, 0.42, 3.4)), locoMat);
    chassis.position.set(0, 0.42, -0.05);
    loco.add(chassis);

    const cab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.32, 1.25, 1.18)), locoMat);
    cab.position.set(0, 1.18, -1.05);
    loco.add(cab);

    const cabRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.44, 0.16, 1.32)), snowCapMat);
    cabRoof.position.set(0, 1.86, -1.05);
    loco.add(cabRoof);

    // Warm lit cab windows
    for (const side of [-0.67, 0.67]) {
      const cabWin = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.68, 0.52)), trainWindowMat);
      cabWin.position.set(side, 1.28, -1.05);
      cabWin.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      loco.add(cabWin);
    }

    // Smokestack + brass rim
    const stack = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.16, 0.85, 10)), locoMat);
    stack.position.set(0, 1.75, 1.05);
    loco.add(stack);

    const stackRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.23, 0.04, 6, 12)), brassMat);
    stackRim.rotation.x = Math.PI / 2;
    stackRim.position.set(0, 2.15, 1.05);
    loco.add(stackRim);

    // Warm golden headlight + volumetric beam cone
    const lamp = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.22, 10, 10)), trainWindowMat);
    lamp.position.set(0, 1.02, 1.56);
    loco.add(lamp);

    const headlightGlow = new THREE.Sprite(
      trackMat(
        new THREE.SpriteMaterial({
          map: warmGlowTex,
          color: 0xffdf8c,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      )
    );
    headlightGlow.position.set(0, 1.02, 1.75);
    headlightGlow.scale.set(2.8, 2.8, 1);
    loco.add(headlightGlow);

    const beamGeo = trackGeo(new THREE.ConeGeometry(1.65, 6.2, 12, 1, true));
    beamGeo.translate(0, -3.1, 0);
    beamGeo.rotateX(-Math.PI / 2);
    const beamMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffe49c,
        transparent: true,
        opacity: 0.16,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(0, 1.0, 1.62);
    loco.add(beam);

    root.add(loco);
    trainVehicles.push({ group: loco, offset: 0, isLoco: true });

    // --- 4 Festive Passenger Coaches with Warm Glowing Windows ---
    const coachColors = [0x7d1f2b, 0x1e4d3a, 0x7d1f2b, 0x263f63];
    const coachBodyGeo = trackGeo(new THREE.BoxGeometry(1.24, 1.18, 3.05));
    const coachRoofGeo = trackGeo(new THREE.BoxGeometry(1.34, 0.2, 3.16));
    const coachWinGeo = trackGeo(new THREE.PlaneGeometry(0.56, 0.48));

    for (let c = 0; c < 4; c++) {
      const coach = new THREE.Group();
      const bodyMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: coachColors[c % coachColors.length],
          roughness: 0.65,
        })
      );

      const body = new THREE.Mesh(coachBodyGeo, bodyMat);
      body.position.y = 0.88;
      coach.add(body);

      const roof = new THREE.Mesh(coachRoofGeo, snowCapMat);
      roof.position.y = 1.54;
      coach.add(roof);

      // 3 warm glowing windows along each side
      for (const side of [-0.635, 0.635]) {
        for (const wz of [-0.95, 0, 0.95]) {
          const w = new THREE.Mesh(coachWinGeo, trainWindowMat);
          w.position.set(side, 0.98, wz);
          w.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
          coach.add(w);
        }
      }

      // Subtle warm glow aura around each coach
      const coachGlow = new THREE.Sprite(
        trackMat(
          new THREE.SpriteMaterial({
            map: warmGlowTex,
            color: 0xffcc66,
            transparent: true,
            opacity: 0.34,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        )
      );
      coachGlow.position.set(0, 1.0, 0);
      coachGlow.scale.set(3.6, 2.2, 1);
      coach.add(coachGlow);

      root.add(coach);
      trainVehicles.push({ group: coach, offset: (c + 1) * 0.0132, isLoco: false });
    }

    // --- Puffing White Steam Pool for the Locomotive ---
    const steamCount = isCompactDevice ? 10 : 16;
    const steamGeo = trackGeo(new THREE.SphereGeometry(0.42, 8, 8));
    for (let i = 0; i < steamCount; i++) {
      const mat = trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xedf4ff,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        })
      );
      const mesh = new THREE.Mesh(steamGeo, mat);
      mesh.visible = false;
      root.add(mesh);
      trainSteamPuffs.push({
        mesh,
        mat,
        age: 1,
        maxAge: 1,
        vel: new THREE.Vector3(),
      });
    }
  }

  function updateLivingBackground(dt, elapsed) {
    // 1. Subtle fireplace flicker in distant hillside cottage windows
    for (const w of flickeringWindows) {
      const flicker = 0.86 + Math.sin(elapsed * w.speed + w.phase) * 0.1 + Math.sin(elapsed * w.speed * 2.3 + w.phase) * 0.04;
      w.winMat.color.copy(w.baseColor).multiplyScalar(flicker);
      w.haloMat.opacity = 0.28 + (flicker - 0.8) * 0.55;
    }

    // 2. Soft rising smoke wisps on distant hillside cottages
    for (const puff of distantSmokePuffs) {
      const cycle = (elapsed * 0.2 + puff.offset) % 1;
      puff.mesh.position.y = 3.05 + cycle * 2.1;
      puff.mesh.position.x = 0.62 + Math.sin(cycle * Math.PI * 2 + elapsed * 0.8) * 0.24;
      puff.mesh.scale.setScalar(0.65 + cycle * 1.15);
      puff.mesh.material.opacity = (1 - cycle) * 0.22;
    }

    // 3. Gentle twinkle of valley lights
    if (valleyLightsMat) {
      valleyLightsMat.opacity = 0.84 + Math.sin(elapsed * 2.4) * 0.1;
    }

    // 4. Advance Holiday Express Train smoothly around the alpine loop
    if (trainCurve) {
      trainProgress = (trainProgress + dt * 0.0115) % 1;

      for (const vehicle of trainVehicles) {
        const u = (trainProgress - vehicle.offset + 1) % 1;
        trainCurve.getPointAt(u, _trainPos);
        trainCurve.getTangentAt(u, _trainTan);

        vehicle.group.position.copy(_trainPos);
        _trainLookTarget.copy(_trainPos).add(_trainTan);
        vehicle.group.lookAt(_trainLookTarget);

        // Emit steam puffs from the locomotive smokestack
        if (vehicle.isLoco) {
          trainSteamAccum += dt * (isCompactDevice ? 3.5 : 5.5);
          if (trainSteamAccum >= 1) {
            trainSteamAccum -= 1;
            const puff = trainSteamPuffs[trainSteamCursor];
            trainSteamCursor = (trainSteamCursor + 1) % trainSteamPuffs.length;
            puff.age = 0;
            puff.maxAge = 2.4 + Math.random() * 0.8;
            puff.mesh.visible = true;
            puff.mesh.position.copy(_trainPos).add(new THREE.Vector3(0, 2.25, 0)).addScaledVector(_trainTan, 1.0);
            puff.vel.set(
              (Math.random() - 0.5) * 0.45 - _trainTan.x * 0.4,
              1.05 + Math.random() * 0.35,
              (Math.random() - 0.5) * 0.45 - _trainTan.z * 0.4
            );
          }
        }
      }

      // Update active train steam puffs
      for (const puff of trainSteamPuffs) {
        if (puff.age < puff.maxAge) {
          puff.age += dt;
          const t = puff.age / puff.maxAge;
          if (t >= 1) {
            puff.mesh.visible = false;
            continue;
          }
          puff.mesh.position.addScaledVector(puff.vel, dt);
          puff.mesh.scale.setScalar(0.65 + t * 2.2);
          puff.mat.opacity = (1 - t) * 0.42;
        }
      }
    }
  }

  // Build all four atmospheric backdrop systems
  buildMilkyWay();
  createShootingStarSystem();
  createSantaFlyby();
  buildLivingBackground();

  return {
    update(dt, elapsed) {
      if (milkyWayRibbonMat) {
        milkyWayRibbonMat.opacity = 0.84 + Math.sin(elapsed * 0.35) * 0.06;
      }
      if (milkyWayStarsMat) {
        milkyWayStarsMat.opacity = 0.86 + Math.sin(elapsed * 0.65 + 1.2) * 0.08;
      }
      updateShootingStars(dt);
      updateSantaFlyby(dt, elapsed);
      updateLivingBackground(dt, elapsed);
    },

    getDebugState() {
      return {
        milkyWayVisible: Boolean(milkyWayRibbonMat),
        shootingStarsActive: shootingStars.filter((s) => s.active).length,
        santaPhase: santaState.phase,
        santaCooldown: Number(santaState.cooldown.toFixed(2)),
        santaProgress: Number(santaState.progress.toFixed(3)),
        santaFlybyCount: santaState.flybyCount,
        trainProgress: Number(trainProgress.toFixed(3)),
        distantCottageCount,
      };
    },

    dispose() {
      scene.remove(root);
      for (const geo of disposableGeometries) geo.dispose();
      for (const mat of disposableMaterials) mat.dispose();
      for (const tex of disposableTextures) tex.dispose();
    },
  };
}
