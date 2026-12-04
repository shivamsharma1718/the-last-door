/**
 * Game 11: THE LAST DOOR - Reactive Store, Position Sampler & Priority Tests
 */

import { theLastDoorStore } from './theLastDoorStore'
import { INITIAL_ECHO_POS, INITIAL_GAME11_POS } from './game11Types'

function createFakeTimers() {
  const realSetTimeout = globalThis.setTimeout
  const realClearTimeout = globalThis.clearTimeout
  let nextId = 1
  const queue = new Map<number, () => void>()

  globalThis.setTimeout = ((cb: () => void) => {
    const id = nextId++
    queue.set(id, cb)
    return id as unknown as ReturnType<typeof setTimeout>
  }) as typeof setTimeout

  globalThis.clearTimeout = ((id: ReturnType<typeof setTimeout>) => {
    queue.delete(id as unknown as number)
  }) as typeof clearTimeout

  return {
    tickNext() {
      const first = queue.entries().next()
      if (!first.done) {
        const [id, cb] = first.value
        queue.delete(id)
        cb()
      }
    },
    restore() {
      queue.clear()
      globalThis.setTimeout = realSetTimeout
      globalThis.clearTimeout = realClearTimeout
    },
  }
}

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`[Assertion Failed]: ${message}`)
  }
}

console.log('>>> [Game 11 Store & Priority Test Suite] Starting execution...')
const timers = createFakeTimers()

// ===========================================================================
// 1. Fresh Run & Anchor Calibration
// ===========================================================================
console.log('--- 1. Fresh Run & Anchor Calibration ---')

theLastDoorStore.initFreshRun()
let state = theLastDoorStore.getSnapshot()
assert(state.isActive === true && state.status === 'exploring', 'Fresh run active and exploring')
assert(state.luresRemaining === 3, 'Starts with 3 lures')
assert(state.stabilizedAnchorIds.length === 0, 'Starts with 0 anchors stabilized')

// Start calibration at West Anchor [-16, 6]
assert(
  theLastDoorStore.startCalibration('anchor_west_cryo', {
    playerPos: { x: -15.0, z: 6.0 },
    echoPos: { x: 0, z: 0 },
  }) === true,
  'Start calibration in range'
)
assert(theLastDoorStore.getSnapshot().status === 'calibrating', 'Status is calibrating')

// Attempting to lock while misaligned sets mismatch flash
assert(
  theLastDoorStore.lockAnchor('anchor_west_cryo', {
    playerPos: { x: -15.0, z: 6.0 },
    echoPos: { x: 0, z: 0 },
  }) === false,
  'Misaligned lock rejected'
)
assert(theLastDoorStore.getSnapshot().calibrationMismatchFlash === true, 'Mismatch flash set')

// Abort calibration restores exploring
assert(theLastDoorStore.abortCalibration() === true, 'Abort calibration succeeds')
assert(theLastDoorStore.getSnapshot().status === 'exploring', 'Restored to exploring')

console.log('✓ Section 1 Passed: Anchor calibration and abort verified.')

// ===========================================================================
// 2. Synchronous Position Sampler & Catch Priority Over UI Lock
// ===========================================================================
console.log('--- 2. Synchronous Position Sampler & Catch Priority ---')

theLastDoorStore.startCalibration('anchor_west_cryo', {
  playerPos: { x: -15.0, z: 6.0 },
  echoPos: { x: 0, z: 0 },
})
// Align West Anchor to target [1, -1, 1] from initial [0, 0, 0]
theLastDoorStore.cycleAnchorNode('anchor_west_cryo', 0) // 0 -> 1
theLastDoorStore.cycleAnchorNode('anchor_west_cryo', 1) // 0 -> 1
theLastDoorStore.cycleAnchorNode('anchor_west_cryo', 1) // 1 -> -1
theLastDoorStore.cycleAnchorNode('anchor_west_cryo', 2) // 0 -> 1

// Register live sampler where Echo just moved within 0.8m of player (open space east of pedestal)!
let sampledEcho = { x: -14.2, z: 6.0 }
theLastDoorStore.registerPositionSampler(() => ({
  playerPos: { x: -15.0, z: 6.0 },
  echoPos: sampledEcho,
}))

// Even though polarity is aligned, catch MUST take priority and keep anchor unlocked!
assert(theLastDoorStore.lockAnchor('anchor_west_cryo') === false, 'Catch overrides anchor lock')
state = theLastDoorStore.getSnapshot()
assert(state.status === 'failed', 'Status transitions to failed')
assert(state.anchors.anchor_west_cryo.isStabilized === false, 'Anchor remains unlocked')
assert(state.activeAnchorId === null, 'Calibration UI closed on catch')

// Reset clears failure and increments resetCounter
theLastDoorStore.resetGame()
state = theLastDoorStore.getSnapshot()
assert(state.status === 'exploring', 'Reset restores exploring')
assert(state.resetCounter === 1, 'Reset counter incremented')
assert(
  state.playerPosition.x === INITIAL_GAME11_POS[0] &&
    state.playerPosition.z === INITIAL_GAME11_POS[2],
  'Player position reset'
)
assert(
  state.echoPosition.x === INITIAL_ECHO_POS.x &&
    state.echoPosition.z === INITIAL_ECHO_POS.z,
  'Echo position reset'
)

console.log('✓ Section 2 Passed: Synchronous sampler & catch priority verified.')

// ===========================================================================
// 3. Lures, Emergency Recharge, Door Unseal & Victory Cinematic
// ===========================================================================
console.log('--- 3. Lures, Emergency Recharge & Victory Cinematic ---')

sampledEcho = { x: 10.0, z: 10.0 }
theLastDoorStore.registerPositionSampler(() => ({
  playerPos: { x: 0.0, z: 0.0 },
  echoPos: sampledEcho,
}))

// Deploy lure
assert(theLastDoorStore.deployLure() === true, 'Deploy lure succeeds')
assert(theLastDoorStore.getSnapshot().luresRemaining === 2, 'Lures decremented to 2')
assert(theLastDoorStore.deployLure() === false, 'Cooldown blocks immediate second lure')

theLastDoorStore.tickLureTimers(6.1)
assert(theLastDoorStore.getSnapshot().activeLure === null, 'Lure expires after 6s')
assert(theLastDoorStore.getSnapshot().lureCooldownRemaining === 0, 'Cooldown expires')

// Stabilize all 3 anchors
const stabilizeAnchor = (id: 'anchor_west_cryo' | 'anchor_east_acoustic' | 'anchor_north_hydraulic', pos: { x: number; z: number }, cycles: [number, number, number]) => {
  assert(theLastDoorStore.startCalibration(id, { playerPos: pos, echoPos: sampledEcho }), `Start ${id}`)
  for (let i = 0 as 0 | 1 | 2; i < 3; i = (i + 1) as 0 | 1 | 2) {
    for (let c = 0; c < cycles[i]; c++) {
      theLastDoorStore.cycleAnchorNode(id, i)
    }
  }
  assert(theLastDoorStore.lockAnchor(id, { playerPos: pos, echoPos: sampledEcho }), `Lock ${id}`)
}

stabilizeAnchor('anchor_west_cryo', { x: -15.0, z: 6.0 }, [1, 2, 1])
stabilizeAnchor('anchor_east_acoustic', { x: 15.0, z: 6.0 }, [0, 1, 2])

// Emergency recharge unlocked after 2 anchors (once only)
assert(theLastDoorStore.useEmergencyRecharge() === true, 'Emergency recharge granted after 2 anchors')
assert(theLastDoorStore.getSnapshot().luresRemaining === 3, 'Lure restored to 3')
assert(theLastDoorStore.useEmergencyRecharge() === false, 'Emergency recharge cannot be used twice')

stabilizeAnchor('anchor_north_hydraulic', { x: 0.0, z: -13.0 }, [2, 0, 1])
assert(theLastDoorStore.getSnapshot().status === 'door_unsealed', '3/3 anchors unseals Last Door')

// Crossing Last Door triggers victory cinematic
theLastDoorStore.updatePositionsAndCheck({ x: 0.0, z: -22.5 }, sampledEcho, 'patrol')
assert(theLastDoorStore.getSnapshot().status === 'victory_cinematic', 'Crossing doorway starts victory cinematic')

// Failure cannot override victory_cinematic
assert(theLastDoorStore.triggerFailure() === false, 'Cannot fail after victory starts')

// Advance 3 cinematic beats -> completed
timers.tickNext()
assert(theLastDoorStore.getSnapshot().victoryBeat === 1, 'Victory beat 1')
timers.tickNext()
assert(theLastDoorStore.getSnapshot().victoryBeat === 2, 'Victory beat 2')
timers.tickNext()
assert(theLastDoorStore.getSnapshot().status === 'completed', 'Status reaches completed')

// Deactivation cancels timers cleanly
theLastDoorStore.resetGame()
theLastDoorStore.setActive(false)
assert(theLastDoorStore.getSnapshot().isActive === false, 'Deactivated cleanly')

console.log('✓ Section 3 Passed: Lures, emergency recharge, and victory cinematic verified.')

// ===========================================================================
// 4. Victory Cinematic Cancellation (resetGame & setActive(false))
// ===========================================================================
console.log('--- 4. Victory Cinematic Cancellation ---')

// Test A: resetGame() mid-cinematic cancels stale victory timers
theLastDoorStore.resetGame()
stabilizeAnchor('anchor_west_cryo', { x: -15.0, z: 6.0 }, [1, 2, 1])
stabilizeAnchor('anchor_east_acoustic', { x: 15.0, z: 6.0 }, [0, 1, 2])
stabilizeAnchor('anchor_north_hydraulic', { x: 0.0, z: -13.0 }, [2, 0, 1])
theLastDoorStore.updatePositionsAndCheck({ x: 0.0, z: -22.5 }, sampledEcho, 'patrol')
assert(theLastDoorStore.getSnapshot().status === 'victory_cinematic', 'Entered victory_cinematic before reset')

theLastDoorStore.resetGame()
timers.tickNext()
timers.tickNext()
timers.tickNext()
timers.tickNext()

state = theLastDoorStore.getSnapshot()
assert(state.status === 'exploring', 'resetGame() mid-cinematic keeps status exploring after timer ticks')
assert(state.victoryBeat === 0, 'Stale victory timer did not advance victoryBeat after reset')
assert(state.stabilizedAnchorIds.length === 0, 'Reset state remains clean')

// Test B: setActive(false) mid-cinematic cancels stale victory timers
stabilizeAnchor('anchor_west_cryo', { x: -15.0, z: 6.0 }, [1, 2, 1])
stabilizeAnchor('anchor_east_acoustic', { x: 15.0, z: 6.0 }, [0, 1, 2])
stabilizeAnchor('anchor_north_hydraulic', { x: 0.0, z: -13.0 }, [2, 0, 1])
theLastDoorStore.updatePositionsAndCheck({ x: 0.0, z: -22.5 }, sampledEcho, 'patrol')
assert(theLastDoorStore.getSnapshot().status === 'victory_cinematic', 'Entered victory_cinematic before deactivate')

theLastDoorStore.setActive(false)
timers.tickNext()
timers.tickNext()
timers.tickNext()
timers.tickNext()

state = theLastDoorStore.getSnapshot()
assert(state.isActive === false, 'Remains inactive after stale timer ticks')
assert(state.status !== 'completed', 'Stale timer did not complete the deactivated run')
assert(state.victoryBeat === 0, 'Stale timer did not advance victoryBeat while inactive')

console.log('✓ Section 4 Passed: Victory cinematic cancellation verified.')

// ===========================================================================
// 5. Same-Frame Catch Priority Over Doorway Victory
// ===========================================================================
console.log('--- 5. Same-Frame Catch Priority Over Doorway Victory ---')

theLastDoorStore.resetGame()
stabilizeAnchor('anchor_west_cryo', { x: -15.0, z: 6.0 }, [1, 2, 1])
stabilizeAnchor('anchor_east_acoustic', { x: 15.0, z: 6.0 }, [0, 1, 2])
stabilizeAnchor('anchor_north_hydraulic', { x: 0.0, z: -13.0 }, [2, 0, 1])
assert(theLastDoorStore.getSnapshot().status === 'door_unsealed', 'Door unsealed with 3/3 anchors')

// Player is crossing Last Door (z <= -22.35, |x| <= 2.2) while Echo is 0.8m away with unobstructed LOS
theLastDoorStore.updatePositionsAndCheck(
  { x: 0.0, z: -22.5 },
  { x: 0.0, z: -21.7 },
  'pursue'
)
state = theLastDoorStore.getSnapshot()
assert(state.status === 'failed', 'Same-frame catch strictly overrides doorway victory')
assert(theLastDoorStore.triggerVictory() === false, 'Cannot trigger victory after same-frame catch')

timers.restore()

console.log('✓ Section 5 Passed: Same-frame catch priority over doorway victory verified.')

console.log('======================================================================')
console.log('>>> [Game 11 Store & Priority Test Suite] ALL TESTS PASSED! <<<')
console.log('======================================================================')
