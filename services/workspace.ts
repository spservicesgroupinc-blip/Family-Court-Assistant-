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

export async function getAllCases(): Promise<Workspace[]> {
  const db = await database();
  try {
    return (await db.getAll('cases')) as Workspace[];
  } finally {
    db.close();
  }
}

/**
 * Hydrates cases downloaded from Google Apps Script / Drive into local IndexedDB,
 * resolving any name collisions safely and selecting the most recently updated cloud case.
 */
export async function mergeCloudCases(cloudCases: Workspace[]): Promise<string | null> {
  if (!cloudCases.length) return null;
  const db = await database();
  try {
    const tx = db.transaction('cases', 'readwrite');
    const existingAll = (await tx.store.getAll()) as Workspace[];
    const byId = new Map(existingAll.map((c) => [c.id, c]));
    const usedNames = new Map(existingAll.map((c) => [c.name.toLowerCase(), c.id]));

    let firstSyncedId: string | null = null;
    for (const remote of cloudCases) {
      if (!remote?.id) continue;
      const local = byId.get(remote.id);
      if (local && local.revision > remote.revision) {
        if (!firstSyncedId) firstSyncedId = local.id;
        continue;
      }
      let safeName = String(remote.name || 'Synced case').trim() || 'Synced case';
      const ownerOfName = usedNames.get(safeName.toLowerCase());
      if (ownerOfName && ownerOfName !== remote.id) {
        let suffix = 2;
        while (usedNames.has(`${safeName} (${suffix})`.toLowerCase())) suffix++;
        safeName = `${safeName} (${suffix})`;
      }
      usedNames.set(safeName.toLowerCase(), remote.id);
      const merged: Workspace = {
        id: remote.id,
        name: safeName,
        situation: remote.situation,
        revision: Number(remote.revision || 0),
        files: Array.isArray(remote.files) ? remote.files : [],
        notes: Array.isArray(remote.notes) ? remote.notes : [],
        messages: Array.isArray(remote.messages) ? remote.messages : [],
        profile: {
          fullName: remote.profile?.fullName ?? '',
          opponentName: remote.profile?.opponentName ?? '',
          county: remote.profile?.county ?? '',
          children: remote.profile?.children ?? '',
          causeNumber: remote.profile?.causeNumber ?? '',
          role: remote.profile?.role === 'Respondent' ? 'Respondent' : 'Petitioner',
        },
      };
      await tx.store.put(merged);
      if (!firstSyncedId) firstSyncedId = merged.id;
    }
    await tx.done;
    return firstSyncedId;
  } finally {
    db.close();
  }
}
