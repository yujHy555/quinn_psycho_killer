// Tenant name and photograph index live together. The two display sheets
// and one fascia sheet batch across every shop in a street block.
export const tenants = [
  ['KOTA CORNER', 10],
  ['BRAAM BIKES', 9],
  ['SUPERETTE', 2],
  ['CITY PRESS', 1],
  ['JOBURG RADIO', 3],
  ['FRESH FRUIT', 2],
  ['DE KORTE DELI', 10],
  ['VINYL & CO.', 3],
  ['SUNDAY CUTS', 5],
  ['MELLE PHARMACY', 0],
  ['SNEAKER LAB', 6],
  ['JUTA BOOKS', 1],
  ['CORNER CAFÉ', 4],
  ['JOZI OPTICS', 11],
  ['SIMBA TAILORS', 15],
  ['THE RUSK BOX', 4],
  ['ASA FLORIST', 8],
  ['QUINN CYCLES', 9],
  ['RANK TYRES', 12],
  ['THE BREAD HOUSE', 4],
  ['KASI PRINT', 16],
  ['BRAAM GALLERY', 7],
  ['SOWETO BEATS', 3],
  ['NIGHT OWL', 11],
  ['THE SPICE SHOP', 13],
  ['VUKA COFFEE', 4],
  ['MURAL STUDIO', 7],
  ['RANK RECORDS', 3],
  ['SWEET TOOTH', 14],
  ['KEYS & LOCKS', 17],
  ['EGOLI FOTO', 16],
  ['DE BEER ARTS', 7],
  ['SUNDAE', 14],
  ['PEPPER & SALT', 13],
  ['URBAN THREADS', 6],
  ['MY KITCHEN', 10],
]

// Prefer the authored business, unless it would duplicate a neighbour.
// Use physical distance so this also covers opposite sides of a junction.
export function directory() {
  const placed = []
  return (x, z, preferred) => {
    let photos = 0
    const used = new Set()
    for (const store of placed) {
      const d = (store.x - x) ** 2 + (store.z - z) ** 2
      if (d < 46 * 46) used.add(store.id)
      if (d < 23 * 23) photos |= 1 << tenants[store.id][1]
    }
    for (const byPhoto of [true, false]) {
      for (let k = 0; k < tenants.length; k++) {
        const id = (preferred + k * 11) % tenants.length
        if (used.has(id) || (byPhoto && photos & (1 << tenants[id][1]))) continue
        placed.push({ x, z, id })
        return id
      }
    }
    const id = preferred % tenants.length
    placed.push({ x, z, id })
    return id
  }
}
