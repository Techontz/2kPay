import * as T from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

export function linkModel(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
  });
  renderer.setSize(720, 520, false);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(32, 720 / 520, 0.1, 30);
  camera.position.z = 9;
  const room = new RoomEnvironment();
  const generator = new T.PMREMGenerator(renderer);
  const env = generator.fromScene(room, 0.035);
  scene.environment = env.texture;
  room.dispose();
  generator.dispose();
  const group = new T.Group();
  scene.add(group);
  const key = new T.DirectionalLight(0xffffff, 1.7);
  key.position.set(-3, 5, 3);
  scene.add(key);
  // Two closed racetrack curves in perpendicular planes.
  const points = Array.from({ length: 80 }, (_, i) => {
    const angle = ((i % 40) / 39 - 0.5) * Math.PI;
    const side = i < 40 ? 1 : -1;
    return new T.Vector3(
      side * (0.59 + 0.78 * Math.cos(angle)),
      side * 0.78 * Math.sin(angle),
      0,
    );
  });
  const geo = new T.TubeGeometry(
    new T.CatmullRomCurve3(points, true),
    180,
    0.302,
    48,
    true,
  );
  const links = [0x8625ec, 0xd3ff00].map((color, i) => {
    const material = new T.MeshPhysicalMaterial({
      color,
      metalness: i ? 0.27 : 0.57,
      roughness: 0.22,
      clearcoat: 1,
      clearcoatRoughness: 0.12,
    });
    const mesh = new T.Mesh(geo, material);
    mesh.position.x = i ? 0.97 : -0.97;
    mesh.rotation.x = (i * Math.PI) / 2;
    group.add(mesh);
    return mesh;
  });
  return {
    draw(t: number) {
      group.rotation.set(
        0.73 + 0.26 * Math.sin(t / 900),
        0.15 * Math.cos(t / 1100),
        0.52 + 0.08 * Math.sin(t / 970),
        "ZYX",
      );
      group.position.y = 0.105 * Math.sin(t / 680);
      renderer.render(scene, camera);
    },
    dispose() {
      geo.dispose();
      links.forEach((m) => m.material.dispose());
      env.dispose();
      renderer.dispose();
    },
  };
}
