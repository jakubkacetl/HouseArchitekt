// Přepnutí plátna zachová potvrzenou scénu i kameru v jediném vlastníku.
export function createFallback(canvas, fallback, camera, redraw) {
  let renderer = null;
  let failed = false;
  function show() {
    camera.cancel();
    canvas.hidden = !!failed;
    fallback.hidden = !failed;
    redraw();
  }
  function initialize(createRenderer) {
    try { renderer = createRenderer(canvas); }
    catch (error) { renderer = null; console.warn("3D WebGL", error); }
    failed = !renderer;
    show();
  }
  canvas.addEventListener("webglcontextlost", event => {
    event.preventDefault();
    renderer = null; failed = true; show();
  });
  return {
    initialize,
    restore(createRenderer) { initialize(createRenderer); },
    fail(error) { console.warn("3D WebGL", error); renderer = null; failed = true; show(); },
    get renderer() { return renderer; },
    get display() { return failed ? fallback : canvas; },
    get active() { return failed; },
  };
}
