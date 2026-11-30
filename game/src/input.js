// Keyboard and mouse, read fresh every frame. The game never trusts a stale
// key: every poll rebuilds the intent from the keys actually held down.
export function createInput(canvas) {
  const keys = new Set();
  const input = {
    mx: 0,
    my: 0,
    gather: false,
    swing: false,
    // Mouse position in canvas (CSS) pixels; main.js converts it to world.
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    clicked: false,
    buildKey: null, // 'campfire' | 'wall' | 'torch' | 'shelter' | null
    eatKey: null, // 'berry' | 'mushroom' | 'meat' | null
    pausePressed: false,
    restartPressed: false,
    startPressed: false,
  };

  const KEY_BUILD = { Digit1: 'campfire', Digit2: 'wall', Digit3: 'torch', Digit4: 'shelter' };
  const KEY_EAT = { KeyQ: 'berry', KeyZ: 'mushroom', KeyX: 'meat' };

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.code);
    if (KEY_BUILD[event.code]) input.buildKey = KEY_BUILD[event.code];
    if (KEY_EAT[event.code]) input.eatKey = KEY_EAT[event.code];
    if (event.code === 'KeyP' || event.code === 'Escape') input.pausePressed = true;
    if (event.code === 'KeyR') input.restartPressed = true;
    if (event.code === 'Enter' || event.code === 'Space') input.startPressed = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
  });
  canvas.addEventListener('mousedown', (event) => {
    if (event.button !== 0) return;
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
    input.mouseDown = true;
    input.clicked = true;
  });
  window.addEventListener('mouseup', () => { input.mouseDown = false; });

  /** Rebuild the movement/gather intent from the keys held right now. */
  input.poll = () => {
    let mx = 0;
    let my = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
    input.mx = mx;
    input.my = my;
    input.gather = keys.has('KeyE');
    input.swing = input.mouseDown || keys.has('Space');
  };

  /** One-shot flags, consumed by main.js once per frame. */
  input.consume = () => {
    const once = {
      clicked: input.clicked,
      buildKey: input.buildKey,
      eatKey: input.eatKey,
      pausePressed: input.pausePressed,
      restartPressed: input.restartPressed,
      startPressed: input.startPressed,
    };
    input.clicked = false;
    input.buildKey = null;
    input.eatKey = null;
    input.pausePressed = false;
    input.restartPressed = false;
    input.startPressed = false;
    return once;
  };

  return input;
}
