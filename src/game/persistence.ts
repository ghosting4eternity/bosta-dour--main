import {
  DEFAULT_EQUIPPED_COSMETICS,
  DEFAULT_OWNED_COSMETIC_IDS,
  getCosmeticById,
  type EquippedCosmetics,
} from './cosmetics';

export const PLATINUM_DISTANCE_THRESHOLD_M = 916_000;

const STORAGE_KEY = 'bounce_back_progress_v1';

export interface PersistentProgress {
  lifetimeDistanceMetres: number;
  bestSingleRunMetres: number;
  platinumUnlocked: boolean;
  platinumUnlockedAt: string | null;
  discoveredHistoricalIds: string[];
  totalCoinsCollected: number;
  walletCoins: number;
  walletGold: number;
  ownedCosmeticIds: string[];
  equippedCosmetics: EquippedCosmetics;
}

export interface ProgressStorageAdapter {
  load(): PersistentProgress;
  save(progress: PersistentProgress): void;
}

export function createEmptyProgress(): PersistentProgress {
  return {
    lifetimeDistanceMetres: 0,
    bestSingleRunMetres: 0,
    platinumUnlocked: false,
    platinumUnlockedAt: null,
    discoveredHistoricalIds: [],
    totalCoinsCollected: 0,
    walletCoins: 0,
    walletGold: 0,
    ownedCosmeticIds: [...DEFAULT_OWNED_COSMETIC_IDS],
    equippedCosmetics: { ...DEFAULT_EQUIPPED_COSMETICS },
  };
}

function normalizeOwnedCosmetics(raw: unknown): string[] {
  const validIds = new Set<string>(DEFAULT_OWNED_COSMETIC_IDS);
  if (Array.isArray(raw)) {
    for (const id of raw) {
      if (typeof id === 'string' && getCosmeticById(id)) {
        validIds.add(id);
      }
    }
  }
  return Array.from(validIds);
}

function normalizeEquippedCosmetics(
  raw: unknown,
  ownedIds: string[]
): EquippedCosmetics {
  const ownedSet = new Set(ownedIds);
  const obj = typeof raw === 'object' && raw !== null ? (raw as Partial<EquippedCosmetics>) : {};
  const pick = (cat: keyof EquippedCosmetics, fallback: string) => {
    const val = obj[cat];
    if (typeof val === 'string' && ownedSet.has(val) && getCosmeticById(val)?.category === cat) {
      return val;
    }
    return fallback;
  };
  return {
    sack: pick('sack', DEFAULT_EQUIPPED_COSMETICS.sack),
    character: pick('character', DEFAULT_EQUIPPED_COSMETICS.character),
    shirt: pick('shirt', DEFAULT_EQUIPPED_COSMETICS.shirt),
    hat: pick('hat', DEFAULT_EQUIPPED_COSMETICS.hat),
  };
}

export class LocalStorageProgressAdapter implements ProgressStorageAdapter {
  public load(): PersistentProgress {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createEmptyProgress();
    }
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return createEmptyProgress();
      const parsed = JSON.parse(raw) as Partial<PersistentProgress>;

      const discoveredHistoricalIds = Array.isArray(parsed.discoveredHistoricalIds)
        ? parsed.discoveredHistoricalIds.filter((id): id is string => typeof id === 'string')
        : [];
      const totalCoinsCollected =
        typeof parsed.totalCoinsCollected === 'number' &&
        Number.isFinite(parsed.totalCoinsCollected) &&
        parsed.totalCoinsCollected >= 0
          ? parsed.totalCoinsCollected
          : 0;

      // Backward-compatible migration: preserve existing coins/discoveries without overwriting
      const walletCoins =
        typeof parsed.walletCoins === 'number' &&
        Number.isFinite(parsed.walletCoins) &&
        parsed.walletCoins >= 0
          ? parsed.walletCoins
          : totalCoinsCollected;
      const walletGold =
        typeof parsed.walletGold === 'number' &&
        Number.isFinite(parsed.walletGold) &&
        parsed.walletGold >= 0
          ? parsed.walletGold
          : discoveredHistoricalIds.length * 2;

      const ownedCosmeticIds = normalizeOwnedCosmetics(parsed.ownedCosmeticIds);
      const equippedCosmetics = normalizeEquippedCosmetics(
        parsed.equippedCosmetics,
        ownedCosmeticIds
      );

      return {
        lifetimeDistanceMetres:
          typeof parsed.lifetimeDistanceMetres === 'number' &&
          Number.isFinite(parsed.lifetimeDistanceMetres) &&
          parsed.lifetimeDistanceMetres >= 0
            ? parsed.lifetimeDistanceMetres
            : 0,
        bestSingleRunMetres:
          typeof parsed.bestSingleRunMetres === 'number' &&
          Number.isFinite(parsed.bestSingleRunMetres) &&
          parsed.bestSingleRunMetres >= 0
            ? parsed.bestSingleRunMetres
            : 0,
        platinumUnlocked: Boolean(parsed.platinumUnlocked),
        platinumUnlockedAt:
          typeof parsed.platinumUnlockedAt === 'string' ? parsed.platinumUnlockedAt : null,
        discoveredHistoricalIds,
        totalCoinsCollected,
        walletCoins,
        walletGold,
        ownedCosmeticIds,
        equippedCosmetics,
      };
    } catch {
      return createEmptyProgress();
    }
  }

  public save(progress: PersistentProgress): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }
}

export class MemoryProgressAdapter implements ProgressStorageAdapter {
  private data: PersistentProgress;

  constructor(initial?: Partial<PersistentProgress>) {
    const base = createEmptyProgress();
    const owned = normalizeOwnedCosmetics(initial?.ownedCosmeticIds ?? base.ownedCosmeticIds);
    this.data = {
      ...base,
      ...initial,
      ownedCosmeticIds: owned,
      equippedCosmetics: normalizeEquippedCosmetics(
        initial?.equippedCosmetics ?? base.equippedCosmetics,
        owned
      ),
    };
  }

  public load(): PersistentProgress {
    return {
      ...this.data,
      discoveredHistoricalIds: [...this.data.discoveredHistoricalIds],
      ownedCosmeticIds: [...this.data.ownedCosmeticIds],
      equippedCosmetics: { ...this.data.equippedCosmetics },
    };
  }

  public save(progress: PersistentProgress): void {
    this.data = {
      ...progress,
      discoveredHistoricalIds: [...progress.discoveredHistoricalIds],
      ownedCosmeticIds: [...progress.ownedCosmeticIds],
      equippedCosmetics: { ...progress.equippedCosmetics },
    };
  }
}
