import { createDexieRepo } from '../db/dexie';
import { createWalizkaStore } from './store';

/** App-wide singleton wired to IndexedDB. Tests build their own store with a memory repo. */
export const useWalizka = createWalizkaStore(createDexieRepo());
