// Mouse and keyboard input, read once a frame. Clicks are queued with their canvas
// coordinates (the canvas is scaled to the window, so client pixels are converted to the
// 1280x720 logical field). Keys set one-shot action flags the loop consumes.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

export function createInput(canvas) {
  const clicks = [];
  const mouse = { x: 640, y: 360, inside: false };
  let actions = 0;
  const toolKeys = [0, 0, 0]; // one-shot: 1/2/3 select a tool
  const seedKeys = {}; // one-shot: Q W E R T select a seed type
  let hoverPlot = -1;

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }

  canvas.addEventListener('pointermove', (event) => {
    const p = toLogical(event);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.inside = true;
  });
  canvas.addEventListener('pointerleave', () => { mouse.inside = false; });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toLogical(event);
    mouse.x = p.x;
    mouse.y = p.y;
    clicks.push({ x: p.x, y: p.y, button: event.button });
  });
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key === ' ' || key === 'enter') { actions |= ACTION_CONFIRM; event.preventDefault(); }
    else if (key === 'p' || key === 'escape') actions |= ACTION_PAUSE;
    else if (key === 'm') actions |= ACTION_MUTE;
    else if (key === '1' || key === '2' || key === '3') toolKeys[Number(key) - 1] = 1;
    else if (key === 'q' || key === 'w' || key === 'e' || key === 'r' || key === 't') seedKeys[key] = 1;
  });

  return {
    mouse,
    get hoverPlot() { return hoverPlot; },
    setHoverPlot(index) { hoverPlot = index; },
    takeClicks() { return clicks.splice(0, clicks.length); },
    takeActions() { const taken = actions; actions = 0; return taken; },
    takeToolKeys() {
      const taken = [...toolKeys];
      toolKeys[0] = 0; toolKeys[1] = 0; toolKeys[2] = 0;
      return taken;
    },
    takeSeedKeys() {
      const taken = { ...seedKeys };
      for (const k of Object.keys(seedKeys)) delete seedKeys[k];
      return taken;
    },
  };
}
