import { useSyncExternalStore } from 'react';
import { emptyState } from './logic.js';

const KEY = 'trainer300:v1';
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...emptyState(), ...JSON.parse(raw) };
  } catch (e) { /* повреждённые данные — начинаем заново */ }
  return emptyState();
}
let state = load();
const subs = new Set();
function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* переполнение/запрет */ }
}
export function update(fn) { state = fn(state); persist(); subs.forEach((s) => s()); }
export const getState = () => state;
export function useStore() {
  return useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb); }, () => state, () => state);
}

export function useHash() {
  const get = () => (location.hash.replace(/^#/, '') || '/');
  return useSyncExternalStore((cb) => { addEventListener('hashchange', cb); return () => removeEventListener('hashchange', cb); }, get, get);
}
export const go = (path) => { location.hash = path; };
