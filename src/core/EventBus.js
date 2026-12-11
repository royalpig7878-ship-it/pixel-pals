// Minimal event emitter, independent of Phaser so core systems stay unit-testable.
export class EventBus {
  constructor() {
    this.listeners = new Map();
  }

  on(event, fn, context) {
    if (!this.listeners.has(event)) this.listeners.set(event, []);
    this.listeners.get(event).push({ fn, context });
    return () => this.off(event, fn, context);
  }

  once(event, fn, context) {
    const off = this.on(event, (...args) => {
      off();
      fn.apply(context, args);
    });
    return off;
  }

  off(event, fn, context) {
    const list = this.listeners.get(event);
    if (!list) return;
    this.listeners.set(event, list.filter((l) => !(l.fn === fn && (context === undefined || l.context === context))));
  }

  /** Remove every listener registered with the given context (e.g. a scene on shutdown). */
  offContext(context) {
    for (const [event, list] of this.listeners) this.listeners.set(event, list.filter((l) => l.context !== context));
  }

  emit(event, ...args) {
    const list = this.listeners.get(event);
    if (!list) return;
    for (const { fn, context } of [...list]) fn.apply(context, args);
  }
}
