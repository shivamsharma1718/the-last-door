/**
 * Game 11: THE LAST DOOR - Pure Echo AI State Machine, Navigation & Collision
 * Independent of React and Three.js for deterministic simulation and unit testing.
 */

import type {
  AcousticPingEvent,
  ActiveLureState,
  EchoAIState,
  Game11Status,
  NavNodeId,
  Point2D,
} from './game11Types'
import {
  ECHO_INVESTIGATE_SPEED,
  ECHO_LURE_OVERRIDE_DISTANCE,
  ECHO_LURE_SPEED,
  ECHO_PATROL_SPEED,
  ECHO_RADIUS,
  INITIAL_ECHO_POS,
  PLAYER_RADIUS,
  SPRINT_HEARING_RADIUS,
  SPRINT_SPEED_THRESHOLD,
} from './game11Types'
import {
  collidesWithObstacles,
  distance2D,
  findNavPath,
  findNearestNavNode,
  getEchoSpeedForStabilizedCount,
  getEchoVisionRangeForStabilizedCount,
  getLastDoorObstacles,
  hasLineOfSight,
  isEchoSeeingPlayer,
  isPointInWalkableZones,
  LAST_DOOR_NAV_NODES,
  LAST_DOOR_STATIC_OBSTACLES,
  PATROL_WAYPOINT_IDS,
} from './game11Logic'

export const MAX_ECHO_SUBSTEP = 0.15
export const ECHO_WAYPOINT_REACHED_DIST = 0.35
export const ECHO_TARGET_REACHED_DIST = 0.45
export const PURSUIT_RECALC_INTERVAL_SEC = 0.35
export const PURSUIT_PLAYER_MOVE_THRESHOLD = 1.5
export const SPRINT_NOISE_COOLDOWN_SEC = 1.0
export const LURE_RECOVERY_SECONDS = 1.5

export interface EchoRuntimeState {
  position: Point2D
  headingRad: number
  aiState: EchoAIState
  patrolIndex: number
  currentPath: NavNodeId[]
  pathIndex: number
  investigateTarget: Point2D | null
  lastSeenPlayerPos: Point2D | null
  pursuitRecalcTimer: number
  lastPursuitGoalPos: Point2D | null
  sprintNoiseCooldown: number
  lureRecoveryRemaining: number
  nextLureId: number
  activeLureId: number | null
  ignoredLureId: number | null
  wasLureActive: boolean
  lastLureRemaining: number
  lastLurePos: Point2D | null
  lastProcessedPingSeq: number
}

export interface EchoStepInput {
  isActive: boolean
  status: Game11Status
  playerPos: Point2D
  playerSpeed: number
  stabilizedCount: number
  activeLure: ActiveLureState | null
  pendingAcousticPings?: readonly AcousticPingEvent[]
}

export function createInitialEchoRuntimeState(): EchoRuntimeState {
  // INITIAL_ECHO_POS (-6.8, -9.5) is WP5 (index 4); start patrol toward WP6 (index 5)
  return {
    position: { ...INITIAL_ECHO_POS },
    headingRad: 0,
    aiState: 'patrol',
    patrolIndex: 5,
    currentPath: [],
    pathIndex: 0,
    investigateTarget: null,
    lastSeenPlayerPos: null,
    pursuitRecalcTimer: 0,
    lastPursuitGoalPos: null,
    sprintNoiseCooldown: 0,
    lureRecoveryRemaining: 0,
    nextLureId: 0,
    activeLureId: null,
    ignoredLureId: null,
    wasLureActive: false,
    lastLureRemaining: 0,
    lastLurePos: null,
    lastProcessedPingSeq: 0,
  }
}

export function isEchoValidPoint(x: number, z: number): boolean {
  // Use PLAYER_RADIUS (0.35m) for zone seams (0.80m connector overlap) and ECHO_RADIUS (0.45m) for obstacles
  if (!isPointInWalkableZones(x, z, PLAYER_RADIUS, false)) {
    return false
  }
  return !collidesWithObstacles(x, z, ECHO_RADIUS, getLastDoorObstacles(false))
}

export function constrainEchoPosition(
  proposed: Point2D,
  current: Point2D
): Point2D {
  if (isEchoValidPoint(proposed.x, proposed.z)) {
    return proposed
  }
  if (isEchoValidPoint(proposed.x, current.z)) {
    return { x: proposed.x, z: current.z }
  }
  if (isEchoValidPoint(current.x, proposed.z)) {
    return { x: current.x, z: proposed.z }
  }
  return current
}

export function moveEchoWithSubsteps(
  current: Point2D,
  dirX: number,
  dirZ: number,
  speed: number,
  dt: number
): Point2D {
  const totalDist = speed * dt
  if (totalDist <= 1e-8) {
    return current
  }

  const substeps = Math.max(1, Math.ceil(totalDist / MAX_ECHO_SUBSTEP))
  const stepDist = totalDist / substeps
  let pos = current

  for (let i = 0; i < substeps; i++) {
    const proposed: Point2D = {
      x: pos.x + dirX * stepDist,
      z: pos.z + dirZ * stepDist,
    }
    pos = constrainEchoPosition(proposed, pos)
  }

  return pos
}

function buildPathToPoint(from: Point2D, to: Point2D): NavNodeId[] {
  const startNode = findNearestNavNode(from, LAST_DOOR_STATIC_OBSTACLES)
  const goalNode = findNearestNavNode(to, LAST_DOOR_STATIC_OBSTACLES)
  return [...findNavPath(startNode, goalNode)]
}

function steerTowardGoal(
  runtime: EchoRuntimeState,
  goal: Point2D,
  speed: number,
  dt: number,
  allowDirectLos: boolean
): void {
  const hasDirectLos =
    allowDirectLos &&
    hasLineOfSight(runtime.position, goal, LAST_DOOR_STATIC_OBSTACLES)

  let steerTarget: Point2D = goal

  if (hasDirectLos) {
    runtime.currentPath = []
    runtime.pathIndex = 0
  } else {
    if (
      runtime.currentPath.length === 0 ||
      runtime.pathIndex >= runtime.currentPath.length
    ) {
      runtime.currentPath = buildPathToPoint(runtime.position, goal)
      runtime.pathIndex = 0
    }

    while (
      runtime.pathIndex < runtime.currentPath.length &&
      distance2D(
        runtime.position,
        LAST_DOOR_NAV_NODES[runtime.currentPath[runtime.pathIndex]]
      ) <= ECHO_WAYPOINT_REACHED_DIST
    ) {
      runtime.pathIndex++
    }

    if (runtime.pathIndex < runtime.currentPath.length) {
      steerTarget = LAST_DOOR_NAV_NODES[runtime.currentPath[runtime.pathIndex]]
    }
  }

  const dx = steerTarget.x - runtime.position.x
  const dz = steerTarget.z - runtime.position.z
  const dist = Math.sqrt(dx * dx + dz * dz)
  if (dist <= 1e-6) {
    return
  }

  const dirX = dx / dist
  const dirZ = dz / dist
  runtime.headingRad = Math.atan2(dirX, dirZ)

  const prevPos = runtime.position
  const nextPos = moveEchoWithSubsteps(prevPos, dirX, dirZ, speed, dt)
  runtime.position = nextPos

  // Blocked-route fallback: force BFS recompute on next tick if movement stalled
  if (distance2D(nextPos, prevPos) < 0.01 * speed * dt) {
    runtime.currentPath = []
    runtime.pathIndex = 0
  }
}

function enterPatrol(runtime: EchoRuntimeState): void {
  runtime.aiState = 'patrol'
  runtime.investigateTarget = null
  runtime.lastSeenPlayerPos = null
  runtime.lastPursuitGoalPos = null
  runtime.currentPath = []
  runtime.pathIndex = 0

  let bestIdx = 0
  let bestDist = Infinity
  for (let i = 0; i < PATROL_WAYPOINT_IDS.length; i++) {
    const d = distance2D(
      runtime.position,
      LAST_DOOR_NAV_NODES[PATROL_WAYPOINT_IDS[i]]
    )
    if (d < bestDist) {
      bestDist = d
      bestIdx = i
    }
  }
  runtime.patrolIndex = bestIdx
}

function enterPursue(runtime: EchoRuntimeState, playerPos: Point2D): void {
  runtime.aiState = 'pursue'
  runtime.investigateTarget = null
  runtime.lureRecoveryRemaining = 0
  runtime.lastSeenPlayerPos = { ...playerPos }
  runtime.pursuitRecalcTimer = 0
  runtime.lastPursuitGoalPos = { ...playerPos }
  runtime.currentPath = buildPathToPoint(runtime.position, playerPos)
  runtime.pathIndex = 0
}

function syncLureTracking(
  runtime: EchoRuntimeState,
  activeLure: ActiveLureState | null
): boolean {
  if (activeLure === null) {
    runtime.wasLureActive = false
    runtime.activeLureId = null
    runtime.ignoredLureId = null
    runtime.lastLureRemaining = 0
    runtime.lastLurePos = null
    return false
  }

  const isNewDeployment =
    !runtime.wasLureActive ||
    activeLure.remainingSeconds > runtime.lastLureRemaining + 0.05 ||
    (runtime.lastLurePos !== null &&
      distance2D(activeLure.position, runtime.lastLurePos) > 1e-4)

  runtime.wasLureActive = true
  runtime.lastLureRemaining = activeLure.remainingSeconds
  runtime.lastLurePos = { ...activeLure.position }

  if (isNewDeployment) {
    runtime.activeLureId = ++runtime.nextLureId
    runtime.ignoredLureId = null
  }

  return isNewDeployment
}

export function stepEchoAI(
  runtime: EchoRuntimeState,
  input: EchoStepInput,
  deltaSeconds: number
): EchoRuntimeState {
  const dt = Math.max(0, Math.min(deltaSeconds, 0.1))

  // 1. Freeze immediately on inactive or terminal states
  if (
    !input.isActive ||
    input.status === 'failed' ||
    input.status === 'victory_cinematic' ||
    input.status === 'completed'
  ) {
    return runtime
  }

  if (runtime.sprintNoiseCooldown > 0) {
    runtime.sprintNoiseCooldown = Math.max(0, runtime.sprintNoiseCooldown - dt)
  }

  const isNewLureDeployment = syncLureTracking(runtime, input.activeLure)
  const distToPlayer = distance2D(runtime.position, input.playerPos)
  const hasLosToPlayer = hasLineOfSight(
    runtime.position,
    input.playerPos,
    LAST_DOOR_STATIC_OBSTACLES
  )
  const playerWithinOverride =
    distToPlayer <= ECHO_LURE_OVERRIDE_DISTANCE && hasLosToPlayer

  // 2. Lure interruption while already lured
  if (runtime.aiState === 'lured' && playerWithinOverride) {
    runtime.ignoredLureId = runtime.activeLureId
    enterPursue(runtime, input.playerPos)
  }

  // 3. New lure deployment handling (with rejection if player is within 1.8m + LOS)
  if (isNewLureDeployment && input.activeLure !== null) {
    if (playerWithinOverride) {
      runtime.ignoredLureId = runtime.activeLureId
      if (runtime.aiState !== 'pursue') {
        enterPursue(runtime, input.playerPos)
      }
    } else {
      runtime.aiState = 'lured'
      runtime.lureRecoveryRemaining = 0
      runtime.investigateTarget = null
      runtime.lastSeenPlayerPos = null
      runtime.currentPath = buildPathToPoint(
        runtime.position,
        input.activeLure.position
      )
      runtime.pathIndex = 0
    }
  }

  // 4. Lure expiry & 1.5s recovery
  if (runtime.aiState === 'lured' && input.activeLure === null) {
    if (runtime.lureRecoveryRemaining <= 0) {
      runtime.lureRecoveryRemaining = LURE_RECOVERY_SECONDS
    } else {
      runtime.lureRecoveryRemaining = Math.max(
        0,
        runtime.lureRecoveryRemaining - dt
      )
      if (runtime.lureRecoveryRemaining <= 0) {
        enterPatrol(runtime)
      }
    }
    if (runtime.aiState === 'lured') {
      return runtime
    }
  }

  // 5. Vision detection (skipped while actively lured)
  const visionRange = getEchoVisionRangeForStabilizedCount(input.stabilizedCount)
  const seesPlayer =
    runtime.aiState !== 'lured' &&
    isEchoSeeingPlayer(
      runtime.position,
      runtime.headingRad,
      input.playerPos,
      visionRange,
      LAST_DOOR_STATIC_OBSTACLES
    )

  if (seesPlayer) {
    if (runtime.aiState !== 'pursue') {
      enterPursue(runtime, input.playerPos)
    } else {
      runtime.lastSeenPlayerPos = { ...input.playerPos }
    }
  }

  // 6. Sprint-noise investigation (only when not pursuing or lured)
  if (
    runtime.aiState !== 'pursue' &&
    runtime.aiState !== 'lured' &&
    runtime.sprintNoiseCooldown <= 0 &&
    input.playerSpeed > SPRINT_SPEED_THRESHOLD &&
    distToPlayer <= SPRINT_HEARING_RADIUS
  ) {
    runtime.sprintNoiseCooldown = SPRINT_NOISE_COOLDOWN_SEC
    runtime.aiState = 'investigate'
    runtime.investigateTarget = { ...input.playerPos }
    runtime.currentPath = buildPathToPoint(runtime.position, input.playerPos)
    runtime.pathIndex = 0
  }

  // 6b. Calibration acoustic ping investigation (processed at most once per seq)
  if (input.pendingAcousticPings && input.pendingAcousticPings.length > 0) {
    for (const ping of input.pendingAcousticPings) {
      if (ping.seq <= runtime.lastProcessedPingSeq) continue
      runtime.lastProcessedPingSeq = ping.seq
      if (
        runtime.aiState !== 'pursue' &&
        runtime.aiState !== 'lured' &&
        distance2D(runtime.position, ping.position) <= ping.radius
      ) {
        runtime.aiState = 'investigate'
        runtime.investigateTarget = { ...ping.position }
        runtime.currentPath = buildPathToPoint(runtime.position, ping.position)
        runtime.pathIndex = 0
      }
    }
  }

  // 7. Execute movement for active state
  if (runtime.aiState === 'lured' && input.activeLure !== null) {
    const lurePos = input.activeLure.position
    if (distance2D(runtime.position, lurePos) > ECHO_TARGET_REACHED_DIST) {
      steerTowardGoal(runtime, lurePos, ECHO_LURE_SPEED, dt, true)
    } else {
      const dx = lurePos.x - runtime.position.x
      const dz = lurePos.z - runtime.position.z
      if (dx * dx + dz * dz > 1e-6) {
        runtime.headingRad = Math.atan2(dx, dz)
      }
    }
    return runtime
  }

  if (runtime.aiState === 'pursue') {
    const pursueGoal = seesPlayer
      ? input.playerPos
      : (runtime.lastSeenPlayerPos ?? input.playerPos)
    const pursueSpeed = getEchoSpeedForStabilizedCount(input.stabilizedCount)

    runtime.pursuitRecalcTimer += dt
    const playerMovedFar =
      runtime.lastPursuitGoalPos === null ||
      distance2D(pursueGoal, runtime.lastPursuitGoalPos) >=
        PURSUIT_PLAYER_MOVE_THRESHOLD

    if (
      !hasLosToPlayer &&
      (playerMovedFar ||
        runtime.pursuitRecalcTimer >= PURSUIT_RECALC_INTERVAL_SEC)
    ) {
      runtime.pursuitRecalcTimer = 0
      runtime.lastPursuitGoalPos = { ...pursueGoal }
      runtime.currentPath = buildPathToPoint(runtime.position, pursueGoal)
      runtime.pathIndex = 0
    }

    steerTowardGoal(runtime, pursueGoal, pursueSpeed, dt, true)

    if (
      !seesPlayer &&
      distance2D(runtime.position, pursueGoal) <= ECHO_TARGET_REACHED_DIST
    ) {
      enterPatrol(runtime)
    }
    return runtime
  }

  if (runtime.aiState === 'investigate' && runtime.investigateTarget !== null) {
    if (
      distance2D(runtime.position, runtime.investigateTarget) <=
      ECHO_TARGET_REACHED_DIST
    ) {
      enterPatrol(runtime)
      return runtime
    }
    steerTowardGoal(
      runtime,
      runtime.investigateTarget,
      ECHO_INVESTIGATE_SPEED,
      dt,
      true
    )
    if (
      distance2D(runtime.position, runtime.investigateTarget) <=
      ECHO_TARGET_REACHED_DIST
    ) {
      enterPatrol(runtime)
    }
    return runtime
  }

  // Patrol loop: WP5 -> WP6 -> WP1 -> WP2 -> WP3 -> WP4 -> WP5
  const targetWpId = PATROL_WAYPOINT_IDS[runtime.patrolIndex]
  const wpPos = LAST_DOOR_NAV_NODES[targetWpId]
  if (distance2D(runtime.position, wpPos) <= ECHO_WAYPOINT_REACHED_DIST) {
    runtime.patrolIndex = (runtime.patrolIndex + 1) % PATROL_WAYPOINT_IDS.length
  }
  const activeWpPos = LAST_DOOR_NAV_NODES[PATROL_WAYPOINT_IDS[runtime.patrolIndex]]
  steerTowardGoal(runtime, activeWpPos, ECHO_PATROL_SPEED, dt, true)

  return runtime
}
