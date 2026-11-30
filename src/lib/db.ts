import { openDB } from 'idb'
import seed from '../data/seed.json'
import type { AppData } from '../types'

const DB_NAME = 'alquileres-deptos'
const STORE = 'kv'
const KEY = 'data'
const VERSION = 1

async function getDB() {
  return openDB(DB_NAME, VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE)
    },
  })
}

function seedData(): AppData {
  return structuredClone(seed) as unknown as AppData
}

export async function loadData(): Promise<AppData> {
  const db = await getDB()
  const saved = (await db.get(STORE, KEY)) as AppData | undefined
  if (saved && Array.isArray(saved.reservations)) {
    return {
      ...saved,
      exchangeRates: Array.isArray(saved.exchangeRates) ? saved.exchangeRates : [],
      commissions: {
        airbnb: saved.commissions?.airbnb ?? 0.15,
        booking: saved.commissions?.booking ?? 0.15,
      },
    }
  }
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
