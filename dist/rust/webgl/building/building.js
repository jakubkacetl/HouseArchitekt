// Trojúhelníky a sítě vznikají nad stejnou potvrzenou revizí.
import { networkPrimitives } from "../networks/networks.js";
const colors = {
  wall: [0.72, 0.75, 0.78], floor_slab: [0.49, 0.55, 0.59], ceiling_slab: [0.58, 0.64, 0.67],
  stair: [0.67, 0.47, 0.29], beam: [0.56, 0.42, 0.31], lintel: [0.45, 0.48, 0.55],
  chimney: [0.55, 0.32, 0.29], sdk_stud: [0.46, 0.54, 0.58], sdk_rail: [0.46, 0.54, 0.58],
  sdk_main: [0.35, 0.54, 0.59], sdk_mount: [0.36, 0.57, 0.61], sdk_ud: [0.36, 0.57, 0.61],
  fence: [0.48, 0.55, 0.43], gate: [0.50, 0.36, 0.24], outdoor_surface: [0.55, 0.64, 0.50],
};

function shader(gl, type, source) {
  const item = gl.createShader(type);
  gl.shaderSource(item, source); gl.compileShader(item);
  if (!gl.getShaderParameter(item, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(item));
  return item;
}
function webgl(canvas) {
  const gl = canvas.getContext("webgl", { antialias: true, alpha: false });
  if (!gl) return null;
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl, gl.VERTEX_SHADER, `attribute vec3 position;
    attribute vec3 color; varying vec3 ink; void main() { gl_Position=vec4(position,1.0); gl_PointSize=6.0; ink=color; }`));
  gl.attachShader(program, shader(gl, gl.FRAGMENT_SHADER, `precision mediump float;
    varying vec3 ink; void main() { gl_FragColor=vec4(ink,1.0); }`));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  const buffer = gl.createBuffer();
  gl.useProgram(program); gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  for (const [name, offset] of [["position", 0], ["color", 12]]) {
    const index = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(index); gl.vertexAttribPointer(index, 3, gl.FLOAT, false, 24, offset);
  }
  gl.enable(gl.DEPTH_TEST);
  return { gl, buffer };
}

function normal([a, b, c]) {
  const u = a.map((v, i) => b[i] - v), v = a.map((n, i) => c[i] - n);
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const length = Math.hypot(...n) || 1;
  return .82 + (.16 * n[0] - .12 * n[1] + .23 * n[2]) / length;
}

export function startBuilding3d(root, { getActive, getOptions }) {
  const canvas = root.querySelector("#building-3d-canvas");
  const fallback = root.querySelector("#building-3d-fallback");
  const status = root.querySelector("#building-3d-status");
  const floor = root.querySelector("#building-3d-floor");
  const ceilings = root.querySelector("#building-3d-ceilings");
  let renderer;
  try { renderer = webgl(canvas); } catch (error) { renderer = null; console.warn("3D WebGL", error); }
  if (!renderer) { canvas.hidden = true; fallback.hidden = false; }
  const camera = { yaw: -.75, pitch: .52, zoom: 1, panX: 0, panY: 0 };
  let scene = null, pointer = null;

  function draw() {
    const display = renderer ? canvas : fallback;
    const width = Math.max(1, Math.round(display.clientWidth * devicePixelRatio));
    const height = Math.max(1, Math.round(display.clientHeight * devicePixelRatio));
    if (display.width !== width || display.height !== height) { display.width = width; display.height = height; }
    const triangles = scene?.meshes.flatMap(mesh => mesh.triangles.map(vertices => ({ vertices, color: colors[mesh.kind] ?? colors.wall }))) ?? [];
    const networks = networkPrimitives(scene?.networks);
    const points = [...triangles.flatMap(item => item.vertices),
      ...networks.lines.flatMap(item => [item.a, item.b]), ...networks.markers.map(item => item.at)];
    const bounds = [[Infinity, -Infinity], [Infinity, -Infinity], [Infinity, -Infinity]];
    for (const point of points) for (let axis = 0; axis < 3; axis++) {
      bounds[axis][0] = Math.min(bounds[axis][0], point[axis]);
      bounds[axis][1] = Math.max(bounds[axis][1], point[axis]);
    }
    const center = bounds.map(([min, max]) => Number.isFinite(min) ? (min + max) / 2 : 0);
    const span = Math.max(3000, ...bounds.map(([min, max]) => Number.isFinite(max - min) ? max - min : 0));
    const scale = Math.min(width * .86, height * .78) / (span * 1.65) * camera.zoom;
    const sy = Math.sin(camera.yaw), cy = Math.cos(camera.yaw), sp = Math.sin(camera.pitch), cp = Math.cos(camera.pitch);
    const project = ([x, y, z]) => {
      const dx = x - center[0], dy = y - center[1], dz = z - center[2];
      const side = cy * dx + sy * dy, back = -sy * dx + cy * dy;
      return [width / 2 + camera.panX + side * scale, height / 2 + camera.panY + (back * sp - dz * cp) * scale,
        back * cp + dz * sp];
    };
    if (renderer) {
      const { gl, buffer } = renderer;
      const data = [];
      for (const item of triangles) {
        const color = item.color.map(channel => Math.max(0, Math.min(1, channel * normal(item.vertices))));
        for (const vertex of item.vertices) {
          const [x, y, depth] = project(vertex);
          data.push(x / width * 2 - 1, 1 - y / height * 2, -depth / (span * 2), ...color);
        }
      }
      gl.viewport(0, 0, width, height);
      gl.clearColor(.91, .94, .96, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW);
      gl.drawArrays(gl.TRIANGLES, 0, data.length / 6);
      gl.disable(gl.DEPTH_TEST);
      const drawNetwork = (vertices, mode) => {
        const data = [];
        for (const { point, color } of vertices) {
          const [x, y, depth] = project(point);
          data.push(x / width * 2 - 1, 1 - y / height * 2, -depth / (span * 2), ...color);
        }
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW);
        gl.drawArrays(mode, 0, vertices.length);
      };
      drawNetwork(networks.lines.flatMap(({ a, b, color }) => [
        { point: a, color }, { point: b, color },
      ]), gl.LINES);
      drawNetwork(networks.markers.map(({ at, color }) => ({ point: at, color })), gl.POINTS);
      gl.enable(gl.DEPTH_TEST);
    } else {
      const ctx = fallback.getContext("2d");
      ctx.fillStyle = "#e8eff4"; ctx.fillRect(0, 0, width, height);
      const sorted = triangles.map(item => ({ ...item, projected: item.vertices.map(project) }))
        .sort((a, b) => a.projected.reduce((sum, p) => sum + p[2], 0) - b.projected.reduce((sum, p) => sum + p[2], 0));
      for (const item of sorted) {
        const light = normal(item.vertices);
        ctx.fillStyle = `rgb(${item.color.map(c => Math.round(Math.max(0, Math.min(1, c * light)) * 255)).join(",")})`;
        ctx.beginPath(); ctx.moveTo(item.projected[0][0], item.projected[0][1]);
        for (const p of item.projected.slice(1)) ctx.lineTo(p[0], p[1]);
        ctx.closePath(); ctx.fill();
      }
      ctx.lineWidth = Math.max(1, devicePixelRatio * 1.5);
      for (const { a, b, color } of networks.lines) {
        ctx.strokeStyle = `rgb(${color.map(c => Math.round(c * 255)).join(",")})`;
        const start = project(a), end = project(b);
        ctx.beginPath(); ctx.moveTo(start[0], start[1]); ctx.lineTo(end[0], end[1]); ctx.stroke();
      }
      for (const { at, color } of networks.markers) {
        ctx.fillStyle = `rgb(${color.map(c => Math.round(c * 255)).join(",")})`;
        const point = project(at);
        ctx.beginPath(); ctx.arc(point[0], point[1], Math.max(3, devicePixelRatio * 3), 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  function render() {
    const active = getActive(); root.hidden = !active;
    if (!active) { scene = null; status.textContent = ""; return; }
    try {
      const project = JSON.parse(active.json);
      const selected = project.active ?? project.floors[0]?.id;
      const options = { ...getOptions(), floorId: floor.value === "all" ? null : selected, showCeilings: ceilings.checked };
      scene = JSON.parse(active.editor.building_scene(JSON.stringify(options)));
      status.textContent = `${scene.floorIds.length} podlaží · ${scene.meshes.length} těles · ${scene.networks.routes.length} tras · ${scene.networks.passages.length} prostupů · ${scene.networks.devices.length} zařízení`;
      draw();
    } catch (error) {
      scene = null; status.textContent = `3D scénu nelze odvodit: ${error.message ?? error}`; draw();
    }
  }
  floor.addEventListener("change", render); ceilings.addEventListener("change", render);
  const display = renderer ? canvas : fallback;
  display.addEventListener("contextmenu", event => event.preventDefault());
  display.addEventListener("pointerdown", event => {
    if (event.button !== 0 && event.button !== 2) return;
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, button: event.button };
    display.setPointerCapture(event.pointerId);
  });
  display.addEventListener("pointermove", event => {
    if (pointer?.id !== event.pointerId) return;
    const dx = (event.clientX - pointer.x) * devicePixelRatio, dy = (event.clientY - pointer.y) * devicePixelRatio;
    pointer.x = event.clientX; pointer.y = event.clientY;
    if (pointer.button === 2) { camera.panX += dx; camera.panY += dy; }
    else { camera.yaw += dx / 180; camera.pitch = Math.max(-1.35, Math.min(1.35, camera.pitch + dy / 180)); }
    draw();
  });
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) display.addEventListener(name, () => { pointer = null; });
  display.addEventListener("wheel", event => { event.preventDefault(); camera.zoom = Math.max(.25, Math.min(8, camera.zoom * Math.exp(-event.deltaY * .001))); draw(); }, { passive: false });
  new ResizeObserver(draw).observe(root.querySelector(".building-3d-stage"));
  return { render };
}
