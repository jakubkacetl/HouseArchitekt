// Trojúhelníky a sítě vznikají nad stejnou potvrzenou revizí.
import { networkPrimitives } from "../networks/networks.js";
import { createCamera } from "../../camera/camera.js";
import { drawCanvas } from "../../canvas/canvas.js";
import { createFallback } from "../../fallback/fallback.js";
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
  const views = root.querySelector("#building-3d-view");
  const cameraControl = createCamera(draw);
  const camera = cameraControl.state;
  let scene = null;
  const mode = createFallback(canvas, fallback, cameraControl, () => { updateStatus(); draw(); });

  function updateStatus() {
    if (!scene) return;
    status.textContent = `${scene.floorIds.length} podlaží · ${scene.meshes.length} těles · ${scene.networks.routes.length} tras · ${scene.networks.passages.length} prostupů · ${scene.networks.devices.length} zařízení${mode.active ? " · náhradní Canvas 2D" : ""}`;
  }

  function draw() {
    const display = mode.display;
    const ratio = window.devicePixelRatio || 1;
    const width = Math.max(1, Math.round(display.clientWidth * ratio));
    const height = Math.max(1, Math.round(display.clientHeight * ratio));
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
    if (mode.renderer) {
      const { gl, buffer } = mode.renderer;
      const data = [];
      for (const item of triangles) {
        const color = item.color.map(channel => Math.max(0, Math.min(1, channel * normal(item.vertices))));
        for (const vertex of item.vertices) {
          const [x, y, depth] = project(vertex);
          data.push(x / width * 2 - 1, 1 - y / height * 2, -depth / (span * 2), ...color);
        }
      }
      try {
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
      } catch (error) { mode.fail(error); }
    } else {
      drawCanvas(fallback, triangles, networks, project, normal);
    }
  }
  function render() {
    cameraControl.cancel();
    const active = getActive(); root.hidden = !active;
    if (!active) { scene = null; cameraControl.cancel(); status.textContent = ""; return; }
    try {
      const project = JSON.parse(active.json);
      const selected = project.active ?? project.floors[0]?.id;
      const options = { ...getOptions(), floorId: floor.value === "all" ? null : selected, showCeilings: ceilings.checked };
      scene = JSON.parse(active.editor.building_scene(JSON.stringify(options)));
      updateStatus();
      draw();
    } catch (error) {
      scene = null; status.textContent = `3D scénu nelze odvodit: ${error.message ?? error}`; draw();
    }
  }
  floor.addEventListener("change", () => { cameraControl.cancel(); render(); });
  ceilings.addEventListener("change", () => { cameraControl.cancel(); render(); });
  views.addEventListener("change", () => cameraControl.view(views.value));
  cameraControl.attach(canvas); cameraControl.attach(fallback);
  mode.initialize(webgl);
  canvas.addEventListener("webglcontextrestored", () => { mode.restore(webgl); render(); });
  new ResizeObserver(draw).observe(root.querySelector(".building-3d-stage"));
  return { render };
}
