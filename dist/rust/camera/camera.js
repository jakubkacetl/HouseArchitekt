// Kamera je stav pohledu v pixelech plátna; nikdy nemění projekt ani volbu podlaží.
const DEFAULT = { yaw: -.75, pitch: .52, zoom: 1, panX: 0, panY: 0 };
const VIEWS = {
  isometric: { yaw: -.75, pitch: .52 },
  top: { yaw: 0, pitch: Math.PI / 2 },
  front: { yaw: 0, pitch: 0 },
  side: { yaw: Math.PI / 2, pitch: 0 },
};

export function createCamera(onChange) {
  const state = { ...DEFAULT };
  let pointer = null;
  let capturedBy = null;

  function cancel() {
    const old = pointer;
    pointer = null;
    const target = capturedBy;
    capturedBy = null;
    if (old && target?.hasPointerCapture?.(old.id)) target.releasePointerCapture(old.id);
  }
  function view(name) {
    if (!VIEWS[name]) return;
    cancel();
    Object.assign(state, VIEWS[name], { panX: 0, panY: 0, zoom: 1 });
    onChange();
  }
  function attach(canvas) {
    canvas.addEventListener("contextmenu", event => event.preventDefault());
    canvas.addEventListener("pointerdown", event => {
      if (event.button !== 0 && event.button !== 2 || pointer) return;
      pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, button: event.button };
      capturedBy = canvas;
      try { canvas.setPointerCapture(event.pointerId); }
      catch { pointer = null; capturedBy = null; }
    });
    canvas.addEventListener("pointermove", event => {
      if (pointer?.id !== event.pointerId || capturedBy !== canvas) return;
      const ratio = window.devicePixelRatio || 1;
      const dx = (event.clientX - pointer.x) * ratio;
      const dy = (event.clientY - pointer.y) * ratio;
      pointer.x = event.clientX; pointer.y = event.clientY;
      if (pointer.button === 2) {
        state.panX += dx; state.panY += dy;
      } else {
        state.yaw += dx / 180;
        state.pitch = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, state.pitch + dy / 180));
      }
      onChange();
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
      canvas.addEventListener(type, event => { if (pointer?.id === event.pointerId) cancel(); });
    }
    canvas.addEventListener("wheel", event => {
      event.preventDefault();
      state.zoom = Math.max(.25, Math.min(8, state.zoom * Math.exp(-event.deltaY * .001)));
      onChange();
    }, { passive: false });
  }
  return { state, attach, cancel, view };
}
