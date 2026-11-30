import { openDB } from 'idb'
import localSeed from 'virtual:seed'
import type { AppData } from '../types'

const DB_NAME = 'alquileres-deptos'
const STORE = 'kv'
const KEY = 'data'
const CACHE_KEY = 'remote-cache'
const VERSION = 1

/**
 * Los datos reales de la planilla (nombres, teléfonos) no se versionan.
 * `src/data/seed.json` está en .gitignore y se genera con
 * `scripts/import_xlsx.py`. El plugin de Vite solo lo empaqueta en desarrollo
 * (`npm run dev` o `SEED=1`); en el build público no entra, así que el seed
 * queda vacío y los datos se cargan desde Supabase.
 */
async function getDB() {
  return openDB(DB_NAME, VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE)
    },
  })
}

export function seedData(): AppData {
  return normalize((localSeed ?? {}) as Partial<AppData>)
}

function normalize(saved: Partial<AppData>): AppData {
  return {
    reservations: Array.isArray(saved.reservations) ? saved.reservations : [],
    priceRules: Array.isArray(saved.priceRules) ? saved.priceRules : [],
    priceOverrides: Array.isArray(saved.priceOverrides) ? saved.priceOverrides : [],
    exchangeRates: Array.isArray(saved.exchangeRates) ? saved.exchangeRates : [],
    commissions: {
      airbnb: saved.commissions?.airbnb ?? 0.15,
      booking: saved.commissions?.booking ?? 0.15,
    },
  }
}

/** Datos locales completos (modo sin Supabase). */
export async function loadData(): Promise<AppData> {
  const db = await getDB()
  const saved = (await db.get(STORE, KEY)) as AppData | undefined
  if (saved && Array.isArray(saved.reservations)) return normalize(saved)
  const initial = seedData()
  await db.put(STORE, initial, KEY)
  return initial
}

export async function saveData(data: AppData): Promise<void> {
  const db = await getDB()
  await db.put(STORE, data, KEY)
}

export async function resetData(): Promise<AppData> {
  const initial = seedData()
  await saveData(initial)
  return initial
}

/**
 * Copia local de la base remota, solo para pintar la app al instante.
 * Nunca se usa como fuente de verdad cuando Supabase está configurado.
 */
export async function readCache(): Promise<AppData | null> {
  try {
    const db = await getDB()
    const cached = (await db.get(STORE, CACHE_KEY)) as AppData | undefined
    if (!cached || !Array.isArray(cached.reservations)) return null
    return normalize(cached)
  } catch {
    return null
  }
}

export async function writeCache(data: AppData): Promise<void> {
  const db = await getDB()
  await db.put(STORE, data, CACHE_KEY)
}
