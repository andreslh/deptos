#!/usr/bin/env node
/**
 * Falla si el build de `dist/` contiene datos reales del seed local
 * (nombres o teléfonos de huéspedes). Se corre antes de publicar.
 */
import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const seedFile = path.join(root, 'src/data/seed.json')
const dist = path.join(root, 'dist')

if (!fs.existsSync(seedFile)) {
  console.log('No hay seed local: no hay datos que controlar.')
  process.exit(0)
}

if (!fs.existsSync(dist)) {
  console.error('No existe dist/. Corré el build primero.')
  process.exit(1)
}

const seed = JSON.parse(fs.readFileSync(seedFile, 'utf8'))
const values = new Set()
for (const reservation of seed.reservations ?? []) {
  for (const field of ['guestName', 'contactName', 'phone']) {
    const value = reservation?.[field]
    if (typeof value === 'string') values.add(value.trim())
  }
}

// Solo valores distintivos, para no dar falsos positivos con textos comunes.
const needles = [...values].filter((value) => value.length >= 5)
if (needles.length === 0) {
  console.log('El seed no tiene valores distintivos para controlar.')
  process.exit(0)
}

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    return entry.isDirectory() ? walk(full) : [full]
  })
}

const hits = []
for (const file of walk(dist)) {
  const text = fs.readFileSync(file, 'latin1')
  for (const needle of needles) {
    if (text.includes(needle)) hits.push({ file: path.relative(root, file), needle })
  }
}

if (hits.length > 0) {
  console.error('ERROR: dist/ contiene datos reales del seed (PII):')
  for (const hit of hits.slice(0, 20)) console.error(`  ${hit.file} → ${hit.needle}`)
  process.exit(1)
}

console.log(`OK: dist/ sin datos del seed (${needles.length} valores controlados).`)
