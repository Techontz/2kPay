import * as T from "three";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

type Brush = CanvasRenderingContext2D;
function artwork(w: number, h: number, paint: (ctx: Brush) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext("2d")!);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function contactless(c: Brush, x: number, y: number) {
  c.lineWidth = 8;
  c.lineCap = "round";
  for (let i = 0; i < 4; i++) {
    c.beginPath();
    c.arc(x, y, 24 + i * 16, -.63, .63);
    c.stroke();
  }
}

function screen(paid: boolean) {
  return artwork(900, 1920, c => {
    function box(x: number, y: number, w: number, h: number, r: number, color: string) {
      c.fillStyle = color;
      c.beginPath();
      c.roundRect(x, y, w, h, r);
      c.fill();
    }
    function text(value: string, x: number, y: number, size: number, color = "#141414", align: CanvasTextAlign = "center", weight = 600) {
      c.fillStyle = color;
      c.textAlign = align;
      c.font = weight + " " + size + "px Arial";
      c.fillText(value, x, y);
    }

    box(0, 0, 900, 1920, 0, "#f4f4f6");
    text("9:41", 143, 88, 38);
    box(307, 31, 286, 84, 42, "#050505");
    box(516, 48, 48, 48, 24, "#14141c");
    box(529, 59, 19, 19, 10, "#232741");
    for (let i = 0; i < 4; i++) box(670 + i * 13, 81 - i * 7, 10, 10 + i * 7, 3, "#111");
    box(736, 54, 60, 31, 8, "#222");
    box(799, 63, 5, 14, 2, "#555");
    text("2kPay", 450, 247, 65);
    text("Kahawa Café", 450, 340, 44, "#55555e", "center", 400);
    box(46, 426, 808, 1050, 66, "#fff");
    box(328, 510, 244, 244, 122, paid ? "#d3ff00" : "#f3e8ff");
    c.strokeStyle = "#181818";
    if (paid) {
      c.beginPath();
      c.moveTo(395, 632);
      c.lineTo(431, 669);
      c.lineTo(508, 594);
      c.lineWidth = 22;
      c.lineCap = c.lineJoin = "round";
      c.stroke();
    } else contactless(c, 402, 632);
    text(paid ? "Payment received" : "Tap to pay", 450, 876, 54);
    text("TZS 26,000", 450, 1020, 112);
    const details = [["Order", "#2041"], ["Card", "•••• 2041"], ["Status", paid ? "Paid" : "Waiting"]];
    details.forEach(([label, value], i) => {
      const y = 1174 + 115 * i;
      box(106, y - 78, 688, 3, 1, "#ededee");
      text(label, 106, y, 40, "#65656d", "left", 400);
      text(value, 794, y, 40, paid && i === 2 ? "#08744a" : "#181818", "right");
    });
    box(46, 1585, 808, 142, 71, "#121212");
    text(paid ? "View receipt" : "Cancel", 450, 1673, 45, "#fff");
    box(286, 1874, 328, 12, 6, "#070707");
  });
}

function cardPrint() {
  return artwork(1536, 968, c => {
    const base = c.createLinearGradient(60, 0, 1490, 920);
    base.addColorStop(0, "#a046ef");
    base.addColorStop(.55, "#7410cf");
    base.addColorStop(1, "#390473");
    c.fillStyle = base;
    c.fillRect(0, 0, 1536, 968);
    c.strokeStyle = "#ffffff63";
    c.lineWidth = 3;
    for (let i = 0; i < 56; i++) {
      c.beginPath();
      c.moveTo(370 + i * 16, 1000);
      c.bezierCurveTo(1090, 685 - i * 10, 1460, 850 - i * 15, 1600, 72 + i * 10);
      c.stroke();
    }
    c.fillStyle = "white";
    c.font = "bold 127px Arial";
    c.fillText("2kPay", 102, 196);
    c.strokeStyle = "white";
    contactless(c, 1332, 146);
    c.font = "75px monospace";
    c.fillText("••••   ••••   ••••   2041", 106, 847);
  });
}

// Bevelled solids, with UVs measured on the front face for the printed parts.
function solid(parent: T.Group, size: number[], position: number[], radius: number, bevel: number, material: T.Material) {
  const [w, h, depth] = size;
  const a = w / 2 - bevel, b = h / 2 - bevel, r = radius - bevel;
  const shape = new T.Shape();
  shape.moveTo(-a + r, -b);
  shape.lineTo(a - r, -b);
  shape.quadraticCurveTo(a, -b, a, -b + r);
  shape.lineTo(a, b - r);
  shape.quadraticCurveTo(a, b, a - r, b);
  shape.lineTo(-a + r, b);
  shape.quadraticCurveTo(-a, b, -a, b - r);
  shape.lineTo(-a, -b + r);
  shape.quadraticCurveTo(-a, -b, -a + r, -b);
  const geometry = new T.ExtrudeGeometry(shape, {
    depth: depth - bevel * 2, bevelSize: bevel, bevelThickness: bevel,
    bevelSegments: 5, curveSegments: 8, bevelEnabled: bevel > 0,
  });
  geometry.center();
  const { position: vertices, uv } = geometry.attributes;
  for (let i = 0; i < vertices.count; i++) {
    uv.setXY(i, .5 + vertices.getX(i) / w, .5 + vertices.getY(i) / h);
  }
  // Smooth the curved housing while keeping the vertical faces of the chip crisp.
  const mesh = new T.Mesh(bevel ? toCreasedNormals(geometry, Math.PI / 3) : geometry, material);
  mesh.position.fromArray(position);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function mountTerminal(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-4, 4, 4.16, -4.16, .1, 35);
  camera.position.z = 14;
  const studio = new RoomEnvironment();
  const pmrem = new T.PMREMGenerator(renderer);
  const reflections = pmrem.fromScene(studio, .04);
  studio.dispose();
  pmrem.dispose();
  scene.environment = reflections.texture;
  scene.environmentIntensity = .64;
  const light = new T.DirectionalLight(0xffffff, 1.85);
  light.position.set(-4, 6, 9);
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  light.shadow.normalBias = .012;
  light.shadow.bias = -.0003;
  scene.add(light);

  const phone = new T.Group(), card = new T.Group();
  scene.add(phone, card);
  const finish = (color: string, roughness: number, metalness = 0) =>
    new T.MeshStandardMaterial({ color, roughness, metalness });
  const titanium = finish("#bcbab6", .29, .89);
  const black = finish("#060608", .18);
  solid(phone, [3.27, 6.69, .36], [0, 0, 0], .54, .065, titanium);
  solid(phone, [3.205, 6.625, .068], [0, 0, .182], .515, .028, black);
  const idle = screen(false), paid = screen(true);
  const display = new T.MeshBasicMaterial({ map: idle });
  solid(phone, [3.015, 6.435, .012], [0, 0, .22], .423, .004, display);
  // Side button, action button and volume rockers.
  for (const [side, y, length] of [[1, .8, .78], [-1, 1.94, .29], [-1, 1.24, .54], [-1, .55, .54]]) {
    solid(phone, [.064, length, .13], [side * 1.645, y, .01], .031, .022, titanium);
  }
  const port = finish("#101012", .5);
  solid(phone, [.56, .026, .137], [0, -3.342, 0], .012, .005, port);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const hole = new T.Mesh(new T.CylinderGeometry(.036, .036, .018, 16), port);
      hole.position.set(side * (.52 + i * .119), -3.345, 0);
      phone.add(hole);
    }
  }

  solid(card, [4.12, 2.6, .046], [0, 0, 0], .17, .012,
    new T.MeshStandardMaterial({ map: cardPrint(), roughness: .36, metalness: .18, envMapIntensity: .7 }));
  const chip = new T.MeshStandardMaterial({
    metalness: .68, roughness: .24, envMapIntensity: 1.45,
    map: artwork(256, 192, c => {
      const foil = c.createLinearGradient(0, 0, 250, 165);
      ["#e8bc67", "#fff2c4", "#c79b53", "#ffedac", "#d8ae5f"].forEach((color, i) => foil.addColorStop(i / 4, color));
      c.fillStyle = foil;
      c.fillRect(0, 0, 256, 192);
    }),
  });
  solid(card, [.62, .484, .012], [-1.425, -.028, .025], .082, .005, chip);
  const grooves = finish("#503d19", .55);
  for (const sign of [-1, 1]) {
    solid(card, [.015, .477, .002], [-1.425 + sign * .128, -.028, .032], .005, 0, grooves);
    for (const side of [-1, 1]) {
      solid(card, [.18, .015, .002], [-1.425 + side * .22, -.028 + sign * .08, .032], .004, 0, grooves);
    }
  }

  const start = new T.Vector3(-1.39, 2.02, 2.37);
  const target = new T.Vector3();
  const orientation = new T.Quaternion();
  const idleRotation = new T.Euler();
  const view = new T.Vector2(), desiredView = new T.Vector2();
  const stage = canvas.parentElement!;
  function point(event: PointerEvent) {
    if (event.pointerType !== "mouse") return;
    const bounds = canvas.getBoundingClientRect();
    desiredView.set((event.clientX - bounds.left) / bounds.width - .5, .5 - (event.clientY - bounds.top) / bounds.height);
  }
  const reset = () => desiredView.set(0, 0);
  let elapsed = 0;
  function render() {
    const t = elapsed % 6;
    const phase = Math.PI * t / 3;
    const u = T.MathUtils.smoothstep(t, .95, 2.5) - T.MathUtils.smoothstep(t, 3, 4.28);
    phone.position.set(1.04, -.32 - .1 * u, 0);
    phone.rotation.set(-.36 + .04 * Math.sin(phase), -.29, -.29);
    // The card follows the phone's normal for the last part of the tap.
    target.set(-.18, 1.89, .36).applyQuaternion(phone.quaternion).add(phone.position);
    card.position.copy(start).lerp(target, u);
    card.position.z += 1.1 * Math.sin(Math.PI * u);
    card.position.y += .12 * Math.sin(phase) * (1 - u);
    idleRotation.set(-.24 + .28 * Math.sin(phase), .25 + .28 * Math.cos(phase), .25 + .12 * Math.cos(phase));
    orientation.setFromEuler(idleRotation);
    card.quaternion.copy(orientation).slerp(phone.quaternion, u);
    display.map = t > 2.54 && t < 5.8 ? paid : idle;
    view.lerp(desiredView, .12);
    camera.position.set(view.x * 3, view.y * 2, 14);
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  }

  let frame = 0, last = 0, visible = false, paused = true;
  function animate(now: number) {
    frame = requestAnimationFrame(animate);
    if (now - last < 1000 / 45) return;
    elapsed += Math.min(now - last, 80) / 1000;
    last = now;
    render();
  }
  function sync() {
    cancelAnimationFrame(frame);
    if (visible && !paused && !document.hidden) {
      last = performance.now();
      frame = requestAnimationFrame(animate);
    }
  }
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  const resize = () => {
    renderer.setPixelRatio(T.MathUtils.clamp(window.devicePixelRatio, 1.5, 2));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    render();
  };
  resize();
  const observer = new ResizeObserver(resize);
  stage.addEventListener("pointermove", point);
  stage.addEventListener("pointerleave", reset);
  observer.observe(canvas);
  intersection.observe(canvas);
  document.addEventListener("visibilitychange", sync);
  return {
    pause(value: boolean) { paused = value; sync(); },
    dispose() {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", sync);
      stage.removeEventListener("pointermove", point);
      stage.removeEventListener("pointerleave", reset);
      intersection.disconnect();
      observer.disconnect();
      const materials = new Set<T.MeshStandardMaterial | T.MeshBasicMaterial>();
      scene.traverse(object => {
        if (object instanceof T.Mesh) {
          object.geometry.dispose();
          materials.add(object.material);
        }
      });
      materials.forEach(m => { m.map?.dispose(); m.dispose(); });
      idle.dispose();
      paid.dispose();
      light.shadow.dispose();
      reflections.dispose();
      renderer.dispose();
    },
  };
}
