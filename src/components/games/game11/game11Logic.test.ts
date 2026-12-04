/**
 * Game 11: THE LAST DOOR - Pure Logic, Navigation Graph & Collision Tests
 */

import {
  CANONICAL_ANCHORS,
  LAST_DOOR_NAV_EDGES,
  LAST_DOOR_NAV_NODES,
  LAST_DOOR_STATIC_OBSTACLES,
  PATROL_WAYPOINT_IDS,
  constrainLastDoorPosition,
  cyclePolarity,
  findNavPath,
  findNearestNavNode,
  getEchoSpeedForStabilizedCount,
  getEchoVisionRangeForStabilizedCount,
  getThreatLevelForDistance,
  hasLineOfSight,
  hasPlayerCrossedLastDoor,
  isAnchorPolarityAligned,
  isEchoCatchingPlayer,
  isEchoSeeingPlayer,
  isValidLastDoorPosition,
} from './game11Logic'
import { INITIAL_ECHO_POS, INITIAL_GAME11_POS, PLAYER_RADIUS } from './game11Types'
import type { NavNodeId } from './game11Types'

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`[Assertion Failed]: ${message}`)
  }
}

console.log('>>> [Game 11 Logic & Navigation Test Suite] Starting execution...')

// ===========================================================================
// 1. Spawn & Arena Collision
// ===========================================================================
console.log('--- 1. Spawn & Arena Collision ---')

assert(
  isValidLastDoorPosition(INITIAL_GAME11_POS[0], INITIAL_GAME11_POS[2], PLAYER_RADIUS, false),
  'Player spawn [0, 20] must be valid'
)
assert(
  isValidLastDoorPosition(INITIAL_ECHO_POS.x, INITIAL_ECHO_POS.z, 0.45, false),
  'Echo spawn [-6.8, -9.5] must be valid'
)

// Walk through West & East doorways cleanly
assert(isValidLastDoorPosition(-8.0, 6.0, PLAYER_RADIUS, false), 'West doorway [-8, 6] walkable')
assert(isValidLastDoorPosition(8.0, 6.0, PLAYER_RADIUS, false), 'East doorway [8, 6] walkable')

// Solid divider wall blocks crossing outside doorway
assert(!isValidLastDoorPosition(-8.0, 1.0, PLAYER_RADIUS, false), 'West divider wall blocks at Z=1')
assert(!isValidLastDoorPosition(8.0, 11.0, PLAYER_RADIUS, false), 'East divider wall blocks at Z=11')

// North Last Door blocks when sealed, opens when unsealed
const clampedSealed = constrainLastDoorPosition(
  { x: 0, z: -22.5 },
  { x: 0, z: -21.0 },
  PLAYER_RADIUS,
  false
)
assert(clampedSealed.z > -22.0, 'Sealed Last Door blocks crossing Z=-22.0')

const unsealedPass = constrainLastDoorPosition(
  { x: 0, z: -22.5 },
  { x: 0, z: -21.5 },
  PLAYER_RADIUS,
  true
)
assert(unsealedPass.z === -22.5, 'Unsealed Last Door permits crossing into Dawn Bay')

console.log('✓ Section 1 Passed: Arena collision and doorway barrier verified.')

// ===========================================================================
// 2. Navigation Graph Connectivity, LOS & BFS
// ===========================================================================
console.log('--- 2. Navigation Graph Connectivity, LOS & BFS ---')

// Every edge in LAST_DOOR_NAV_EDGES must have unobstructed LOS
for (const [a, b] of LAST_DOOR_NAV_EDGES) {
  const posA = LAST_DOOR_NAV_NODES[a]
  const posB = LAST_DOOR_NAV_NODES[b]
  assert(
    hasLineOfSight(posA, posB, LAST_DOOR_STATIC_OBSTACLES),
    `Edge ${a} <-> ${b} must have unobstructed LOS`
  )
}

// All 12 nodes can reach every other node and all patrol waypoints
const allNodes = Object.keys(LAST_DOOR_NAV_NODES) as NavNodeId[]
assert(allNodes.length === 12, 'Exactly 12 navigation nodes defined')
for (const start of allNodes) {
  for (const goal of allNodes) {
    const path = findNavPath(start, goal)
    assert(path.length > 0 && path[0] === start && path[path.length - 1] === goal, `Path ${start}->${goal} exists`)
  }
}
assert(PATROL_WAYPOINT_IDS.length === 6, '6 patrol waypoints defined')

// BFS routes from West Wing interior to East Wing interior via doorways
const westToEast = findNavPath('N_WEST_INNER', 'N_EAST_INNER')
assert(westToEast.includes('N_WEST_DOOR') && westToEast.includes('N_EAST_DOOR'), 'BFS routes through both doorways')

// Nearest nav node inside West Wing picks N_WEST_INNER
assert(
  findNearestNavNode({ x: -13.0, z: 6.0 }) === 'N_WEST_INNER',
  'Nearest nav node in West Wing is N_WEST_INNER'
)

console.log('✓ Section 2 Passed: 12-node navigation graph and BFS verified.')

// ===========================================================================
// 3. Line-of-Sight Occlusion, Vision & Catch Rules
// ===========================================================================
console.log('--- 3. Line-of-Sight Occlusion, Vision & Catch Rules ---')

// Pillar SW at [-5.3, -3.7] x [3.2, 4.8] blocks LOS between [-6.5, 4.0] and [-2.0, 4.0]
assert(
  !hasLineOfSight({ x: -6.5, z: 4.0 }, { x: -2.0, z: 4.0 }, LAST_DOOR_STATIC_OBSTACLES),
  'Rotunda pillar occludes LOS'
)

// Echo cannot catch player through a pillar even if Euclidean distance < 1.15m
assert(
  !isEchoCatchingPlayer({ x: -5.5, z: 4.0 }, { x: -3.5, z: 4.0 }, LAST_DOOR_STATIC_OBSTACLES),
  'Pillar blocks catch'
)

// Unobstructed catch at < 1.15m
assert(
  isEchoCatchingPlayer({ x: 0, z: 10.0 }, { x: 0, z: 10.9 }, LAST_DOOR_STATIC_OBSTACLES),
  'Unobstructed < 1.15m triggers catch'
)

// FOV check (facing +Z: heading 0)
assert(
  isEchoSeeingPlayer({ x: 0, z: 10.0 }, 0, { x: 0, z: 15.0 }, 13.0, LAST_DOOR_STATIC_OBSTACLES),
  'Echo sees player straight ahead within FOV'
)
assert(
  !isEchoSeeingPlayer({ x: 0, z: 10.0 }, 0, { x: 0, z: 5.0 }, 13.0, LAST_DOOR_STATIC_OBSTACLES),
  'Echo does not see player 5m behind outside close sense'
)

console.log('✓ Section 3 Passed: LOS occlusion, FOV, and catch rules verified.')

// ===========================================================================
// 4. Polarity Puzzle & Doorway Crossing
// ===========================================================================
console.log('--- 4. Polarity Puzzle & Doorway Crossing ---')

assert(cyclePolarity(-1) === 0 && cyclePolarity(0) === 1 && cyclePolarity(1) === -1, 'Polarity cycles -1 -> 0 -> 1 -> -1')
assert(CANONICAL_ANCHORS.length === 3, '3 canonical anchors defined')
assert(isAnchorPolarityAligned([1, -1, 1], CANONICAL_ANCHORS[0].targetPolarity), 'Aligned triplet passes')
assert(!isAnchorPolarityAligned([0, -1, 1], CANONICAL_ANCHORS[0].targetPolarity), 'Misaligned triplet fails')

assert(!hasPlayerCrossedLastDoor({ x: 0, z: -22.5 }, 2), 'Cannot cross without 3/3 anchors')
assert(!hasPlayerCrossedLastDoor({ x: 0, z: -22.0 }, 3), 'Must physically cross Z <= -22.35')
assert(hasPlayerCrossedLastDoor({ x: 0, z: -22.35 }, 3), '3/3 anchors + Z <= -22.35 triggers victory')

console.log('✓ Section 4 Passed: Polarity puzzle and doorway crossing verified.')

// ===========================================================================
// 5. Difficulty Scaling & Threat Proximity Helpers
// ===========================================================================
console.log('--- 5. Difficulty Scaling & Threat Proximity Helpers ---')

// Echo pursuit speed per stabilized anchor count
assert(getEchoSpeedForStabilizedCount(0) === 3.7, '0 anchors -> speed 3.7 m/s')
assert(getEchoSpeedForStabilizedCount(1) === 3.9, '1 anchor -> speed 3.9 m/s')
assert(getEchoSpeedForStabilizedCount(2) === 4.1, '2 anchors -> speed 4.1 m/s')
assert(getEchoSpeedForStabilizedCount(3) === 4.1, '3 anchors -> speed 4.1 m/s')
assert(getEchoSpeedForStabilizedCount(-1) === 3.7, 'Negative count clamps to 3.7 m/s')
assert(getEchoSpeedForStabilizedCount(5) === 4.1, 'Count > 3 clamps to 4.1 m/s')

// Echo vision range per stabilized anchor count
assert(getEchoVisionRangeForStabilizedCount(0) === 13.0, '0 anchors -> vision 13.0m')
assert(getEchoVisionRangeForStabilizedCount(1) === 14.5, '1 anchor -> vision 14.5m')
assert(getEchoVisionRangeForStabilizedCount(2) === 16.0, '2 anchors -> vision 16.0m')
assert(getEchoVisionRangeForStabilizedCount(3) === 16.0, '3 anchors -> vision 16.0m')
assert(getEchoVisionRangeForStabilizedCount(-1) === 13.0, 'Negative count clamps to 13.0m')
assert(getEchoVisionRangeForStabilizedCount(4) === 16.0, 'Count > 3 clamps to 16.0m')

// Threat proximity level boundaries (< 6.0 danger, < 12.0 near, >= 12.0 clear)
assert(getThreatLevelForDistance(0.0) === 'danger', '0.0m -> danger')
assert(getThreatLevelForDistance(5.99) === 'danger', '5.99m -> danger')
assert(getThreatLevelForDistance(6.0) === 'near', '6.0m -> near')
assert(getThreatLevelForDistance(11.99) === 'near', '11.99m -> near')
assert(getThreatLevelForDistance(12.0) === 'clear', '12.0m -> clear')
assert(getThreatLevelForDistance(25.0) === 'clear', '25.0m -> clear')

console.log('✓ Section 5 Passed: Difficulty scaling and threat proximity helpers verified.')

console.log('======================================================================')
console.log('>>> [Game 11 Logic & Navigation Test Suite] ALL TESTS PASSED! <<<')
console.log('======================================================================')
