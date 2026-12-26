import { useEffect, useRef, useState } from "react";
import * as T from "three";
import { food, ease } from "./FoodMotion";
import { notes, step, pose, Slices } from "./Slices";
// Local +Y runs from the tip towards the crust. A full revolution visits six wedges.
function geometry(j: number) {
  const pos: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const radius = 40,
    arc = 52;
  for (let r = 0; r <= radius; r++)
    for (let a = 0; a <= arc; a++) {
      const t = r / radius,
        angle = (a / arc - 0.5) * step,
        u = angle + (j + 1) * step;
      const z =
        0.009 * Math.sin(u * 23 + t * 30) * t +
        0.072 * Math.exp(-((t - 0.92) ** 2) / 0.0035) * (1 + 0.18 * Math.sin(u * 27));
      pos.push(t * Math.sin(angle), t * Math.cos(angle), z);
      uv.push(0.5 + t * 0.494 * Math.sin(u), 0.5 + t * 0.494 * Math.cos(u));
      const k = r * (arc + 1) + a;
      if (r && a) indices.push(k - arc - 2, k - arc - 1, k, k - arc - 2, k, k - 1);
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
function reverse(j: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 768;
  const c = canvas.getContext("2d")!;
  const ink = c.createRadialGradient(384, 180, 20, 384, 200, 530);
  ink.addColorStop(0, "#46251b");
  ink.addColorStop(1, "#110e0c");
  c.fillStyle = ink;
  c.fillRect(0, 0, 768, 768);
  c.strokeStyle = "#ff9c5c";
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(384, 705);
  c.lineTo(48, 124);
  c.quadraticCurveTo(384, -46, 720, 124);
  c.closePath();
  c.stroke();
  c.textAlign = "center";
  c.fillStyle = "#ff9959";
  c.font = 'bold 47px "DM Sans",sans-serif';
  c.fillText("0" + (j + 1) + "  /  06", 384, 165);
  c.fillStyle = "#fff5e8";
  c.font = '95px "Anton",sans-serif';
  c.fillText(notes[j][0].toUpperCase(), 384, 288, 470);
  c.font = 'bold 52px "Caveat",sans-serif';
  c.fillText(notes[j][1], 384, 360, 320);
  c.fillStyle = "#ff8241";
  c.beginPath();
  c.arc(384, 445, 18, 0, 7);
  c.fill();
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}
export default function Pizza({ p }: { p: number }) {
  const canvas = useRef<HTMLCanvasElement>(null),
    paint = useRef<(v: number) => void>(() => {}),
    latest = useRef(p);
  const [ready, show] = useState(false);
  useEffect(() => {
    const el = canvas.current!,
      gl = el.getContext("webgl2", { alpha: true, antialias: true });
    if (!gl) return;
    const renderer = new T.WebGLRenderer({ canvas: el, context: gl, alpha: true, antialias: true });
    const scene = new T.Scene(),
      camera = new T.PerspectiveCamera(29, 1, 0.1, 20);
    camera.position.z = 4.92;
    scene.add(new T.AmbientLight(0xfff8ed, 1.98));
    const sun = new T.DirectionalLight(0xfff4e7, 1.42);
    sun.position.set(-3, 5, 8);
    scene.add(sun);
    const root = new T.Group();
    scene.add(root);
    let alive = true,
      loaded = false;
    const pizza = new T.TextureLoader().load(food("pizza"), () => {
      if (alive) {
        loaded = true;
        paint.current(latest.current);
        show(true);
      }
    });
    pizza.colorSpace = T.SRGBColorSpace;
    pizza.anisotropy = 4;
    const top = new T.MeshStandardMaterial({
      map: pizza,
      roughness: 0.85,
      alphaTest: 0.25,
      side: T.DoubleSide,
    });
    const crust = new T.MeshStandardMaterial({ color: 0xd68138, roughness: 1 });
    const base = new T.Shape();
    base.moveTo(0, 0);
    base.lineTo(0.493, 0.854);
    base.absarc(0, 0, 0.986, step, step * 2, false);
    base.lineTo(0, 0);
    const edge = new T.ExtrudeGeometry(base, {
      depth: 0.06,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 2,
      curveSegments: 28,
    });
    edge.translate(0, 0, -0.078);
    const backs = notes.map((_, j) => reverse(j));
    const wedges = notes.map((_, j) => {
      const g = new T.Group(),
        pivot = new T.Group();
      root.add(pivot);
      pivot.add(g);
      const back = new T.ShapeGeometry(base, 28),
        uv = back.attributes.uv,
        xyz = back.attributes.position;
      for (let n = 0; n < uv.count; n++) uv.setXY(n, 0.5 - xyz.getX(n), xyz.getY(n));
      const info = new T.Mesh(back, new T.MeshBasicMaterial({ map: backs[j], side: T.BackSide }));
      info.position.z = -0.086;
      g.add(new T.Mesh(edge, crust), new T.Mesh(geometry(j), top), info);
      return { pivot, g };
    });
    paint.current = (v) => {
      root.rotation.x = -0.83 + 0.8 * ease(v);
      root.position.y = -0.075 * ease(v);
      wedges.forEach(({ pivot, g }, j) => {
        const { angle, lift, flip } = pose(v, j);
        pivot.rotation.z = angle;
        g.rotation.y = flip;
        g.position.set(0, 0.019 + 0.088 * lift, 0.34 * lift);
      });
      if (loaded) renderer.render(scene, camera);
    };
    const resize = () => {
      const size = Math.min(2160, Math.round(el.clientWidth * Math.min(2, devicePixelRatio)));
      if (size) {
        renderer.setSize(size, size, false);
        paint.current(latest.current);
      }
    };
    const ob = new ResizeObserver(resize);
    ob.observe(el);
    resize();
    const lost = () => show(false);
    el.addEventListener("webglcontextlost", lost);
    return () => {
      alive = false;
      ob.disconnect();
      el.removeEventListener("webglcontextlost", lost);
      paint.current = () => {};
      scene.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose();
          o.material.dispose();
        }
      });
      backs.forEach((b) => b.dispose());
      pizza.dispose();
      renderer.dispose();
    };
  }, []);
  useEffect(() => {
    latest.current = p;
    paint.current(p);
  }, [p]);
  return (
    <div className="pie" aria-hidden="true">
      <canvas ref={canvas} style={{ opacity: ready ? 1 : 0 }} />
      {!ready && <Slices p={p} />}
    </div>
  );
}
