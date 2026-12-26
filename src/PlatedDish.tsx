import { useEffect, useLayoutEffect, useRef, useState } from "react";
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { food } from "./FoodMotion";

function asset(path: string) {
  const offline = (window as Window & { twigAssets?: Record<string, string> }).twigAssets;
  return offline?.[path] ?? import.meta.env.BASE_URL + path;
}
function load(url: string) {
  const img = new Image();
  img.decoding = "async";
  img.src = url;
  return img.decode().then(() => img);
}

// Reproject the estimated front surface into a perspective frustum. At rest every
// point projects to its original UV. Limit the camera to the captured side.
const distance = 4.5;
function relief(depth: HTMLImageElement, photo: HTMLImageElement, mobile: boolean) {
  const w = mobile ? 160 : 256,
    h = (w * 9) / 16;
  const data = document.createElement("canvas");
  data.width = w + 1;
  data.height = h + 1;
  const ctx = data.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(depth, 0, 0, w + 1, h + 1);
  const height = ctx.getImageData(0, 0, w + 1, h + 1).data;
  ctx.clearRect(0, 0, w + 1, h + 1);
  ctx.drawImage(photo, 0, 0, w + 1, h + 1);
  const mask = ctx.getImageData(0, 0, w + 1, h + 1).data;
  const geometry = new T.PlaneGeometry(2, 1.125, w, h);
  const vertices = geometry.getAttribute("position");
  for (let i = 0; i < vertices.count; i++) {
    const z = (height[i * 4] / 255 - 0.48) * 0.54;
    const across = 1 - z / distance;
    vertices.setXYZ(i, vertices.getX(i) * across, vertices.getY(i) * across, z);
  }
  const src = geometry.index!.array,
    faces: number[] = [];
  for (let i = 0; i < src.length; i += 3) {
    const [a, b, c] = [src[i], src[i + 1], src[i + 2]];
    if (mask[a * 4 + 3] + mask[b * 4 + 3] + mask[c * 4 + 3] > 0) faces.push(a, b, c);
  }
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  const color = new T.Texture(photo);
  color.colorSpace = T.SRGBColorSpace;
  color.anisotropy = 4;
  color.needsUpdate = true;
  const material = new T.MeshStandardMaterial({
    map: color,
    roughness: 0.82,
    metalness: 0,
    emissiveMap: color,
    emissive: 0xffffff,
    emissiveIntensity: 0.52,
    alphaTest: 0.32,
    side: T.DoubleSide,
  });
  return new T.Mesh(geometry, material);
}

function garnish(id: string) {
  const group = new T.Group();
  const ingredients =
    id === "waffle"
      ? ["chocolate", "chocolate", "chocolate"]
      : id === "macaroni"
        ? ["elbow", "leaf", "elbow"]
        : id === "sandwich"
          ? ["leaf", "pepper", "leaf"]
          : id === "skewers"
            ? ["pepper", "leaf", "pepper"]
            : ["scallion", "pepper", "scallion"];
  for (const kind of ingredients) {
    const item = new T.Group();
    const part = (geometry: T.BufferGeometry, color: number, roughness = 0.45) => {
      const mesh = new T.Mesh(
        geometry,
        new T.MeshStandardMaterial({ color, roughness, side: T.DoubleSide }),
      );
      item.add(mesh);
      return mesh;
    };
    if (kind === "chocolate") {
      part(new RoundedBoxGeometry(0.122, 0.093, 0.046, 3, 0.012), 0x532415);
      part(new RoundedBoxGeometry(0.104, 0.073, 0.025, 3, 0.012), 0x793b24).position.z = 0.021;
    } else if (kind === "elbow") {
      const tube = new T.TorusGeometry(0.064, 0.032, 14, 24, 2.55);
      part(tube, 0xf2a129);
      for (const angle of [0, 2.55]) {
        const rim = part(new T.RingGeometry(0.022, 0.032, 18), 0xffc059);
        rim.position.set(0.064 * Math.cos(angle), 0.064 * Math.sin(angle), 0);
        rim.quaternion.setFromUnitVectors(
          new T.Vector3(0, 0, 1),
          new T.Vector3(-Math.sin(angle), Math.cos(angle), 0),
        );
      }
      part(new T.TorusGeometry(0.064, 0.022, 14, 24, 2.55), 0xa05210);
    } else if (kind === "leaf") {
      const leaf = new T.PlaneGeometry(1, 1, 14, 20);
      const pos = leaf.getAttribute("position");
      for (let i = 0; i < pos.count; i++) {
        const t = pos.getY(i) + 0.5,
          u = pos.getX(i) * 2;
        pos.setXYZ(
          i,
          0.059 * u * Math.sin(Math.PI * t) ** 0.8,
          0.215 * (t - 0.5),
          0.024 * (Math.abs(u) - 0.4) * Math.sin(Math.PI * t) + 0.014 * Math.sin(t * 5),
        );
      }
      leaf.computeVertexNormals();
      part(leaf, 0x659423);
      const spine = new T.CatmullRomCurve3(
        Array.from(
          { length: 14 },
          (_, i) =>
            new T.Vector3(
              0,
              0.215 * (i / 13 - 0.5),
              0.014 * Math.sin((i / 13) * 5) - 0.0096 * Math.sin((Math.PI * i) / 13),
            ),
        ),
      );
      part(new T.TubeGeometry(spine, 20, 0.0025, 5, false), 0xacc641);
    } else {
      const hot = kind === "pepper";
      const loop = new T.Shape();
      loop.absarc(0, 0, 0.061, 0, Math.PI * 2, false);
      const hole = new T.Path();
      hole.absarc(0, 0, hot ? 0.043 : 0.05, 0, Math.PI * 2, true);
      loop.holes.push(hole);
      part(
        new T.ExtrudeGeometry(loop, {
          depth: 0.025,
          bevelThickness: 0.004,
          bevelSize: 0.003,
          bevelSegments: 3,
        }),
        hot ? 0xde2f12 : 0x9ac942,
      );
      item.scale.y = 0.77;
      if (hot)
        for (let j = 0; j < 3; j++) {
          const seed = part(new T.SphereGeometry(0.008, 8, 5), 0xffca79);
          seed.position.set(0.037 * Math.cos(j * 2), 0.037 * Math.sin(j * 2), 0.012);
        }
    }
    group.add(item);
  }
  return group;
}

// Wisps originate just above the hot food, spread and fade as they rise.
function steam() {
  const material = new T.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      varying vec2 vUV;
      void main() {
        vUV=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec2 vUV;
      uniform float time;
      void main() {
        float y=vUV.y;
        float fog=0.;
        for(int i=0;i<4;i++){
          float j=float(i);
          float phase=y*7.-time*1.6+j*1.73;
          float center=.21+j*.19+(.016+.06*y)*sin(phase)+.03*cos(phase*1.9);
          float d=(vUV.x-center)/(.012+.057*y);
          fog+=exp(-d*d)*(.65+.35*sin(phase+2.*j));
        }
        float fade=smoothstep(0.,.18,y)*(1.-smoothstep(.22,1.,y));
        gl_FragColor=vec4(.96,.85,.76,.16*fog*fade);
      }
    `,
  });
  const mist = new T.Mesh(new T.PlaneGeometry(0.86, 0.48), material);
  mist.position.set(-0.12, 0.365, 0.17);
  return mist;
}

function dispose(group: T.Object3D) {
  group.traverse((node) => {
    if (node instanceof T.Mesh) {
      node.geometry.dispose();
      node.material.map?.dispose();
      node.material.dispose();
    }
  });
}

type Props = { id: string; name: string; progress: number; reduced: boolean };
export function PlatedDish({ id, name, progress, reduced }: Props) {
  const saveData = Boolean(
    (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData,
  );
  const canvas = useRef<HTMLCanvasElement>(null);
  const scroll = useRef(progress);
  const [rendered, setRendered] = useState("");
  const [large, showLarge] = useState(false);
  const engine = useRef<{ setPlate: (id: string, hd: boolean) => void } | undefined>(undefined);
  useLayoutEffect(() => {
    scroll.current = progress;
  }, [progress]);
  useLayoutEffect(() => {
    const resize = () =>
      showLarge(
        !saveData && window.innerWidth * window.devicePixelRatio >= 3000 && window.innerWidth > 900,
      );
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);
  const hd = asset("detail/" + id + ".webp");
  useEffect(() => {
    if (reduced || saveData || !canvas.current) return;
    const el = canvas.current;
    const context = el.getContext("webgl2", {
      alpha: true,
      antialias: true,
      powerPreference: "low-power",
    });
    if (!context) return;
    let renderer: T.WebGLRenderer;
    try {
      renderer = new T.WebGLRenderer({ canvas: el, context, alpha: true, antialias: true });
    } catch {
      return;
    }
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(18, 1, 0.1, 15);
    camera.position.z = distance;
    const pivot = new T.Group();
    scene.add(pivot, new T.HemisphereLight(0xfff5ed, 0xffe1c7, 1.1));
    const key = new T.DirectionalLight(0xffedd9, 1.24);
    key.position.set(-2, 4, 4);
    const rim = new T.DirectionalLight(0xffac60, 2.1);
    rim.position.set(3, 1, -1.3);
    scene.add(key, rim);
    let ticket = 0,
      frame = 0,
      lastTime = 0,
      entered = 0,
      pointerX = 0,
      pointerY = 0,
      sx = 0,
      sy = 0;
    let vapour: ReturnType<typeof steam> | undefined;
    let accent: T.Group | undefined,
      active = false;
    const resize = () => {
      const width = el.clientWidth,
        height = el.clientHeight;
      if (!width || !height) return;
      const dpr = Math.min(width < 400 ? 1.5 : 2, window.devicePixelRatio, 2100 / width);
      renderer.setSize(Math.round(width * dpr), Math.round(height * dpr), false);
      camera.aspect = width / height;
      camera.fov = (2 * Math.atan(Math.max(0.66, 1.12 / camera.aspect) / distance) * 180) / Math.PI;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    const pointer = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      pointerX = T.MathUtils.clamp(((e.clientX - r.left) / Math.max(r.width, 1)) * 2 - 1, -1, 1);
      pointerY = T.MathUtils.clamp(((e.clientY - r.top) / Math.max(r.height, 1)) * 2 - 1, -1, 1);
    };
    const reset = () => {
      pointerX = pointerY = 0;
    };
    el.addEventListener("pointermove", pointer);
    el.addEventListener("pointerleave", reset);
    el.addEventListener("pointercancel", reset);
    const draw = (now: number) => {
      if (!active) return;
      frame = requestAnimationFrame(draw);
      if (
        document.hidden ||
        (now - lastTime < (el.clientWidth < 400 ? 40 : 30) && Math.abs(scroll.current) < 0.01)
      )
        return;
      const t = now * 0.001,
        smooth = 1 - Math.exp(-Math.max(0, now - lastTime) * 0.007);
      lastTime = now;
      sx += (pointerX - sx) * smooth;
      sy += (pointerY - sy) * smooth;
      const shift = scroll.current,
        fade = Math.exp(-(now - entered) * 0.006);
      pivot.rotation.set(
        sy * 0.052 + 0.012 * Math.cos(t * 1.1),
        sx * 0.096 + shift * 0.24 + 0.024 * Math.sin(t * 0.89) - 0.07 * fade,
        shift * 0.19 + 0.009 * Math.sin(t * 1.12),
      );
      pivot.position.set(
        0,
        0.016 * Math.sin(t * 1.4) - 0.065 * fade,
        -0.26 * fade - 0.54 * Math.abs(shift),
      );
      key.position.x = -2 + sx * 0.8;
      if (vapour) vapour.material.uniforms.time.value = t;
      accent?.children.forEach((item, j) => {
        const phase = t * 0.74 + j * 2.1;
        const x = [-0.88, 0.82, -0.85][j],
          y = [0.205, 0.3, -0.344][j];
        item.position.set(
          x + 0.035 * Math.sin(phase),
          y + 0.052 * Math.cos(phase) + 0.23 * shift * (j + 1),
          [-0.24, 0.18, 0.36][j] + 0.085 * Math.sin(phase),
        );
        item.rotation.set(0.55 * Math.cos(phase), 0.6 * Math.sin(phase), phase * 0.74);
        item.scale.setScalar((j === 1 ? 0.77 : 1) * (1 - fade));
      });
      renderer.render(scene, camera);
    };
    const stop = () => {
      active = false;
      cancelAnimationFrame(frame);
    };
    const lost = () => {
      stop();
      setRendered("");
    };
    el.addEventListener("webglcontextlost", lost);
    engine.current = {
      setPlate: (next, full) => {
        const key = ++ticket;
        stop();
        setRendered("");
        dispose(scene);
        if (accent) scene.remove(accent);
        pivot.clear();
        vapour = undefined;
        const url = full ? asset("detail/" + next + ".webp") : food(next);
        Promise.all([load(asset("depth/" + next + ".png")), load(url)])
          .then(([depth, image]) => {
            if (ticket !== key || context.isContextLost()) return;
            const mesh = relief(depth, image, el.clientWidth < 400);
            pivot.add(mesh);
            if (next === "macaroni" || next === "momos") {
              vapour = steam();
              pivot.add(vapour);
            }
            accent = garnish(next);
            scene.add(accent);
            resize();
            active = true;
            entered = performance.now();
            lastTime = 0;
            draw(entered);
            setRendered(next);
          })
          .catch(() => {
            if (ticket === key) lost();
          });
      },
    };
    return () => {
      ticket++;
      stop();
      engine.current = undefined;
      observer.disconnect();
      el.removeEventListener("pointermove", pointer);
      el.removeEventListener("pointerleave", reset);
      el.removeEventListener("pointercancel", reset);
      el.removeEventListener("webglcontextlost", lost);
      dispose(scene);
      renderer.dispose();
    };
  }, [reduced]);
  useEffect(() => {
    engine.current?.setPlate(id, large);
  }, [id, large, reduced]);
  const live = !reduced && rendered === id;
  return (
    <div
      className="plate-stage"
      data-dish={id}
      data-live={live}
      role="img"
      aria-label={name + " · Featured dish"}
    >
      <img src={large ? hd : food(id)} alt="" fetchPriority="high" draggable="false" />
      <canvas ref={canvas} aria-hidden="true" />
    </div>
  );
}
