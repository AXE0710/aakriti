import { Scene, PerspectiveCamera, WebGLRenderer, HemisphereLight, DirectionalLight, Group, GLTFLoader } from './assets/three-aquarium.js';

const tank = document.querySelector('.shoal');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

async function start() {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true });
  renderer.setClearColor(0, 0);
  renderer.domElement.className = 'aquarium-view';
  const scene = new Scene();
  const camera = new PerspectiveCamera(36, 1, 0.1, 20);
  camera.position.z = 4;
  scene.add(new HemisphereLight(0xfff5e2, 0x74aec2, 2.1));
  const key = new DirectionalLight(0xffeddb, 2);
  key.position.set(2, 4, 3);
  scene.add(key);
  const rim = new DirectionalLight(0xa2daff, 1.1);
  rim.position.set(-2, 3, -3);
  scene.add(rim);

  const loader = new GLTFLoader();
  const schoolAssetRequest = loader.loadAsync('./assets/small-fish.glb').catch(error => {
    console.warn('Small fish model unavailable', error);
    return null;
  });
  const asset = await loader.loadAsync('./assets/betta.glb');
  const swimmers = [0, 1].map(index => {
    const root = new Group();
    const fish = asset.scene.clone(true);
    fish.position.y = -0.387;
    root.add(fish);
    scene.add(root);
    const time = { value: 0 };
    const effort = { value: 0 };
    fish.traverse(part => {
      if (!part.isMesh) return;
      part.material = part.material.clone();
      part.material.roughness = 0.38;
      part.material.onBeforeCompile = shader => {
        shader.uniforms.swimTime = time;
        shader.uniforms.effort = effort;
        shader.vertexShader = 'varying vec3 fishPoint;\n' + 'uniform float swimTime, effort;\n' + shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           fishPoint = position;
           float tail = smoothstep(0.18, 0.99, 0.5 - position.x);
           float wave = swimTime * 4.1 + position.x * 6.5;
           transformed.z += tail * ((0.065 + 0.11 * effort) * sin(wave) + 0.016 * sin(wave * 1.6 + position.y * 12.0));
           transformed.y += tail * 0.022 * cos(wave);
           float paddle = exp(-pow(abs(position.x - 0.22) / 0.10, 2.0)
                              -pow(abs(position.y - 0.39) / 0.12, 2.0))
                        * smoothstep(0.053, 0.10, abs(position.z));
           float stroke = sin(swimTime * 8.2 + sign(position.z) * 0.6);
           transformed.x += paddle * 0.028 * stroke;
           transformed.z += paddle * sign(position.z) * 0.026 * cos(swimTime * 8.2);
           float fringe = smoothstep(0.12, 0.30, abs(position.y - 0.46));
           transformed.z += fringe * 0.028 * sin(wave + position.y * 16.0);`
        );
        shader.fragmentShader = 'varying vec3 fishPoint;\n' + shader.fragmentShader.replace(
          '#include <map_fragment>',
          `#include <map_fragment>
           vec3 texel = diffuseColor.rgb;
           float value = max(texel.r, max(texel.g, texel.b));
           float blueScales = smoothstep(0.06, 0.50, (texel.b - texel.r) / max(value, 0.001));
           float center = 0.47 + 0.14 * fishPoint.x;
           float trunk = smoothstep(-0.11, 0.02, fishPoint.x)
                       * (1.0 - smoothstep(0.085, 0.15, abs(fishPoint.y - center)));
           float scales = trunk * blueScales;
           float gold = smoothstep(0.02, 0.66, -fishPoint.x + 0.30 - fishPoint.y * 0.33);
           vec3 finColor = mix(vec3(0.79, 0.012, 0.018), vec3(1.0, 0.29, 0.012), gold);
           vec3 pigment = mix(finColor, vec3(0.014, 0.23, 0.96), scales);
           float face = smoothstep(0.30, 0.42, fishPoint.x);
           diffuseColor.rgb = mix(pigment * pow(value, 0.82), texel, face * 0.87);`
        ).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
           roughnessFactor = mix(0.57, 0.30, scales);`);
      };
    });
    return { root, time, effort, phase: index * 2.4 };
  });

  const schoolAsset = await schoolAssetRequest;
  const cursorSchool = schoolAsset ? Array.from({ length: 25 }, (_, index) => {
    const root = new Group();
    const model = schoolAsset.scene.clone(true);
    model.position.y = -0.393;
    root.add(model);
    const time = { value: 0 };
    model.traverse(part => {
      if (!part.isMesh) return;
      part.material = part.material.clone();
      part.material.roughness = 0.45;
      part.material.onBeforeCompile = shader => {
        shader.uniforms.schoolTime = time;
        shader.vertexShader = 'uniform float schoolTime;\n' + shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           float tail = smoothstep(0.08, 0.42, 0.5 - position.x);
           float wave = schoolTime * 7.0 + position.x * 13.0;
           transformed.z += tail * 0.025 * sin(wave);
           transformed.y += tail * 0.012 * cos(wave);`
        );
      };
    });
    root.visible = true;
    scene.add(root);
    return {
      root,
      time,
      phase: index * 1.13,
      positioned: false,
      x: innerWidth * (0.04 + Math.random() * 0.92),
      y: innerHeight * (0.12 + Math.random() * 0.74),
      vx: (Math.random() - 0.5) * 38,
      vy: (Math.random() - 0.5) * 38,
      wanderAngle: Math.random() * Math.PI * 2,
      wanderSpeed: 22 + Math.random() * 38,
      turnAt: performance.now() + 500 + Math.random() * 2600,
      followBack: 20 + Math.floor(index / 5) * 26 + Math.random() * 9,
      followSide: (index % 5 - 2) * 26 + (Math.random() - 0.5) * 10,
      depth: -0.24 - Math.random() * 0.62,
      size: 0.039 + Math.random() * 0.023
    };
  }) : [];

  let elapsed = 0;
  let last = 0;
  const trail = [];
  let destination = 0;
  let following = 0;
  let swimSpeed = 0;
  let extraBeats = 0;
  let previousScroll = 0;
  const cursor = { x: 0, y: 0, lastX: 0, lastY: 0, heading: 0, active: false };
  let cursorHideTimer;
  function rememberPointer(event) {
    const x = event.clientX;
    const y = event.clientY;
    if (cursor.active && Math.hypot(x - cursor.lastX, y - cursor.lastY) > 1.5) {
      cursor.heading = Math.atan2(y - cursor.lastY, x - cursor.lastX);
    } else if (!cursor.active) {
      cursor.heading = 0;
    }
    cursor.x = cursor.lastX = x;
    cursor.y = cursor.lastY = y;
    cursor.active = true;
    clearTimeout(cursorHideTimer);
    if (event.pointerType === 'touch') cursorHideTimer = setTimeout(hideCursor, 2200);
    if (reduced.matches) render(performance.now());
  }
  function hideCursor() {
    cursor.active = false;
    if (reduced.matches) render(performance.now());
  }
  function rememberScroll() {
    const offset = Math.max(0, scrollY);
    if (reduced.matches) {
      trail.length = 0;
      destination = 0;
      following = 0;
      swimSpeed = 0;
    } else if (offset < previousScroll || offset === 0) {
      trail.length = 0;
      destination = Math.min(offset, Math.max(destination, following));
    } else if (offset > previousScroll) {
      trail.push({ due: performance.now() + 2000, offset });
    }
    previousScroll = offset;
    if (reduced.matches) render(performance.now());
  }
  function render(now) {
    const dt = last ? Math.min(now - last, 80) / 1000 : 0;
    if (!reduced.matches) elapsed += dt;
    while (trail.length && trail[0].due <= now) destination = trail.shift().offset;
    const cruise = innerHeight * 0.25;
    const targetSpeed = cruise * Math.tanh((destination - following) / (cruise * 0.65));
    swimSpeed += (targetSpeed - swimSpeed) * (1 - Math.exp(-4 * dt));
    following += swimSpeed * dt;
    const exertion = Math.abs(swimSpeed) / cruise;
    extraBeats += exertion * dt * 0.75;
    last = now;
    const mobile = innerWidth < 700;
    const halfHeight = Math.tan(Math.PI / 10) * camera.position.z;
    const halfWidth = halfHeight * camera.aspect;
    swimmers.forEach(({ root, time, effort, phase }, index) => {
      const near = index === 0;
      const rhythm = elapsed * (near ? 0.94 : 1.17) + phase;
      const drive = 0.5 + 0.5 * Math.cos(rhythm);
      effort.value = near ? drive : Math.min(1, drive + exertion * 0.6);
      const angle = elapsed * (near ? 0.48 : 0.59) + 0.48 * Math.sin(rhythm) + phase;
      time.value = elapsed + 0.34 * Math.sin(rhythm) + phase + (near ? 0 : extraBeats);
      const horizontal = (near ? 0.39 : 0.51) * halfWidth;
      const vertical = (near ? 0.13 : 0.105) * halfHeight;
      const depth = near ? 0.46 : 0.36;
      const center = mobile ? 0.04 : 0.41;
      root.position.set(
        center * halfWidth + horizontal * Math.sin(angle),
        ((mobile ? -0.40 : -0.10) + (near ? 0 : 0.51)) * halfHeight
          + vertical * Math.sin(2 * angle + phase),
        (near ? -0.55 : -0.7) + depth * Math.cos(angle)
      );
      // Convert scroll distance to world units at this fish's depth.
      const unitsPerPixel = 2 * halfHeight * (camera.position.z - root.position.z)
        / (camera.position.z * innerHeight);
      root.position.y += (scrollY - (near ? 0 : following)) * unitsPerPixel;
      // Aim along the path tangent so the head leads both climbs and depth turns.
      const turnRate = (near ? 0.48 : 0.59) + 0.48 * (near ? 0.94 : 1.17) * Math.cos(rhythm);
      const bend = following / innerHeight * Math.PI * 2;
      const arcWidth = near ? 0 : halfWidth * 0.14;
      root.position.x += arcWidth * Math.sin(bend);
      const vx = horizontal * Math.cos(angle) * turnRate
        + arcWidth * Math.cos(bend) * 2 * Math.PI * swimSpeed / innerHeight;
      const vz = -depth * Math.sin(angle) * turnRate;
      const vy = 2 * vertical * Math.cos(2 * angle + phase) * turnRate
        - (near ? 0 : swimSpeed * unitsPerPixel);
      root.rotation.order = 'YXZ';
      root.rotation.set(0.06 * Math.sin(angle), Math.atan2(-vz, vx),
        Math.atan2(vy, Math.hypot(vx, vz)));
      root.scale.setScalar(Math.min(near ? 1.38 : 0.64, halfWidth * (near ? 1.14 : 0.63)));
    });
    cursorSchool.forEach((schoolFish, index) => {
      const { root, time, phase } = schoolFish;
      if (!reduced.matches && now >= schoolFish.turnAt) {
        schoolFish.wanderAngle += (Math.random() - 0.5) * 2.7;
        schoolFish.wanderSpeed = 22 + Math.random() * 38;
        schoolFish.turnAt = now + 900 + Math.random() * 3300;
      }
      if (cursor.active) {
        const forwardX = Math.cos(cursor.heading);
        const forwardY = Math.sin(cursor.heading);
        const wiggle = elapsed * (1.2 + schoolFish.size * 5) + phase;
        const targetX = cursor.x - forwardX * schoolFish.followBack - forwardY * schoolFish.followSide
          + Math.sin(wiggle) * 4 + Math.cos(schoolFish.wanderAngle) * 6;
        const targetY = cursor.y - forwardY * schoolFish.followBack + forwardX * schoolFish.followSide
          + Math.cos(wiggle * 1.13) * 4 + Math.sin(schoolFish.wanderAngle) * 6;
        const oldX = schoolFish.x;
        const oldY = schoolFish.y;
        const follow = reduced.matches ? 1 : 1 - Math.exp(-10 * dt);
        schoolFish.x += (targetX - schoolFish.x) * follow;
        schoolFish.y += (targetY - schoolFish.y) * follow;
        if (dt > 0) {
          schoolFish.vx = (schoolFish.x - oldX) / dt;
          schoolFish.vy = (schoolFish.y - oldY) / dt;
        }
      } else if (!reduced.matches) {
        const desiredX = Math.cos(schoolFish.wanderAngle) * schoolFish.wanderSpeed;
        const desiredY = Math.sin(schoolFish.wanderAngle) * schoolFish.wanderSpeed;
        const edge = 38;
        let steerX = desiredX;
        let steerY = desiredY;
        if (schoolFish.x < edge) steerX += 44;
        if (schoolFish.x > innerWidth - edge) steerX -= 44;
        if (schoolFish.y < edge) steerY += 38;
        if (schoolFish.y > innerHeight - edge) steerY -= 38;
        const turn = 1 - Math.exp(-1.6 * dt);
        schoolFish.vx += (steerX - schoolFish.vx) * turn;
        schoolFish.vy += (steerY - schoolFish.vy) * turn;
        schoolFish.x += schoolFish.vx * dt;
        schoolFish.y += schoolFish.vy * dt;
        schoolFish.x = Math.max(14, Math.min(innerWidth - 14, schoolFish.x));
        schoolFish.y = Math.max(18, Math.min(innerHeight - 18, schoolFish.y));
      }
      const depth = schoolFish.depth;
      const perspective = (camera.position.z - depth) / camera.position.z;
      const worldX = (schoolFish.x / innerWidth * 2 - 1) * halfWidth * perspective;
      const worldY = (1 - schoolFish.y / innerHeight * 2) * halfHeight * perspective;
      if (!schoolFish.positioned) {
        root.position.set(worldX, worldY, depth);
        schoolFish.positioned = true;
      } else {
        const follow = reduced.matches ? 1 : 1 - Math.exp(-7 * dt);
        root.position.x += (worldX - root.position.x) * follow;
        root.position.y += (worldY - root.position.y) * follow;
        root.position.z += (depth - root.position.z) * follow;
      }
      const tailSway = reduced.matches ? 0 : 0.025 * Math.sin(elapsed * 4 + phase);
      const heading = Math.hypot(schoolFish.vx, schoolFish.vy) > 5
        ? Math.atan2(schoolFish.vy, schoolFish.vx)
        : cursor.active ? cursor.heading : schoolFish.wanderAngle;
      root.rotation.order = 'YXZ';
      root.rotation.set(0, 0, heading + tailSway);
      root.scale.setScalar(schoolFish.size);
      root.visible = true;
      time.value = elapsed * 1.6 + phase;
    });
    renderer.render(scene, camera);
  }
  function sync() {
    renderer.setAnimationLoop(null);
    last = 0;
    if (document.hidden) return;
    render(performance.now());
    if (!reduced.matches) renderer.setAnimationLoop(render);
  }
  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    sync();
  }
  resize();
  tank.append(renderer.domElement);
  tank.classList.add('model-ready');
  window.addEventListener('scroll', rememberScroll, { passive: true });
  window.addEventListener('pointermove', rememberPointer, { passive: true });
  window.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch') rememberPointer(event);
  }, { passive: true });
  window.addEventListener('pointerleave', hideCursor);
  document.addEventListener('mouseleave', hideCursor);
  window.addEventListener('blur', hideCursor);
  rememberScroll();
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', () => { rememberScroll(); sync(); });
  renderer.domElement.addEventListener('webglcontextlost', () => {
    renderer.setAnimationLoop(null);
    tank.classList.remove('model-ready');
  });
}

start().catch(error => console.warn('Aquarium model unavailable', error));
