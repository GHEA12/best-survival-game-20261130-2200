// Lanternwood — keyboard and mouse. WASD or arrows to walk, mouse to aim the
// axe, E to eat a berry, 1-3 to craft, M to mute, Enter to start or restart.
export function createInput() {
  return {
    left: false,
    right: false,
    up: false,
    down: false,
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    clicked: false,
  };
}

export function bindInput(input, canvas, hooks) {
  const keyMap = {
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
  };
  window.addEventListener('keydown', (e) => {
    if (keyMap[e.code] !== undefined) {
      input[keyMap[e.code]] = true;
      e.preventDefault();
    }
    if (e.code === 'KeyE' && !e.repeat) hooks.onEat();
    if (e.code === 'Digit1' && !e.repeat) hooks.onCraft('campfire');
    if (e.code === 'Digit2' && !e.repeat) hooks.onCraft('torch');
    if (e.code === 'Digit3' && !e.repeat) hooks.onCraft('spear');
    if (e.code === 'KeyM' && !e.repeat) hooks.onMute();
    if (e.code === 'Enter' && !e.repeat) hooks.onConfirm();
    if (e.code === 'Escape' && !e.repeat) hooks.onCancel();
  });
  window.addEventListener('keyup', (e) => {
    if (keyMap[e.code] !== undefined) input[keyMap[e.code]] = false;
  });
  const trackMouse = (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - rect.left) / rect.width) * canvas.width;
    input.mouseY = ((e.clientY - rect.top) / rect.height) * canvas.height;
  };
  canvas.addEventListener('mousemove', trackMouse);
  canvas.addEventListener('mousedown', (e) => {
    trackMouse(e);
    input.mouseDown = true;
    input.clicked = true;
    hooks.onClick(input.mouseX, input.mouseY);
  });
  window.addEventListener('mouseup', () => {
    input.mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}
