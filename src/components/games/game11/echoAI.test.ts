/**
 * Game 11: THE LAST DOOR - Echo AI, Collision & Store Integration Verification (Step 4)
 */

import {
  ECHO_CATCH_DISTANCE,
  ECHO_PATROL_SPEED,
  ECHO_PURSUE_SPEEDS,
  ECHO_RADIUS,
  INITIAL_ECHO_POS,
  INITIAL_GAME11_POS,
  LURE_DURATION_SECONDS,
  type ActiveLureState,
  type Point2D,
} from './game11Types'
import {
  CANONICAL_ANCHORS,
  collidesWithObstacles,
  distance2D,
  getLastDoorObstacles,
  hasLineOfSight,
  LAST_DOOR_NAV_EDGES,
  LAST_DOOR_NAV_NODES,
  LAST_DOOR_STATIC_OBSTACLES,
  PATROL_WAYPOINT_IDS,
} from './game11Logic'
import {
  createInitialEchoRuntimeState,
  isEchoValidPoint,
  LURE_RECOVERY_SECONDS,
  moveEchoWithSubsteps,
  stepEchoAI,
  type EchoStepInput,
} from './echoAI'
import { theLastDoorStore } from './theLastDoorStore'

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`[Assertion Failed]: ${message}`)
  }
}

function makeInput(overrides: Partial<EchoStepInput> = {}): EchoStepInput {
  return {
    isActive: true,
    status: 'exploring',
    playerPos: { x: 0, z: 20.0 },
    playerSpeed: 0,
    stabilizedCount: 0,
    activeLure: null,
    ...overrides,
  }
}

console.log('>>> [Game 11 Echo AI & Integration Test Suite] Starting...')

// ===========================================================================
// 1. Initial Patrol State & Exact Loop (WP5 -> WP6 -> WP1 -> WP2 -> WP3 -> WP4 -> WP5)
// ===========================================================================
{
  const runtime = createInitialEchoRuntimeState()
  assert(runtime.aiState === 'patrol', 'Initial AI state must be patrol')
  assert(
    runtime.position.x === INITIAL_ECHO_POS.x && runtime.position.z === INITIAL_ECHO_POS.z,
    'Echo must spawn at INITIAL_ECHO_POS (WP5)'
  )
  assert(
    PATROL_WAYPOINT_IDS[runtime.patrolIndex] === 'WP6',
    'Initial patrol target from WP5 must be WP6 (no detour to WP1)'
  )

  const visitedOrder: string[] = ['WP5']
  for (let tick = 0; tick < 500; tick++) {
    stepEchoAI(runtime, makeInput({ playerPos: { x: 0, z: 22.0 } }), 0.1)
    for (const wpId of PATROL_WAYPOINT_IDS) {
      if (distance2D(runtime.position, LAST_DOOR_NAV_NODES[wpId]) <= 0.4) {
        if (visitedOrder[visitedOrder.length - 1] !== wpId) {
          visitedOrder.push(wpId)
        }
      }
    }
    if (visitedOrder.length >= 7) break
  }

  const expectedOrder = ['WP5', 'WP6', 'WP1', 'WP2', 'WP3', 'WP4', 'WP5']
  assert(
    JSON.stringify(visitedOrder.slice(0, 7)) === JSON.stringify(expectedOrder),
    `Patrol loop must follow ${expectedOrder.join(' -> ')}, got ${visitedOrder.join(' -> ')}`
  )
  console.log('✓ Section 1 Passed: Patrol loop WP5 -> WP6 -> WP1 -> WP2 -> WP3 -> WP4 -> WP5 verified.')
}

// ===========================================================================
// 2. FOV, Vision Scaling, Wall/Pillar Occlusion & Close-Range Detection
// ===========================================================================
{
  // Inside 100° FOV at 12.5m (0 anchors, vision 13m)
  const r1 = createInitialEchoRuntimeState()
  r1.position = { x: 0, z: -12.0 }
  r1.headingRad = 0 // +Z
  stepEchoAI(r1, makeInput({ playerPos: { x: 0, z: 0.5 }, stabilizedCount: 0 }), 0.05)
  // Note: Recharge pedestal is at (0,0), so test clear lane at x = 2.0
  const rClear = createInitialEchoRuntimeState()
  rClear.position = { x: 2.0, z: -12.0 }
  rClear.headingRad = 0 // +Z
  stepEchoAI(rClear, makeInput({ playerPos: { x: 2.0, z: 0.5 }, stabilizedCount: 0 }), 0.05)
  assert(rClear.aiState === 'pursue', 'Player inside 13m FOV with LOS must trigger pursue')

  // Outside 13m at 0 anchors, detected at 14.5m with 1 anchor, detected at 15.5m with 2 anchors
  const rScale0 = createInitialEchoRuntimeState()
  rScale0.position = { x: 2.0, z: -12.0 }
  rScale0.headingRad = 0
  stepEchoAI(rScale0, makeInput({ playerPos: { x: 2.0, z: 2.0 }, stabilizedCount: 0 }), 0.05) // 14.0m
  assert(rScale0.aiState === 'patrol', '14.0m player must not be seen at 0 anchors (13m range)')

  const rScale1 = createInitialEchoRuntimeState()
  rScale1.position = { x: 2.0, z: -12.0 }
  rScale1.headingRad = 0
  stepEchoAI(rScale1, makeInput({ playerPos: { x: 2.0, z: 2.0 }, stabilizedCount: 1 }), 0.05) // 14.0m <= 14.5m
  assert(rScale1.aiState === 'pursue', '14.0m player must be seen at 1 anchor (14.5m range)')

  const rScale2 = createInitialEchoRuntimeState()
  rScale2.position = { x: 2.0, z: -12.0 }
  rScale2.headingRad = 0
  stepEchoAI(rScale2, makeInput({ playerPos: { x: 2.0, z: 3.5 }, stabilizedCount: 2 }), 0.05) // 15.5m <= 16.0m
  assert(rScale2.aiState === 'pursue', '15.5m player must be seen at 2 anchors (16.0m range)')

  // Outside FOV (behind Echo at 5m)
  const rBehind = createInitialEchoRuntimeState()
  rBehind.position = { x: 2.0, z: 0 }
  rBehind.headingRad = 0 // looking +Z
  stepEchoAI(rBehind, makeInput({ playerPos: { x: 2.0, z: -5.0 } }), 0.05)
  assert(rBehind.aiState === 'patrol', 'Player 5m behind Echo outside 2.2m must not be detected')

  // Close-range 360° sense (<= 2.2m behind Echo)
  const rClose = createInitialEchoRuntimeState()
  rClose.position = { x: 2.0, z: 0 }
  rClose.headingRad = 0
  stepEchoAI(rClose, makeInput({ playerPos: { x: 2.0, z: -2.0 } }), 0.05)
  assert(rClose.aiState === 'pursue', 'Player within 2.2m behind Echo with LOS must trigger pursue')

  // Occluded by pillar (SW pillar at X [-5.3, -3.7], Z [3.2, 4.8])
  const rPillar = createInitialEchoRuntimeState()
  rPillar.position = { x: -4.5, z: 1.5 }
  rPillar.headingRad = 0
  stepEchoAI(rPillar, makeInput({ playerPos: { x: -4.5, z: 6.5 } }), 0.05)
  assert(rPillar.aiState === 'patrol', 'Player occluded behind pillar must not be detected')

  // Occluded by divider wall (West divider at X [-8.2, -7.8], Z [-2, 4]) even within 2.2m
  const rWall = createInitialEchoRuntimeState()
  rWall.position = { x: -7.0, z: 1.0 }
  rWall.headingRad = -Math.PI / 2
  stepEchoAI(rWall, makeInput({ playerPos: { x: -9.0, z: 1.0 } }), 0.05)
  assert(rWall.aiState === 'patrol', 'Player occluded behind divider wall must not be detected even at 2.0m')

  console.log('✓ Section 2 Passed: FOV, vision scaling, occlusion, and close-range detection verified.')
}

// ===========================================================================
// 3. Sprint-Noise Investigation & Cooldown
// ===========================================================================
{
  const r = createInitialEchoRuntimeState()
  r.position = { x: 0, z: 10.0 }
  r.headingRad = Math.PI

  // Player in West Wing at (-12.0, 6.0): distance ~12.65m <= 15m, occluded by West divider wall
  const sprintPlayerPos = { x: -12.0, z: 6.0 }

  // Walking (2.6 m/s) must NOT trigger investigate
  stepEchoAI(r, makeInput({ playerPos: sprintPlayerPos, playerSpeed: 2.6 }), 0.05)
  assert(r.aiState === 'patrol', 'Walking speed (2.6 m/s) must not trigger sprint-noise')

  // Sprinting (4.8 m/s) within 15m triggers investigate + 1s cooldown
  stepEchoAI(r, makeInput({ playerPos: sprintPlayerPos, playerSpeed: 4.8 }), 0.05)
  assert(
    r.aiState === 'investigate',
    `Sprint speed (4.8 m/s) within 15m must trigger investigate, got ${r.aiState}`
  )
  assert(r.sprintNoiseCooldown > 0.9, 'Sprint-noise cooldown must be set to 1.0s')

  // Second sprint within cooldown does not overwrite investigateTarget
  const firstTarget = { ...r.investigateTarget! }
  stepEchoAI(r, makeInput({ playerPos: { x: -14.0, z: 6.0 }, playerSpeed: 4.8 }), 0.1)
  assert(
    r.investigateTarget!.x === firstTarget.x && r.investigateTarget!.z === firstTarget.z,
    'Sprint-noise cooldown must prevent repeated noise updates for 1s'
  )

  // Sprint noise must not override pursue
  r.aiState = 'pursue'
  r.sprintNoiseCooldown = 0
  stepEchoAI(r, makeInput({ playerPos: sprintPlayerPos, playerSpeed: 4.8 }), 0.05)
  assert(r.aiState === 'pursue', 'Sprint noise must not override pursue state')

  console.log('✓ Section 3 Passed: Sprint-noise investigation and cooldown rules verified.')
}

// ===========================================================================
// 4. Lure Identity, Rejection, Abandonment, Expiry & Recovery
// ===========================================================================
{
  // 4a. Rejection at deployment (player <= 1.8m with LOS) & staying ignored after player leaves
  const rReject = createInitialEchoRuntimeState()
  rReject.position = { x: 2.0, z: 2.0 }
  rReject.headingRad = Math.PI // facing away, player at 1.5m
  const rejectedLure: ActiveLureState = {
    position: { x: 2.0, z: 3.5 },
    remainingSeconds: LURE_DURATION_SECONDS,
  }
  stepEchoAI(
    rReject,
    makeInput({ playerPos: { x: 2.0, z: 3.5 }, activeLure: rejectedLure }),
    0.05
  )
  assert(rReject.aiState === 'pursue', 'Lure deployed within 1.8m + LOS must be rejected in favor of pursue')

  // Player runs behind wall / far away while rejected lure is still active
  for (let i = 0; i < 10; i++) {
    stepEchoAI(
      rReject,
      makeInput({
        playerPos: { x: -15.0, z: 10.0 },
        activeLure: {
          position: rejectedLure.position,
          remainingSeconds: LURE_DURATION_SECONDS - (i + 1) * 0.2,
        },
      }),
      0.1
    )
    assert(
      rReject.aiState !== 'lured',
      'Rejected lure must remain ignored even after player moves away'
    )
  }

  // 4b. Abandonment mid-lure & staying ignored after player leaves, then new lure works
  const rAbandon = createInitialEchoRuntimeState()
  rAbandon.position = { x: -6.8, z: -9.5 }
  const lure1: ActiveLureState = { position: { x: -6.8, z: 2.0 }, remainingSeconds: 6.0 }
  stepEchoAI(
    rAbandon,
    makeInput({ playerPos: { x: 6.0, z: 18.0 }, activeLure: lure1 }),
    0.05
  )
  assert(rAbandon.aiState === 'lured', 'Echo must enter lured state on valid lure deployment')

  // Player approaches within 1.8m with LOS -> Echo abandons lure1
  stepEchoAI(
    rAbandon,
    makeInput({
      playerPos: { x: rAbandon.position.x, z: rAbandon.position.z + 1.5 },
      activeLure: { position: lure1.position, remainingSeconds: 5.5 },
    }),
    0.05
  )
  assert(rAbandon.aiState === 'pursue', 'Echo must abandon lure when player enters 1.8m with LOS')

  // Player moves far away; abandoned lure1 must stay ignored
  stepEchoAI(
    rAbandon,
    makeInput({
      playerPos: { x: 6.0, z: 18.0 },
      activeLure: { position: lure1.position, remainingSeconds: 5.0 },
    }),
    0.05
  )
  assert(rAbandon.aiState !== 'lured', 'Abandoned lure must stay ignored when player moves away')

  // Deploying a NEW lure (remainingSeconds jumps back up to 6.0) must attract Echo again
  const lure2: ActiveLureState = { position: { x: 0.0, z: 8.0 }, remainingSeconds: 6.0 }
  stepEchoAI(
    rAbandon,
    makeInput({ playerPos: { x: 6.0, z: 18.0 }, activeLure: lure2 }),
    0.05
  )
  assert(rAbandon.aiState === 'lured', 'Newly deployed lure must attract Echo even after earlier abandonment')

  // 4c. Lure expiry + 1.5s recovery
  stepEchoAI(rAbandon, makeInput({ playerPos: { x: 6.0, z: 18.0 }, activeLure: null }), 0.05)
  assert(
    rAbandon.aiState === 'lured' && Math.abs(rAbandon.lureRecoveryRemaining - LURE_RECOVERY_SECONDS) < 1e-6,
    'Lure expiry must initiate 1.5s recovery'
  )
  for (let i = 0; i < 14; i++) {
    stepEchoAI(rAbandon, makeInput({ playerPos: { x: 6.0, z: 18.0 }, activeLure: null }), 0.1)
  }
  assert(rAbandon.aiState === 'lured', 'Echo must remain in recovery before 1.5s elapses')
  stepEchoAI(rAbandon, makeInput({ playerPos: { x: 6.0, z: 18.0 }, activeLure: null }), 0.1)
  assert(rAbandon.aiState === 'patrol', 'Echo must return to patrol after 1.5s recovery')

  // 4d. Reset clears ignored-lure state
  const rReset = createInitialEchoRuntimeState()
  assert(rReset.ignoredLureId === null && rReset.activeLureId === null, 'Reset clears lure identity state')

  console.log('✓ Section 4 Passed: Lure identity, rejection, abandonment, expiry, and recovery verified.')
}

// ===========================================================================
// 5. Continuous Collision Validation (0.41m Max Step, 16 Edges, Connectors, Obstacles)
// ===========================================================================
{
  const speeds = [ECHO_PATROL_SPEED, ...ECHO_PURSUE_SPEEDS] // 2.1, 3.7, 3.9, 4.1 m/s
  const dt = 0.1

  // 5a. All 16 navigation edges traversed at max pursuit speed (4.1 m/s, 0.41m/frame)
  for (const [fromId, toId] of LAST_DOOR_NAV_EDGES) {
    const start = LAST_DOOR_NAV_NODES[fromId]
    const goal = LAST_DOOR_NAV_NODES[toId]
    assert(isEchoValidPoint(start.x, start.z), `Nav node ${fromId} must be valid for Echo`)
    assert(isEchoValidPoint(goal.x, goal.z), `Nav node ${toId} must be valid for Echo`)

    let pos: Point2D = { ...start }
    for (let step = 0; step < 80; step++) {
      const dx = goal.x - pos.x
      const dz = goal.z - pos.z
      const d = Math.sqrt(dx * dx + dz * dz)
      if (d <= 0.35) break
      pos = moveEchoWithSubsteps(pos, dx / d, dz / d, 4.1, dt)
      assert(
        isEchoValidPoint(pos.x, pos.z),
        `Echo left valid arena along edge ${fromId} -> ${toId} at (${pos.x.toFixed(2)}, ${pos.z.toFixed(2)})`
      )
    }
    assert(
      distance2D(pos, goal) <= 0.45,
      `Echo failed to reach ${toId} from ${fromId} (corner sliding check), stopped at (${pos.x.toFixed(2)}, ${pos.z.toFixed(2)})`
    )
  }

  // 5b. Bidirectional West & East doorway connector traversal at all speeds with dt = 0.1s
  for (const speed of speeds) {
    for (const [startX, endX] of [
      [-6.5, -10.5],
      [-10.5, -6.5],
      [6.5, 10.5],
      [10.5, 6.5],
    ]) {
      let pos: Point2D = { x: startX, z: 6.0 }
      const dirX = endX > startX ? 1 : -1
      for (let i = 0; i < 30; i++) {
        if (Math.abs(pos.x - endX) <= 0.25) break
        pos = moveEchoWithSubsteps(pos, dirX, 0, speed, dt)
        assert(isEchoValidPoint(pos.x, pos.z), `Echo invalid in doorway at speed ${speed}`)
      }
      assert(Math.abs(pos.x - endX) <= 0.3, `Echo blocked in doorway at speed ${speed}`)
    }
  }

  // 5c. Anti-tunneling across 0.40m divider wall, pillars, pedestals, perimeter & north barrier at 4.1 m/s (0.41m step)
  const wallProbe = moveEchoWithSubsteps({ x: -7.35, z: 1.0 }, -1, 0, 4.1, 0.1)
  assert(
    wallProbe.x >= -7.8 + ECHO_RADIUS - 1e-6,
    `Echo tunneled or clipped West divider wall: x=${wallProbe.x}`
  )

  const northProbe = moveEchoWithSubsteps({ x: 0.0, z: -21.5 }, 0, -1, 4.1, 0.1)
  assert(
    northProbe.z >= -21.65 - 1e-6,
    `Echo must remain south of sealed/unsealed Last Door barrier, got z=${northProbe.z}`
  )

  for (const box of LAST_DOOR_STATIC_OBSTACLES) {
    const cx = (box.minX + box.maxX) / 2
    const cz = (box.minZ + box.maxZ) / 2
    assert(
      collidesWithObstacles(cx, cz, ECHO_RADIUS, getLastDoorObstacles(false)),
      `Obstacle center (${cx}, ${cz}) must register Echo collision`
    )
  }

  // 5d. Blocked-route fallback recovery around central recharge pedestal
  const rBlocked = createInitialEchoRuntimeState()
  rBlocked.position = { x: 0.0, z: -2.0 }
  rBlocked.aiState = 'pursue'
  rBlocked.lastSeenPlayerPos = { x: 0.0, z: 2.0 }
  for (let i = 0; i < 40; i++) {
    stepEchoAI(
      rBlocked,
      makeInput({ playerPos: { x: 0.0, z: 2.0 }, stabilizedCount: 2 }),
      0.1
    )
    assert(isEchoValidPoint(rBlocked.position.x, rBlocked.position.z), 'Echo must stay valid')
    if (distance2D(rBlocked.position, { x: 0.0, z: 2.0 }) < ECHO_CATCH_DISTANCE) break
  }
  assert(
    distance2D(rBlocked.position, { x: 0.0, z: 2.0 }) < 1.8,
    'Echo must navigate around central pedestal toward player without getting stuck'
  )

  console.log('✓ Section 5 Passed: Continuous 0.15m substepped collision across all 16 edges & obstacles verified.')
}

// ===========================================================================
// 6. Store Integration, Sampler Identity Guard & Lifecycle Safety
// ===========================================================================
{
  theLastDoorStore.initFreshRun()

  // Identity-checked sampler cleanup
  const samplerA = () => ({ playerPos: { x: 1, z: 1 }, echoPos: { x: 5, z: 5 } })
  const samplerB = () => ({ playerPos: { x: 2, z: 2 }, echoPos: { x: 6, z: 6 } })
  theLastDoorStore.registerPositionSampler(samplerA)
  theLastDoorStore.registerPositionSampler(samplerB)
  theLastDoorStore.unregisterPositionSampler(samplerA) // stale unmount must NOT clear samplerB
  assert(
    theLastDoorStore.deployLure() === true &&
      theLastDoorStore.getSnapshot().activeLure?.position.x === 2,
    'Stale unregisterPositionSampler(samplerA) must not clear newer samplerB'
  )
  theLastDoorStore.unregisterPositionSampler(samplerB)

  // Catch priority during lure deployment (open floor, unobstructed LOS)
  theLastDoorStore.initFreshRun()
  const okCatchLure = theLastDoorStore.deployLure({
    playerPos: { x: 2.0, z: 0 },
    echoPos: { x: 2.0, z: 0.8 },
  })
  assert(!okCatchLure && theLastDoorStore.getSnapshot().status === 'failed', 'Catch must take priority over lure deployment')

  // Freeze on terminal states & inactive
  const rTerm = createInitialEchoRuntimeState()
  const before = { ...rTerm.position }
  stepEchoAI(rTerm, makeInput({ isActive: false, playerPos: { x: -6.8, z: -8.0 } }), 0.1)
  assert(rTerm.position.x === before.x && rTerm.position.z === before.z, 'Inactive game must freeze Echo')
  stepEchoAI(rTerm, makeInput({ status: 'failed', playerPos: { x: -6.8, z: -8.0 } }), 0.1)
  assert(rTerm.position.x === before.x && rTerm.position.z === before.z, 'Failed state must freeze Echo')
  stepEchoAI(rTerm, makeInput({ status: 'victory_cinematic', playerPos: { x: -6.8, z: -8.0 } }), 0.1)
  assert(rTerm.position.x === before.x && rTerm.position.z === before.z, 'Victory cinematic must freeze Echo')

  // Immediate catch & victory crossing via store updatePositionsAndCheck
  theLastDoorStore.initFreshRun()
  theLastDoorStore.updatePositionsAndCheck({ x: 0, z: 10 }, { x: 0, z: 10.9 }, 'pursue')
  assert(theLastDoorStore.getSnapshot().status === 'failed', 'Immediate catch via updatePositionsAndCheck must trigger failed')

  theLastDoorStore.initFreshRun()
  // Stabilize all 3 anchors cleanly via store APIs
  for (const a of CANONICAL_ANCHORS) {
    const sample = { playerPos: a.position, echoPos: { x: 0, z: 20 } }
    assert(theLastDoorStore.startCalibration(a.id, sample), `Start calibration ${a.id}`)
    for (let idx = 0 as 0 | 1 | 2; idx < 3; idx = (idx + 1) as 0 | 1 | 2) {
      while (theLastDoorStore.getSnapshot().anchors[a.id].currentPolarity[idx] !== a.targetPolarity[idx]) {
        theLastDoorStore.cycleAnchorNode(a.id, idx)
      }
    }
    assert(theLastDoorStore.lockAnchor(a.id, sample), `Lock anchor ${a.id}`)
  }
  assert(theLastDoorStore.getSnapshot().status === 'door_unsealed', 'Door must unseal after 3 anchors')
  theLastDoorStore.updatePositionsAndCheck({ x: 0, z: -22.5 }, { x: 0, z: 10 }, 'patrol')
  assert(theLastDoorStore.getSnapshot().status === 'victory_cinematic', 'Crossing Last Door must trigger victory_cinematic')

  // Clean up victory timer & inactive state
  theLastDoorStore.setActive(false)
  assert(INITIAL_GAME11_POS[2] === 20.0 && hasLineOfSight({ x: 0, z: 10 }, { x: 0, z: 12 }), 'Sanity check')

  console.log('✓ Section 6 Passed: Store integration, sampler identity guard, catch/victory, and lifecycle verified.')
}

console.log('>>> [Game 11 Echo AI & Integration Test Suite] ALL TESTS PASSED!')
