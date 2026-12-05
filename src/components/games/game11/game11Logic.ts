/**
 * Game 11: THE LAST DOOR - Deterministic Arena, Navigation, AI & Puzzle Logic
 * Pure, side-effect-free functions independent of React and Three.js.
 */

import type {
  AABB,
  AnchorDefinition,
  AnchorId,
  AnchorRuntimeState,
  NavNodeId,
  Point2D,
  PolarityLevel,
  PolarityTriplet,
  ThreatProximityLevel,
} from './game11Types'
import {
  DOORWAY_CROSSING_Z,
  DOORWAY_HALF_WIDTH,
  ECHO_CATCH_DISTANCE,
  ECHO_FOV_RADIANS,
  ECHO_PURSUE_SPEEDS,
  ECHO_VISION_RANGES,
} from './game11Types'

// ---------------------------------------------------------------------------
// 1. Canonical Anchors & Polarity Puzzle
// ---------------------------------------------------------------------------

export const CANONICAL_ANCHORS: readonly AnchorDefinition[] = [
  {
    id: 'anchor_west_cryo',
    name: 'Anchor 01 — Cryo-Generator Conduit',
    sectorLabel: 'WEST CONDUIT',
    position: { x: -16.0, z: 6.0 },
    interactionRadius: 2.4,
    targetPolarity: [1, -1, 1],
  },
  {
    id: 'anchor_east_acoustic',
    name: 'Anchor 02 — Acoustic Dampener Vault',
    sectorLabel: 'EAST VAULT',
    position: { x: 16.0, z: 6.0 },
    interactionRadius: 2.4,
    targetPolarity: [0, 1, -1],
  },
  {
    id: 'anchor_north_hydraulic',
    name: 'Anchor 03 — Hydraulic Bulkhead Seal',
    sectorLabel: 'NORTH SEAL',
    position: { x: 0.0, z: -14.0 },
    interactionRadius: 2.4,
    targetPolarity: [-1, 0, 1],
  },
] as const

export function getAnchorDefinition(id: AnchorId): AnchorDefinition | undefined {
  return CANONICAL_ANCHORS.find((a) => a.id === id)
}

export function createInitialAnchorsState(): Record<AnchorId, AnchorRuntimeState> {
  return {
    anchor_west_cryo: {
      id: 'anchor_west_cryo',
      currentPolarity: [0, 0, 0],
      isStabilized: false,
    },
    anchor_east_acoustic: {
      id: 'anchor_east_acoustic',
      currentPolarity: [0, 0, 0],
      isStabilized: false,
    },
    anchor_north_hydraulic: {
      id: 'anchor_north_hydraulic',
      currentPolarity: [0, 0, 0],
      isStabilized: false,
    },
  }
}

export function cyclePolarity(level: PolarityLevel): PolarityLevel {
  if (level === -1) return 0
  if (level === 0) return 1
  return -1
}

export function isAnchorPolarityAligned(
  current: PolarityTriplet,
  target: PolarityTriplet
): boolean {
  return (
    current[0] === target[0] &&
    current[1] === target[1] &&
    current[2] === target[2]
  )
}

// ---------------------------------------------------------------------------
// 2. Arena Walkable Zones & Collision Obstacles
// ---------------------------------------------------------------------------

export const LAST_DOOR_ZONES: readonly AABB[] = [
  // Central Rotunda + South Entry + North Seal Approach
  { minX: -7.8, maxX: 7.8, minZ: -22.0, maxZ: 22.8 },
  // West Wing (Cryo Conduit)
  { minX: -19.8, maxX: -8.2, minZ: -1.8, maxZ: 13.8 },
  // West Doorway Connector
  { minX: -9.0, maxX: -7.0, minZ: 4.0, maxZ: 8.0 },
  // East Wing (Acoustic Vault)
  { minX: 8.2, maxX: 19.8, minZ: -1.8, maxZ: 13.8 },
  // East Doorway Connector
  { minX: 7.0, maxX: 9.0, minZ: 4.0, maxZ: 8.0 },
  // North Dawn Threshold Bay (beyond The Last Door at Z = -22.0)
  { minX: -2.8, maxX: 2.8, minZ: -24.3, maxZ: -21.2 },
] as const

export const LAST_DOOR_STATIC_OBSTACLES: readonly AABB[] = [
  // Four Central Rotunda Structural Pillars (1.6m x 1.6m)
  { minX: -5.3, maxX: -3.7, minZ: 3.2, maxZ: 4.8 },   // SW Pillar
  { minX: 3.7, maxX: 5.3, minZ: 3.2, maxZ: 4.8 },     // SE Pillar
  { minX: -5.3, maxX: -3.7, minZ: -6.8, maxZ: -5.2 }, // NW Pillar
  { minX: 3.7, maxX: 5.3, minZ: -6.8, maxZ: -5.2 },   // NE Pillar

  // Anchor Pedestals
  { minX: -16.7, maxX: -15.3, minZ: 5.3, maxZ: 6.7 }, // Anchor 01 (West)
  { minX: 15.3, maxX: 16.7, minZ: 5.3, maxZ: 6.7 },   // Anchor 02 (East)
  { minX: -0.7, maxX: 0.7, minZ: -14.7, maxZ: -13.3 },// Anchor 03 (North)

  // Central Emergency Recharge Pedestal
  { minX: -0.6, maxX: 0.6, minZ: -0.6, maxZ: 0.6 },

  // West Wing Divider Wall (X = -8.0, 0.4m thick, doorway Z in [4.0, 8.0])
  { minX: -8.2, maxX: -7.8, minZ: -2.0, maxZ: 4.0 },
  { minX: -8.2, maxX: -7.8, minZ: 8.0, maxZ: 14.0 },

  // East Wing Divider Wall (X = 8.0, 0.4m thick, doorway Z in [4.0, 8.0])
  { minX: 7.8, maxX: 8.2, minZ: -2.0, maxZ: 4.0 },
  { minX: 7.8, maxX: 8.2, minZ: 8.0, maxZ: 14.0 },

  // North Perimeter Wall (Z = -22.0, doorway X in [-2.2, 2.2])
  { minX: -20.0, maxX: -2.2, minZ: -22.2, maxZ: -21.8 },
  { minX: 2.2, maxX: 20.0, minZ: -22.2, maxZ: -21.8 },
] as const

export const LAST_DOOR_BARRIER_OBSTACLE: AABB = {
  minX: -2.2,
  maxX: 2.2,
  minZ: -22.2,
  maxZ: -21.8,
}

export function getLastDoorObstacles(isDoorUnsealed: boolean): readonly AABB[] {
  return isDoorUnsealed
    ? LAST_DOOR_STATIC_OBSTACLES
    : [...LAST_DOOR_STATIC_OBSTACLES, LAST_DOOR_BARRIER_OBSTACLE]
}

export function isPointInWalkableZones(
  x: number,
  z: number,
  radius: number,
  isDoorUnsealed: boolean
): boolean {
  if (!isDoorUnsealed && z - radius < -22.0) {
    return false
  }
  return LAST_DOOR_ZONES.some(
    (zone) =>
      x - radius >= zone.minX &&
      x + radius <= zone.maxX &&
      z - radius >= zone.minZ &&
      z + radius <= zone.maxZ
  )
}

export function collidesWithObstacles(
  x: number,
  z: number,
  radius: number,
  obstacles: readonly AABB[]
): boolean {
  for (const box of obstacles) {
    const closestX = Math.max(box.minX, Math.min(x, box.maxX))
    const closestZ = Math.max(box.minZ, Math.min(z, box.maxZ))
    const dx = x - closestX
    const dz = z - closestZ
    if (dx * dx + dz * dz < radius * radius) {
      return true
    }
  }
  return false
}

export function isValidLastDoorPosition(
  x: number,
  z: number,
  radius: number,
  isDoorUnsealed: boolean
): boolean {
  if (!isPointInWalkableZones(x, z, radius, isDoorUnsealed)) {
    return false
  }
  return !collidesWithObstacles(
    x,
    z,
    radius,
    getLastDoorObstacles(isDoorUnsealed)
  )
}

export function constrainLastDoorPosition(
  proposed: Point2D,
  current: Point2D,
  radius: number,
  isDoorUnsealed: boolean
): Point2D {
  if (isValidLastDoorPosition(proposed.x, proposed.z, radius, isDoorUnsealed)) {
    return proposed
  }
  if (isValidLastDoorPosition(proposed.x, current.z, radius, isDoorUnsealed)) {
    return { x: proposed.x, z: current.z }
  }
  if (isValidLastDoorPosition(current.x, proposed.z, radius, isDoorUnsealed)) {
    return { x: current.x, z: proposed.z }
  }
  return current
}

// ---------------------------------------------------------------------------
// 3. Line-of-Sight, Distance & Detection Math
// ---------------------------------------------------------------------------

export function distance2D(a: Point2D, b: Point2D): number {
  const dx = a.x - b.x
  const dz = a.z - b.z
  return Math.sqrt(dx * dx + dz * dz)
}

export function segmentIntersectsAABB(
  a: Point2D,
  b: Point2D,
  box: AABB
): boolean {
  const dx = b.x - a.x
  const dz = b.z - a.z

  let tMin = 0
  let tMax = 1

  if (Math.abs(dx) < 1e-8) {
    if (a.x < box.minX || a.x > box.maxX) return false
  } else {
    const invD = 1 / dx
    let t1 = (box.minX - a.x) * invD
    let t2 = (box.maxX - a.x) * invD
    if (t1 > t2) [t1, t2] = [t2, t1]
    tMin = Math.max(tMin, t1)
    tMax = Math.min(tMax, t2)
    if (tMin > tMax) return false
  }

  if (Math.abs(dz) < 1e-8) {
    if (a.z < box.minZ || a.z > box.maxZ) return false
  } else {
    const invD = 1 / dz
    let t1 = (box.minZ - a.z) * invD
    let t2 = (box.maxZ - a.z) * invD
    if (t1 > t2) [t1, t2] = [t2, t1]
    tMin = Math.max(tMin, t1)
    tMax = Math.min(tMax, t2)
    if (tMin > tMax) return false
  }

  return true
}

export function hasLineOfSight(
  from: Point2D,
  to: Point2D,
  obstacles: readonly AABB[] = LAST_DOOR_STATIC_OBSTACLES
): boolean {
  for (const box of obstacles) {
    if (segmentIntersectsAABB(from, to, box)) {
      return false
    }
  }
  return true
}

export function isEchoCatchingPlayer(
  echoPos: Point2D,
  playerPos: Point2D,
  obstacles: readonly AABB[] = LAST_DOOR_STATIC_OBSTACLES
): boolean {
  if (distance2D(echoPos, playerPos) >= ECHO_CATCH_DISTANCE) {
    return false
  }
  return hasLineOfSight(echoPos, playerPos, obstacles)
}

export function getEchoSpeedForStabilizedCount(stabilizedCount: number): number {
  const idx = Math.max(0, Math.min(3, stabilizedCount))
  return ECHO_PURSUE_SPEEDS[idx]
}

export function getEchoVisionRangeForStabilizedCount(stabilizedCount: number): number {
  const idx = Math.max(0, Math.min(3, stabilizedCount))
  return ECHO_VISION_RANGES[idx]
}

export function isEchoSeeingPlayer(
  echoPos: Point2D,
  echoHeadingRad: number,
  playerPos: Point2D,
  visionRange: number,
  obstacles: readonly AABB[] = LAST_DOOR_STATIC_OBSTACLES
): boolean {
  const dist = distance2D(echoPos, playerPos)
  if (dist > visionRange) return false
  if (!hasLineOfSight(echoPos, playerPos, obstacles)) return false

  // Close-range 360-degree proximity sense
  if (dist <= 2.2) return true

  const toPlayerX = (playerPos.x - echoPos.x) / dist
  const toPlayerZ = (playerPos.z - echoPos.z) / dist
  const forwardX = Math.sin(echoHeadingRad)
  const forwardZ = Math.cos(echoHeadingRad)
  const dot = Math.max(-1, Math.min(1, forwardX * toPlayerX + forwardZ * toPlayerZ))
  const angle = Math.acos(dot)

  return angle <= ECHO_FOV_RADIANS / 2
}

export function getThreatLevelForDistance(dist: number): ThreatProximityLevel {
  if (dist < 6.0) return 'danger'
  if (dist < 12.0) return 'near'
  return 'clear'
}

// ---------------------------------------------------------------------------
// 4. 12-Node Navigation Graph & Deterministic BFS
// ---------------------------------------------------------------------------

export const LAST_DOOR_NAV_NODES: Readonly<Record<NavNodeId, Point2D>> = {
  WP1: { x: -6.8, z: 8.0 },
  WP2: { x: 6.8, z: 8.0 },
  WP3: { x: 6.8, z: -1.0 },
  WP4: { x: 6.8, z: -9.5 },
  WP5: { x: -6.8, z: -9.5 },
  WP6: { x: -6.8, z: -1.0 },
  N_SOUTH_CENTER: { x: 0.0, z: 12.0 },
  N_NORTH_CENTER: { x: 0.0, z: -10.5 },
  N_WEST_DOOR: { x: -8.0, z: 6.0 },
  N_WEST_INNER: { x: -12.5, z: 6.0 },
  N_EAST_DOOR: { x: 8.0, z: 6.0 },
  N_EAST_INNER: { x: 12.5, z: 6.0 },
} as const

export const LAST_DOOR_NAV_EDGES: readonly (readonly [NavNodeId, NavNodeId])[] = [
  ['WP1', 'WP2'],
  ['WP2', 'WP3'],
  ['WP3', 'WP4'],
  ['WP4', 'WP5'],
  ['WP5', 'WP6'],
  ['WP6', 'WP1'],
  ['N_SOUTH_CENTER', 'WP1'],
  ['N_SOUTH_CENTER', 'WP2'],
  ['N_NORTH_CENTER', 'WP4'],
  ['N_NORTH_CENTER', 'WP5'],
  ['WP1', 'N_WEST_DOOR'],
  ['WP6', 'N_WEST_DOOR'],
  ['N_WEST_DOOR', 'N_WEST_INNER'],
  ['WP2', 'N_EAST_DOOR'],
  ['WP3', 'N_EAST_DOOR'],
  ['N_EAST_DOOR', 'N_EAST_INNER'],
] as const

export const PATROL_WAYPOINT_IDS: readonly NavNodeId[] = [
  'WP1',
  'WP2',
  'WP3',
  'WP4',
  'WP5',
  'WP6',
] as const

const NAV_ADJACENCY: Readonly<Record<NavNodeId, readonly NavNodeId[]>> = (() => {
  const adj: Record<NavNodeId, NavNodeId[]> = {
    WP1: [],
    WP2: [],
    WP3: [],
    WP4: [],
    WP5: [],
    WP6: [],
    N_SOUTH_CENTER: [],
    N_NORTH_CENTER: [],
    N_WEST_DOOR: [],
    N_WEST_INNER: [],
    N_EAST_DOOR: [],
    N_EAST_INNER: [],
  }
  for (const [a, b] of LAST_DOOR_NAV_EDGES) {
    adj[a].push(b)
    adj[b].push(a)
  }
  return adj
})()

export function findNearestNavNode(
  pos: Point2D,
  obstacles: readonly AABB[] = LAST_DOOR_STATIC_OBSTACLES
): NavNodeId {
  const nodeIds = Object.keys(LAST_DOOR_NAV_NODES) as NavNodeId[]
  let bestLosNode: NavNodeId | null = null
  let bestLosDist = Infinity
  let bestAnyNode: NavNodeId = 'WP1'
  let bestAnyDist = Infinity

  for (const id of nodeIds) {
    const nodePos = LAST_DOOR_NAV_NODES[id]
    const d = distance2D(pos, nodePos)
    if (d < bestAnyDist) {
      bestAnyDist = d
      bestAnyNode = id
    }
    if (hasLineOfSight(pos, nodePos, obstacles) && d < bestLosDist) {
      bestLosDist = d
      bestLosNode = id
    }
  }

  return bestLosNode ?? bestAnyNode
}

export function findNavPath(
  startId: NavNodeId,
  goalId: NavNodeId
): readonly NavNodeId[] {
  if (startId === goalId) {
    return [startId]
  }

  const visited = new Set<NavNodeId>([startId])
  const parent = new Map<NavNodeId, NavNodeId>()
  const queue: NavNodeId[] = [startId]

  while (queue.length > 0) {
    const current = queue.shift()!
    if (current === goalId) {
      const path: NavNodeId[] = []
      let step: NavNodeId | undefined = goalId
      while (step !== undefined) {
        path.unshift(step)
        step = parent.get(step)
      }
      return path
    }

    for (const neighbor of NAV_ADJACENCY[current]) {
      if (!visited.has(neighbor)) {
        visited.add(neighbor)
        parent.set(neighbor, current)
        queue.push(neighbor)
      }
    }
  }

  return []
}

// ---------------------------------------------------------------------------
// 5. Doorway Crossing Rule
// ---------------------------------------------------------------------------

export function hasPlayerCrossedLastDoor(
  playerPos: Point2D,
  stabilizedAnchorCount: number
): boolean {
  return (
    stabilizedAnchorCount === CANONICAL_ANCHORS.length &&
    playerPos.z <= DOORWAY_CROSSING_Z &&
    Math.abs(playerPos.x) <= DOORWAY_HALF_WIDTH
  )
}
