const hints = [
  "Klikněte na první bod kóty.",
  "Klikněte na druhý bod, u tloušťky zdi na protější líc.",
  "Klikněte pro umístění kótovací čáry."
];

export function dimensionTool(button, { context, redraw, message, commit }) {
  let tool = null, edges = [], preview = null, rejected = false;
  function stop() {
    tool?.free();
    tool = preview = null;
    rejected = false;
    edges = [];
    button.setAttribute("aria-pressed", "false");
  }
  function hint() {
    const stage = preview?.stage ?? 0;
    message(hints[stage] + (stage < 2 ? " Shift vypne přichycení." : "")
      + " Pravý klik ukončí kótování, pravé tažení posune pohled.");
  }
  function start() {
    const { editor, floorId } = context();
    if (!editor) return;
    try {
      tool = editor.dimension_tool(floorId);
      const point = ([x_mm, y_mm]) => ({ x_mm, y_mm });
      edges = JSON.parse(tool.outline()).map(pair => pair.map(point));
      button.setAttribute("aria-pressed", "true");
      hint();
      redraw();
    } catch (error) {
      stop();
      message(String(error), true);
    }
  }
  function input(p, shift, click = false) {
    const { editor } = context();
    if (!editor || !tool) return;
    try {
      const result = editor.dimension_input(tool, p.x_mm, p.y_mm, p.pixelsPerMm, shift,
        click ? "dim-" + crypto.randomUUID() : undefined);
      if (!result) {
        stop();
        commit();
        start();
        return;
      }
      preview = JSON.parse(result);
      redraw();
      if (click || (rejected && preview.line)) {
        rejected = false;
        hint();
      }
    } catch (error) {
      rejected = true;
      message(String(error), true);
    }
  }
  function leave() {
    if (!preview) return;
    preview = null;
    redraw();
  }
  return { start, stop, input, leave, get active() { return !!tool; },
    get layer() { return tool ? { edges, preview } : null; } };
}
