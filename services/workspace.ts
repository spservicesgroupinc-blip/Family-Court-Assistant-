import { openDB } from 'idb';
import type { Workspace } from '../types';

export function emptyCase(name: string): Workspace {
  return {
    id: crypto.randomUUID(),
    name,
    revision: 0,
    files: [],
    notes: [],
    messages: [],
    profile: {
      fullName: '',
      opponentName: '',
      county: '',
      children: '',
      causeNumber: '',
      role: 'Petitioner',
    },
  };
}

const database = () =>
  openDB('selfrep-cases', 1, {
    upgrade(db) {
      db.createObjectStore('cases', { keyPath: 'id' }).createIndex('name', 'name', { unique: true });
    },
  });

export async function openCases() {
  const db = await database();
  try {
    const tx = db.transaction('cases', 'readwrite');
    let names = await tx.store.index('name').getAllKeys();
    if (!names.length) {
      const first = emptyCase('My case');
      const files = JSON.parse(localStorage.getItem('caseFiles') || '[]');
      first.files = files.filter(
        (file: { id: string }) => !['seed-iptg-2024', 'seed-exchange-log'].includes(file.id),
      );
      Object.assign(first.profile, JSON.parse(localStorage.getItem('userProfile') || '{}'));
      await tx.store.add(first);
      names = [first.id];
    }
    const cases: { id: string; name: string }[] = [];
    let cursor = await tx.store.index('name').openKeyCursor();
    while (cursor) {
      cases.push({ id: String(cursor.primaryKey), name: String(cursor.key) });
      cursor = await cursor.continue();
    }
    const current = await tx.store.get(
      cases.find((c) => c.id === sessionStorage.getItem('activeCase'))?.id ?? names[0],
    );
    await tx.done;
    return { cases, current: current as Workspace };
  } finally {
    db.close();
  }
}

export async function writeCase(next: Workspace) {
  const db = await database();
  try {
    const tx = db.transaction('cases', 'readwrite');
    const previous: Workspace | undefined = await tx.store.get(next.id);
    if (previous && previous.revision !== next.revision)
      throw new Error('This case changed in another tab. Reload before saving.');
    const saved = { ...next, revision: next.revision + 1 };
    await Promise.all([tx.store.put(saved), tx.done]);
    return saved;
  } finally {
    db.close();
  }
}
