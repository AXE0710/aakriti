import { Scene, PerspectiveCamera, WebGLRenderer, HemisphereLight, DirectionalLight, Group, GLTFLoader } from './assets/three-aquarium.js';

const tank = document.querySelector('.shoal');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let pageCurrentUntil = 0;
let pageCurrentDirection = 1;
document.addEventListener('aakriti:page-transition', event => {
  pageCurrentDirection = event.detail?.direction < 0 ? -1 : 1;
  pageCurrentUntil = performance.now() + 1050;
});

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
           float wave = swimTime * 5.8 + position.x * 8.2;
           transformed.z += tail * ((0.105 + 0.15 * effort) * sin(wave) + 0.028 * sin(wave * 1.55 + position.y * 14.0));
           transformed.y += tail * 0.038 * cos(wave);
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
           float tail = smoothstep(0.04, 0.50, 0.5 - position.x);
           float wave = schoolTime * 9.2 + position.x * 15.5;
           transformed.z += tail * 0.050 * sin(wave);
           transformed.y += tail * 0.026 * cos(wave);
           float fin = exp(-pow(abs(position.x + 0.10) / 0.14, 2.0)
                          -pow(abs(position.y) / 0.12, 2.0));
           transformed.z += fin * 0.018 * sin(schoolTime * 11.0);`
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
      heading: Math.random() * Math.PI * 2,
      wanderSpeed: 22 + Math.random() * 38,
      turnAt: performance.now() + 500 + Math.random() * 2600,
      depth: -0.24 - Math.random() * 0.62,
      size: 0.039 + Math.random() * 0.023
    };
  }) : [];

  let elapsed = 0;
  let last = 0;
  const cursor = { x: 0, y: 0, active: false };
  let cursorHideTimer;
  function rememberPointer(event) {
    cursor.x = event.clientX;
    cursor.y = event.clientY;
    cursor.active = true;
    clearTimeout(cursorHideTimer);
    if (event.pointerType === 'touch') cursorHideTimer = setTimeout(hideCursor, 2200);
    if (reduced.matches) render(performance.now());
  }
  function hideCursor() {
    cursor.active = false;
    if (reduced.matches) render(performance.now());
  }
  function render(now) {
    const dt = last ? Math.min(now - last, 80) / 1000 : 0;
    if (!reduced.matches) elapsed += dt;
    last = now;
    const mobile = innerWidth < 700;
    const halfHeight = Math.tan(Math.PI / 10) * camera.position.z;
    const halfWidth = halfHeight * camera.aspect;
    swimmers.forEach(({ root, time, effort, phase }, index) => {
      const near = index === 0;
      const pathSpeed = near ? 1 : 0.78;
      const fishTime = elapsed * pathSpeed;
      const rhythm = fishTime * (near ? 0.66 : 0.9) + phase;
      const drive = 0.5 + 0.5 * Math.cos(rhythm);
      effort.value = near ? 0.28 + drive * 0.42
        : Math.min(0.84, 0.34 + drive * 0.38);
      const xWave = fishTime * (near ? 0.18 : 0.13) + phase;
      const xDrift = fishTime * (near ? 0.31 : 0.24) + phase * 1.7;
      const yWave = fishTime * (near ? 0.12 : 0.19) + phase * 1.3;
      const yDrift = fishTime * (near ? 0.29 : 0.11) + phase * 2.1;
      const zWave = fishTime * (near ? 0.14 : 0.19) + phase * 0.7;
      const zDrift = fishTime * (near ? 0.27 : 0.31) + phase * 1.9;
      const swimClock = fishTime * (near ? 0.67 : 0.82) + 0.22 * Math.sin(rhythm) + phase;
      time.value = swimClock;
      const center = mobile ? (near ? 0.17 : -0.12) : (near ? 0.41 : -0.2);
      root.position.set(
        center * halfWidth + halfWidth * (0.27 * Math.sin(xWave) + 0.08 * Math.sin(xDrift)),
        ((mobile ? -0.18 : -0.08) + (near ? 0 : 0.28)) * halfHeight
          + halfHeight * (0.11 * Math.sin(yWave) + 0.045 * Math.sin(yDrift)),
        (near ? -0.55 : -0.7) + 0.28 * Math.cos(zWave) + 0.12 * Math.sin(zDrift)
      );
      const vx = halfWidth * (
        0.27 * (near ? 0.18 : 0.13) * Math.cos(xWave)
        + 0.08 * (near ? 0.31 : 0.24) * Math.cos(xDrift)
      );
      const vy = halfHeight * (
        0.11 * (near ? 0.12 : 0.19) * Math.cos(yWave)
        + 0.045 * (near ? 0.29 : 0.11) * Math.cos(yDrift)
      );
      const vz = -0.28 * (near ? 0.14 : 0.19) * Math.sin(zWave)
        + 0.12 * (near ? 0.27 : 0.31) * Math.cos(zDrift);
      root.rotation.order = 'YXZ';
      root.rotation.set(0.035 * Math.sin(yWave),
        Math.atan2(-vz, vx), Math.atan2(vy, Math.hypot(vx, vz)) + 0.025 * Math.sin(zDrift));
      root.scale.setScalar(Math.min(near ? 1.38 : 0.64, halfWidth * (near ? 1.14 : 0.63)));
    });
    cursorSchool.forEach((schoolFish, index) => {
      const { root, time, phase } = schoolFish;
      if (!reduced.matches && now >= schoolFish.turnAt) {
        schoolFish.wanderAngle += (Math.random() - 0.5) * 2.7;
        schoolFish.wanderSpeed = 22 + Math.random() * 38;
        schoolFish.turnAt = now + 900 + Math.random() * 3300;
      }
      let desiredX = Math.cos(schoolFish.wanderAngle) * schoolFish.wanderSpeed;
      let desiredY = Math.sin(schoolFish.wanderAngle) * schoolFish.wanderSpeed;
      if (cursor.active) {
        const dx = cursor.x - schoolFish.x;
        const dy = cursor.y - schoolFish.y;
        const distance = Math.hypot(dx, dy) || 1;
        const pull = Math.min(420, Math.max(0, (distance - 82) * 2.1));
        const orbit = 20 + Math.sin(elapsed * 1.7 + phase) * 8;
        const direction = index % 2 ? 1 : -1;
        desiredX += dx / distance * pull - dy / distance * orbit * direction;
        desiredY += dy / distance * pull + dx / distance * orbit * direction;
      }
      if (now < pageCurrentUntil) {
        const current = Math.sin(Math.PI * (pageCurrentUntil - now) / 1050);
        desiredX -= pageCurrentDirection * 155 * current;
        desiredY += Math.sin(phase + elapsed * 2) * 22 * current;
      }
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
        : schoolFish.wanderAngle;
      const angleDifference = Math.atan2(
        Math.sin(heading - schoolFish.heading),
        Math.cos(heading - schoolFish.heading)
      );
      const headingTurn = reduced.matches ? 1 : 1 - Math.exp(-5.5 * dt);
      schoolFish.heading += angleDifference * headingTurn;
      root.rotation.order = 'YXZ';
      root.rotation.set(0, 0, schoolFish.heading + tailSway);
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
  window.addEventListener('pointermove', rememberPointer, { passive: true });
  window.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch') rememberPointer(event);
  }, { passive: true });
  window.addEventListener('pointerleave', hideCursor);
  document.addEventListener('mouseleave', hideCursor);
  window.addEventListener('blur', hideCursor);
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', sync);
  renderer.domElement.addEventListener('webglcontextlost', () => {
    renderer.setAnimationLoop(null);
    tank.classList.remove('model-ready');
  });
}

start().catch(error => console.warn('Aquarium model unavailable', error));
