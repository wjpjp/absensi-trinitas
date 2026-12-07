import { EventEmitter } from 'node:events';

const bus = new EventEmitter();
bus.setMaxListeners(2000);

export function broadcast(type, data = {}) {
  bus.emit('event', {
    type,
    ...data,
    at: new Date().toISOString()
  });
}

export function subscribe(listener) {
  bus.on('event', listener);
  return () => bus.off('event', listener);
}
