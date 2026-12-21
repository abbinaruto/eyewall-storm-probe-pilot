// Keyboard + mouse input. Keys are tracked as held state; one-shot
// actions (probe, camera, pause) fire on keydown through a callback.

export class Input {
  constructor(onAction) {
    this.keys = new Set();
    this.onAction = onAction;
    this.mouseSteer = null; // {x:-1..1, y:-1..1} while mouse is held down
    window.addEventListener("keydown", (e) => this.keyDown(e));
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => { this.keys.clear(); this.mouseSteer = null; });
  }

  keyDown(e) {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      e.preventDefault();
    }
    if (e.repeat) return;
    this.keys.add(e.code);
    const actions = {
      Space: "probe", KeyC: "camera", KeyP: "pause", KeyR: "restart",
      KeyH: "help", Enter: "confirm",
      Digit1: "sortie1", Digit2: "sortie2", Digit3: "sortie3",
    };
    if (actions[e.code]) this.onAction(actions[e.code]);
  }

  attachMouse(canvas) {
    canvas.addEventListener("pointerdown", (e) => this.setMouse(e, canvas));
    canvas.addEventListener("pointermove", (e) => {
      if (this.mouseSteer) this.setMouse(e, canvas);
    });
    const release = () => { this.mouseSteer = null; };
    canvas.addEventListener("pointerup", release);
    canvas.addEventListener("pointerleave", release);
  }

  setMouse(e, canvas) {
    const r = canvas.getBoundingClientRect();
    this.mouseSteer = {
      x: ((e.clientX - r.left) / r.width) * 2 - 1,
      y: ((e.clientY - r.top) / r.height) * 2 - 1,
    };
  }

  // -1..1 control axes for this frame.
  axes() {
    const k = this.keys;
    let roll = 0, pitch = 0, throttle = 0;
    if (k.has("KeyA") || k.has("ArrowLeft")) roll -= 1;
    if (k.has("KeyD") || k.has("ArrowRight")) roll += 1;
    if (k.has("ArrowUp")) pitch -= 1; // stick forward: nose down, like a real yoke
    if (k.has("ArrowDown")) pitch += 1;
    if (k.has("KeyW") || k.has("ShiftLeft")) throttle += 1;
    if (k.has("KeyS") || k.has("ControlLeft")) throttle -= 1;
    if (this.mouseSteer) {
      roll = this.mouseSteer.x * 1.4;
      pitch = -this.mouseSteer.y * 1.2;
    }
    const cap = (v) => Math.max(-1, Math.min(1, v));
    return { roll: cap(roll), pitch: cap(pitch), throttle };
  }
}
