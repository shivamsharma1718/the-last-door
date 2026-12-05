/**
 * Game 11: THE LAST DOOR - 3D Environment, Collision & Traversal Verification (Step 3)
 *
 * Validates:
 * 1. Visual solid descriptors vs. LAST_DOOR_STATIC_OBSTACLES (no duplicated coordinate tables)
 * 2. Last Door barrier descriptor & sliding leaf clearance vs. LAST_DOOR_BARRIER_OBSTACLE
 * 3. Perimeter wall interior-face alignment with LAST_DOOR_ZONES & constrainLastDoorPosition()
 * 4. Overhead doorway openings (no floor-level visual obstruction) & player-sized traversal
 * 5. Initial player spawn walkability & arena dimensions
 */

import {
  GAME11_TOTAL_WIDTH,
  GAME11_TOTAL_DEPTH,
  INITIAL_GAME11_POS,
  PLAYER_RADIUS,
  DOORWAY_PLANE_Z,
  DOORWAY_CROSSING_Z,
  DOORWAY_HALF_WIDTH,
  type AABB,
} from './game11Types'
import {
  LAST_DOOR_ZONES,
  LAST_DOOR_STATIC_OBSTACLES,
  LAST_DOOR_BARRIER_OBSTACLE,
  constrainLastDoorPosition,
  isPointInWalkableZones,
} from './game11Logic'
import {
  LAST_DOOR_VISUAL_SOLID_BOXES,
  LAST_DOOR_VISUAL_BARRIER_BOX,
  LAST_DOOR_PERIMETER_WALLS,
  LAST_DOOR_VISUAL_OPENINGS,
  getLastDoorLeafBoxes,
} from './TheLastDoorArchitecture'

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`[Assertion Failed]: ${message}`)
  }
}

function aabbEquals(a: AABB, b: AABB, eps = 1e-6): boolean {
  return (
    Math.abs(a.minX - b.minX) <= eps &&
    Math.abs(a.maxX - b.maxX) <= eps &&
    Math.abs(a.minZ - b.minZ) <= eps &&
    Math.abs(a.maxZ - b.maxZ) <= eps
  )
}

function aabbContainedIn(inner: AABB, outer: AABB, eps = 1e-6): boolean {
  return (
    inner.minX >= outer.minX - eps &&
    inner.maxX <= outer.maxX + eps &&
    inner.minZ >= outer.minZ - eps &&
    inner.maxZ <= outer.maxZ + eps
  )
}

function aabbIntersects(a: AABB, b: AABB, eps = 1e-6): boolean {
  return (
    a.minX < b.maxX - eps &&
    a.maxX > b.minX + eps &&
    a.minZ < b.maxZ - eps &&
    a.maxZ > b.minZ + eps
  )
}

console.log('>>> [Game 11 Arena & Collision Verification] Starting tests...')

// ===========================================================================
// 1. Arena Dimensions & Initial Spawn Walkability
// ===========================================================================
assert(GAME11_TOTAL_WIDTH === 40.0, 'Total arena width must be 40.0m')
assert(GAME11_TOTAL_DEPTH === 48.0, 'Total arena depth must be 48.0m')

const spawnX = INITIAL_GAME11_POS[0]
const spawnZ = INITIAL_GAME11_POS[2]
assert(
  isPointInWalkableZones(spawnX, spawnZ, PLAYER_RADIUS, false),
  'Initial player spawn must be walkable'
)
const constrainedSpawn = constrainLastDoorPosition(
  { x: spawnX, z: spawnZ },
  { x: spawnX, z: spawnZ },
  PLAYER_RADIUS,
  false
)
assert(
  constrainedSpawn.x === spawnX && constrainedSpawn.z === spawnZ,
  'Initial player spawn must be unobstructed'
)

// ===========================================================================
// 2. Visual Solid Descriptors vs. LAST_DOOR_STATIC_OBSTACLES
// ===========================================================================
for (const visualBox of LAST_DOOR_VISUAL_SOLID_BOXES) {
  const covered = LAST_DOOR_STATIC_OBSTACLES.some((obstacle) =>
    aabbContainedIn(visualBox.aabb, obstacle)
  )
  assert(
    covered,
    `Visual solid box '${visualBox.id}' must be covered by LAST_DOOR_STATIC_OBSTACLES`
  )
}

for (const obstacle of LAST_DOOR_STATIC_OBSTACLES) {
  const hasVisual = LAST_DOOR_VISUAL_SOLID_BOXES.some((visualBox) =>
    aabbContainedIn(visualBox.aabb, obstacle)
  )
  assert(
    hasVisual,
    `Collision obstacle [${obstacle.minX}..${obstacle.maxX}, ${obstacle.minZ}..${obstacle.maxZ}] must have a visual solid descriptor`
  )
}

// ===========================================================================
// 3. Last Door Barrier Descriptor & Sliding Leaf Clearance
// ===========================================================================
assert(
  aabbEquals(LAST_DOOR_VISUAL_BARRIER_BOX, LAST_DOOR_BARRIER_OBSTACLE),
  'LAST_DOOR_VISUAL_BARRIER_BOX must match LAST_DOOR_BARRIER_OBSTACLE'
)

const [sealedLeft, sealedRight] = getLastDoorLeafBoxes(false)
assert(
  sealedLeft.minX === -DOORWAY_HALF_WIDTH &&
    sealedLeft.maxX === 0 &&
    sealedRight.minX === 0 &&
    sealedRight.maxX === DOORWAY_HALF_WIDTH,
  'Sealed door leaves must meet at X = 0 and span [-DOORWAY_HALF_WIDTH, DOORWAY_HALF_WIDTH]'
)

const [unsealedLeft, unsealedRight] = getLastDoorLeafBoxes(true)
assert(
  unsealedLeft.maxX < -DOORWAY_HALF_WIDTH && unsealedRight.minX > DOORWAY_HALF_WIDTH,
  'Unsealed door leaves must retract completely outside [-DOORWAY_HALF_WIDTH, DOORWAY_HALF_WIDTH]'
)

// ===========================================================================
// 4. Perimeter Wall Alignment with LAST_DOOR_ZONES & constrainLastDoorPosition
// ===========================================================================
for (const wall of LAST_DOOR_PERIMETER_WALLS) {
  // No perimeter wall may intrude into any walkable zone interior
  const overlapsZone = LAST_DOOR_ZONES.some((zone) => aabbIntersects(wall.aabb, zone))
  assert(
    !overlapsZone,
    `Perimeter wall '${wall.id}' must not overlap walkable interior of LAST_DOOR_ZONES`
  )

  // Every perimeter wall must touch at least one walkable zone boundary on an inner face
  const touchesZoneBoundary = LAST_DOOR_ZONES.some(
    (zone) =>
      Math.abs(wall.aabb.maxX - zone.minX) < 1e-6 ||
      Math.abs(wall.aabb.minX - zone.maxX) < 1e-6 ||
      Math.abs(wall.aabb.maxZ - zone.minZ) < 1e-6 ||
      Math.abs(wall.aabb.minZ - zone.maxZ) < 1e-6
  )
  assert(
    touchesZoneBoundary,
    `Perimeter wall '${wall.id}' inner face must align with a LAST_DOOR_ZONES boundary`
  )
}

// Probe outer bounds with constrainLastDoorPosition & isPointInWalkableZones (PLAYER_RADIUS = 0.35)
const westClamp = constrainLastDoorPosition(
  { x: -20.5, z: 6.0 },
  { x: -18.5, z: 6.0 },
  PLAYER_RADIUS,
  false
)
assert(
  westClamp.x >= -19.8 + PLAYER_RADIUS - 1e-6 && westClamp.x === -18.5,
  `West wing outer wall must block player at X < -19.45, got ${westClamp.x}`
)
assert(
  isPointInWalkableZones(-19.8 + PLAYER_RADIUS, 6.0, PLAYER_RADIUS, false) &&
    !isPointInWalkableZones(-19.8 + PLAYER_RADIUS - 0.01, 6.0, PLAYER_RADIUS, false),
  'West wing outer boundary must enforce exact PLAYER_RADIUS clearance at X = -19.45'
)

const eastClamp = constrainLastDoorPosition(
  { x: 20.5, z: 6.0 },
  { x: 18.5, z: 6.0 },
  PLAYER_RADIUS,
  false
)
assert(
  eastClamp.x <= 19.8 - PLAYER_RADIUS + 1e-6 && eastClamp.x === 18.5,
  `East wing outer wall must block player at X > 19.45, got ${eastClamp.x}`
)
assert(
  isPointInWalkableZones(19.8 - PLAYER_RADIUS, 6.0, PLAYER_RADIUS, false) &&
    !isPointInWalkableZones(19.8 - PLAYER_RADIUS + 0.01, 6.0, PLAYER_RADIUS, false),
  'East wing outer boundary must enforce exact PLAYER_RADIUS clearance at X = 19.45'
)

const southClamp = constrainLastDoorPosition(
  { x: 0, z: 23.5 },
  { x: 0, z: 21.5 },
  PLAYER_RADIUS,
  false
)
assert(
  southClamp.z <= 22.8 - PLAYER_RADIUS + 1e-6 && southClamp.z === 21.5,
  `South airlock wall must block player at Z > 22.45, got ${southClamp.z}`
)
assert(
  isPointInWalkableZones(0, 22.8 - PLAYER_RADIUS, PLAYER_RADIUS, false) &&
    !isPointInWalkableZones(0, 22.8 - PLAYER_RADIUS + 0.01, PLAYER_RADIUS, false),
  'South airlock boundary must enforce exact PLAYER_RADIUS clearance at Z = 22.45'
)

const northSealedClamp = constrainLastDoorPosition(
  { x: 0, z: -22.5 },
  { x: 0, z: -21.0 },
  PLAYER_RADIUS,
  false
)
assert(
  northSealedClamp.z >= DOORWAY_PLANE_Z + PLAYER_RADIUS - 1e-6 && northSealedClamp.z === -21.0,
  `Sealed Last Door must block player at Z >= ${DOORWAY_PLANE_Z + PLAYER_RADIUS}, got ${northSealedClamp.z}`
)

// ===========================================================================
// 5. Overhead Doorway Openings & Player-Sized Traversal
// ===========================================================================
for (const opening of LAST_DOOR_VISUAL_OPENINGS) {
  assert(
    opening.lintelMinY > 3.0,
    `Opening '${opening.id}' lintelMinY (${opening.lintelMinY}m) must clear player height`
  )
  const openingBox: AABB = {
    minX: opening.xRange[0],
    maxX: opening.xRange[1],
    minZ: opening.zRange[0],
    maxZ: opening.zRange[1],
  }
  const blockedByVisualSolid = LAST_DOOR_VISUAL_SOLID_BOXES.some((solid) =>
    aabbIntersects(openingBox, solid.aabb)
  )
  assert(
    !blockedByVisualSolid,
    `Opening '${opening.id}' must have zero floor-level overlap with LAST_DOOR_VISUAL_SOLID_BOXES`
  )
}

// Helper for continuous small-step traversal via constrainLastDoorPosition()
function stepTraverseX(
  startX: number,
  endX: number,
  z: number,
  stepSize: number,
  isDoorUnsealed: boolean,
  label: string
): number {
  let pos = { x: startX, z }
  const dir = endX >= startX ? 1 : -1
  const steps = Math.ceil(Math.abs(endX - startX) / stepSize)
  for (let i = 1; i <= steps; i++) {
    const nextX =
      i === steps ? endX : Number((startX + dir * i * stepSize).toFixed(4))
    pos = constrainLastDoorPosition({ x: nextX, z }, pos, PLAYER_RADIUS, isDoorUnsealed)
    assert(
      Math.abs(pos.x - nextX) < 1e-4,
      `${label} failed at x=${nextX}, got x=${pos.x}`
    )
  }
  return pos.x
}

function stepTraverseZ(
  x: number,
  startZ: number,
  endZ: number,
  stepSize: number,
  isDoorUnsealed: boolean,
  label: string
): number {
  let pos = { x, z: startZ }
  const dir = endZ >= startZ ? 1 : -1
  const steps = Math.ceil(Math.abs(endZ - startZ) / stepSize)
  for (let i = 1; i <= steps; i++) {
    const nextZ =
      i === steps ? endZ : Number((startZ + dir * i * stepSize).toFixed(4))
    pos = constrainLastDoorPosition({ x, z: nextZ }, pos, PLAYER_RADIUS, isDoorUnsealed)
    assert(
      Math.abs(pos.z - nextZ) < 1e-4,
      `${label} failed at z=${nextZ}, got z=${pos.z}`
    )
  }
  return pos.z
}

// Continuous bidirectional traversal: West Divider Doorway (Rotunda <-> West Wing at Z = 6.0)
stepTraverseX(-6.5, -10.0, 6.0, 0.08, false, 'West doorway (Rotunda -> Wing)')
stepTraverseX(-10.0, -6.5, 6.0, 0.08, false, 'West doorway (Wing -> Rotunda)')

// Continuous bidirectional traversal: East Divider Doorway (Rotunda <-> East Wing at Z = 6.0)
stepTraverseX(6.5, 10.0, 6.0, 0.08, false, 'East doorway (Rotunda -> Wing)')
stepTraverseX(10.0, 6.5, 6.0, 0.08, false, 'East doorway (Wing -> Rotunda)')

// Sealed North Last Doorway must block small-step movement into doorway
let sealedPos = { x: 0.0, z: -21.2 }
for (const nextZ of [-21.4, -21.6, -21.8, -22.0, DOORWAY_CROSSING_Z]) {
  sealedPos = constrainLastDoorPosition({ x: 0.0, z: nextZ }, sealedPos, PLAYER_RADIUS, false)
  assert(
    sealedPos.z >= DOORWAY_PLANE_Z + PLAYER_RADIUS - 1e-6,
    `Sealed Last Door must block small-step traversal at z=${nextZ}, got z=${sealedPos.z}`
  )
}

// Continuous bidirectional traversal: North Last Doorway when unsealed (Rotunda <-> Dawn Threshold Bay)
const dawnZ = stepTraverseZ(
  0.0,
  -21.0,
  -23.5,
  0.08,
  true,
  'Unsealed Last Door (Rotunda -> Dawn Bay)'
)
assert(
  dawnZ < DOORWAY_CROSSING_Z,
  `Unsealed Last Door traversal must pass DOORWAY_CROSSING_Z (${DOORWAY_CROSSING_Z}), got ${dawnZ}`
)
stepTraverseZ(0.0, -23.5, -21.0, 0.08, true, 'Unsealed Last Door (Dawn Bay -> Rotunda)')

// Dawn Threshold Bay North Wall Clamp (Z = -24.3)
const dawnNorthClamp = constrainLastDoorPosition(
  { x: 0.0, z: -24.8 },
  { x: 0.0, z: -23.5 },
  PLAYER_RADIUS,
  true
)
assert(
  dawnNorthClamp.z >= -24.3 + PLAYER_RADIUS - 1e-6,
  `Dawn Threshold north wall must clamp player inside Z >= -23.95, got ${dawnNorthClamp.z}`
)

console.log('>>> [Game 11 Arena & Collision Verification] ALL TESTS PASSED!')
