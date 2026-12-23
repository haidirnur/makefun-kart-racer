// Keyboard + on-screen mouse/touch buttons, merged into one input state.
export function createInput(onFirstInput, onAction) {
  const keys = new Set(), buttons = new Set();
  const state = { gas: false, brake: false, steer: 0, drift: false, item: false };
  const refresh = () => {
    state.gas = keys.has('up') || buttons.has('gas');
    state.brake = keys.has('down') || buttons.has('brake');
    state.steer = (keys.has('right') || buttons.has('right') ? 1 : 0) - (keys.has('left') || buttons.has('left') ? 1 : 0);
    state.drift = keys.has('drift') || buttons.has('drift');
    state.item = keys.has('item') || buttons.has('item');
  };
  const MAP = {
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    ShiftLeft: 'drift', ShiftRight: 'drift', Space: 'drift', KeyC: 'drift',
    KeyX: 'item', Enter: 'item', KeyE: 'item',
  };
  window.addEventListener('keydown', e => {
    onFirstInput();
    if (MAP[e.code]) { keys.add(MAP[e.code]); refresh(); e.preventDefault(); }
    if (e.code === 'KeyP' || e.code === 'Escape') onAction('pause');
    if (e.code === 'KeyR') onAction('restart');
    if (e.code === 'KeyH') onAction('help');
    if (e.code === 'Enter' || e.code === 'Space') onAction('confirm');
  });
  window.addEventListener('keyup', e => { if (MAP[e.code]) { keys.delete(MAP[e.code]); refresh(); } });
  document.querySelectorAll('[data-btn]').forEach(el => {
    const name = el.dataset.btn;
    const down = e => { e.preventDefault(); onFirstInput(); buttons.add(name); el.classList.add('on'); refresh(); };
    const up = () => { buttons.delete(name); el.classList.remove('on'); refresh(); };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointerleave', up);
    el.addEventListener('pointercancel', up);
  });
  return state;
}
