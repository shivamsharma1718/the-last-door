/**
 * Game 10: THE FORGOTTEN GAME - Final Verdict, Ending Cinematic & Game 11 Transition Tests (Step 2.7)
 * Uses a self-contained deterministic fake timer for instant cinematic beat testing.
 */

import { forgottenGameStore } from './forgottenGameStore'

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

function completeAllWingsAndReconstruction() {
  forgottenGameStore.updatePlayerPosition({ x: -15.0, z: 10.0 })
  forgottenGameStore.interact()
  forgottenGameStore.closeInspection()

  forgottenGameStore.updatePlayerPosition({ x: 13.5, z: -0.8 })
  forgottenGameStore.interact()
  forgottenGameStore.closeInspection()

  forgottenGameStore.updatePlayerPosition({ x: -15.5, z: 0.0 })
  forgottenGameStore.interact()
  forgottenGameStore.closeInspection()

  forgottenGameStore.openReconstruction()
  forgottenGameStore.placeEvidenceInSlot('slot_1_earliest', 'ev_journal_w01_protocol_telemetry')
  forgottenGameStore.placeEvidenceInSlot('slot_2_intermediate', 'ev_journal_w02_admissions_erasure')
  forgottenGameStore.placeEvidenceInSlot('slot_3_terminal', 'ev_journal_w03_relay_override')
  forgottenGameStore.selectCausalPivot('causal_survival_enabled_defiance')
  forgottenGameStore.selectReconstructionTheory('theory_archival_revision')
  const res = forgottenGameStore.submitReconstruction()
  assert(res.isValid === true, 'Reconstruction must validate')
  forgottenGameStore.closeReconstruction()
}

console.log('>>> [Game 10 Final Verdict & Endings Test Suite] Starting execution...')
const timers = createFakeTimers()

// ===========================================================================
// 1. Reconstruction Prerequisite Gate
// ===========================================================================
console.log('--- 1. Reconstruction Prerequisite Gate ---')

forgottenGameStore.initFreshRun()

// Collect 1 artifact only (reconstruction NOT validated)
forgottenGameStore.updatePlayerPosition({ x: -15.0, z: 10.0 })
forgottenGameStore.interact()
forgottenGameStore.closeInspection()

// Approach Core dais [0, -14.0] (2.0m from [0, -16.0]) and press E
forgottenGameStore.updatePlayerPosition({ x: 0.0, z: -14.0 })
assert(
  forgottenGameStore.getSnapshot().proximity.targetId === 'obj_core_memory_matrix',
  'Core Judgment Terminal detected in range'
)
assert(forgottenGameStore.interact() === true, 'Interact at Core opens locked_notice')

let state = forgottenGameStore.getSnapshot()
assert(state.verdictPhase === 'locked_notice', 'Verdict remains locked when reconstruction is incomplete')
assert(state.collectedEvidenceIds.length === 1, 'Collected evidence preserved when locked')

// Transition directly from locked_notice to Reconstruction Console
assert(forgottenGameStore.openReconstruction() === true, 'Can open reconstruction from locked_notice')
assert(forgottenGameStore.getSnapshot().verdictPhase === 'closed', 'locked_notice closes when reconstruction opens')
forgottenGameStore.closeReconstruction()

console.log('✓ Section 1 Passed: Reconstruction prerequisite enforced.')

// ===========================================================================
// 2. Reversible Selection, Confirmation & ERASE Outcome
// ===========================================================================
console.log('--- 2. Reversible Selection, Confirmation & ERASE Outcome ---')

forgottenGameStore.initFreshRun()
completeAllWingsAndReconstruction()

forgottenGameStore.updatePlayerPosition({ x: 0.0, z: -14.0 })
assert(forgottenGameStore.interact() === true, 'Core Terminal opens after validated reconstruction')
state = forgottenGameStore.getSnapshot()
assert(state.verdictPhase === 'selecting', 'verdictPhase enters selecting')
assert(state.currentStage === 'final_decision', 'currentStage becomes final_decision')

// Reversible selection & cancellation
assert(forgottenGameStore.selectVerdictChoice('accept') === true, 'Select accept')
assert(forgottenGameStore.getSnapshot().selectedFinalChoice === 'accept', 'selectedFinalChoice is accept')
assert(forgottenGameStore.getSnapshot().finalDecision === 'accept', 'finalDecision stays synced')
assert(forgottenGameStore.selectVerdictChoice('erase') === true, 'Switch to erase')
assert(forgottenGameStore.requestVerdictConfirmation() === true, 'Enter confirming')
assert(forgottenGameStore.cancelVerdictSelection() === true, 'Cancel back to selecting')
assert(forgottenGameStore.getSnapshot().verdictPhase === 'selecting', 'Back in selecting')

// Confirm ERASE
assert(forgottenGameStore.requestVerdictConfirmation() === true, 'Re-enter confirming')
let game11Calls = 0
forgottenGameStore.setOnComplete(() => {
  game11Calls++
})

assert(forgottenGameStore.confirmVerdictChoice() === true, 'Confirm ERASE')
state = forgottenGameStore.getSnapshot()
assert(state.verdictPhase === 'cinematic', 'Enters cinematic')
assert(state.isFinalDecisionConfirmed === true, 'Choice locked immediately')
assert(state.ending === 'ending_erase', 'Ending is ending_erase')
assert(state.cinematicBeat === 0, 'Starts at beat 0')
assert(forgottenGameStore.confirmVerdictChoice() === false, 'Duplicate confirm rejected')

// Advance cinematic (1500ms -> beat 1, 1500ms -> beat 2, 1500ms -> resolved)
timers.tickNext()
assert(forgottenGameStore.getSnapshot().cinematicBeat === 1, 'Beat 1 reached')
timers.tickNext()
assert(forgottenGameStore.getSnapshot().cinematicBeat === 2, 'Beat 2 reached')
timers.tickNext()

state = forgottenGameStore.getSnapshot()
assert(state.verdictPhase === 'resolved', 'ERASE resolved')
assert(state.isGameCompleted === true, 'Game marked completed on resolve')

// Game 11 MUST remain blocked for ERASE
forgottenGameStore.proceedToGame11()
assert(game11Calls === 0, 'Game 11 callback must NOT fire on ERASE')

console.log('✓ Section 2 Passed: Reversible selection, confirmation, and ERASE verified.')

// ===========================================================================
// 3. ACCEPT Outcome
// ===========================================================================
console.log('--- 3. ACCEPT Outcome ---')

forgottenGameStore.resetGame()
completeAllWingsAndReconstruction()
forgottenGameStore.updatePlayerPosition({ x: 0.0, z: -14.0 })
forgottenGameStore.interact()
forgottenGameStore.selectVerdictChoice('accept')
forgottenGameStore.requestVerdictConfirmation()
assert(forgottenGameStore.confirmVerdictChoice() === true, 'Confirm ACCEPT')

timers.tickNext()
timers.tickNext()
timers.tickNext()
state = forgottenGameStore.getSnapshot()
assert(state.verdictPhase === 'resolved', 'ACCEPT resolved')
assert(state.ending === 'ending_accept', 'Ending is ending_accept')
forgottenGameStore.proceedToGame11()
assert(game11Calls === 0, 'Game 11 callback must NOT fire on ACCEPT')

console.log('✓ Section 3 Passed: ACCEPT outcome verified.')

// ===========================================================================
// 4. REMEMBER Outcome at Integrity 0/3 (and Game 11 Single-Fire Guard)
// ===========================================================================
console.log('--- 4. REMEMBER Outcome at 0/3 Integrity & Game 11 Guard ---')

forgottenGameStore.resetGame()
completeAllWingsAndReconstruction()
assert(forgottenGameStore.getSnapshot().memoryIntegrity === 0, 'Integrity is 0/3')

forgottenGameStore.updatePlayerPosition({ x: 0.0, z: -14.0 })
forgottenGameStore.interact()
forgottenGameStore.selectVerdictChoice('remember')
forgottenGameStore.requestVerdictConfirmation()
assert(forgottenGameStore.confirmVerdictChoice() === true, 'REMEMBER succeeds at 0/3 integrity')

// Cannot trigger Game 11 during cinematic
forgottenGameStore.proceedToGame11()
assert(game11Calls === 0, 'Game 11 blocked while cinematic is playing')

timers.tickNext()
timers.tickNext()
timers.tickNext()
state = forgottenGameStore.getSnapshot()
assert(state.verdictPhase === 'resolved', 'REMEMBER resolved')
assert(state.ending === 'ending_remember', 'Ending is ending_remember')
assert(state.isGameCompleted === true, 'Game completed')

// Trigger Game 11 once, duplicate calls ignored
forgottenGameStore.proceedToGame11()
forgottenGameStore.proceedToGame11()
assert(game11Calls === 1, 'proceedToGame11 fires onComplete exactly once')
assert(forgottenGameStore.getSnapshot().hasTriggeredGame11Transition === true, 'Transition flag set')

console.log('✓ Section 4 Passed: REMEMBER at 0/3 integrity & single-fire Game 11 guard verified.')

// ===========================================================================
// 5. Cinematic Timer Cancellation on Reset / initFreshRun / Unmount
// ===========================================================================
console.log('--- 5. Cinematic Timer Cancellation ---')

forgottenGameStore.resetGame()
completeAllWingsAndReconstruction()
forgottenGameStore.updatePlayerPosition({ x: 0.0, z: -14.0 })
forgottenGameStore.interact()
forgottenGameStore.selectVerdictChoice('remember')
forgottenGameStore.requestVerdictConfirmation()
forgottenGameStore.confirmVerdictChoice()
assert(forgottenGameStore.getSnapshot().verdictPhase === 'cinematic', 'In cinematic')

// Reset mid-cinematic and advance timers -> stale timer MUST NOT mutate new run
forgottenGameStore.resetGame()
timers.tickNext()
timers.tickNext()
timers.tickNext()
state = forgottenGameStore.getSnapshot()
assert(state.verdictPhase === 'closed', 'Stale timer did not mutate reset run')
assert(state.ending === null, 'Ending remains null after stale timer tick')
assert(state.isGameCompleted === false, 'isGameCompleted remains false')

// Unmount (setActive(false)) mid-cinematic cancels timer
completeAllWingsAndReconstruction()
forgottenGameStore.updatePlayerPosition({ x: 0.0, z: -14.0 })
forgottenGameStore.interact()
forgottenGameStore.selectVerdictChoice('erase')
forgottenGameStore.requestVerdictConfirmation()
forgottenGameStore.confirmVerdictChoice()
forgottenGameStore.setActive(false)
timers.tickNext()
timers.tickNext()
timers.tickNext()
assert(forgottenGameStore.getSnapshot().verdictPhase === 'closed', 'setActive(false) cancelled cinematic timer')

timers.restore()

console.log('======================================================================')
console.log('>>> [Game 10 Final Verdict & Endings Test Suite] ALL TESTS PASSED! <<<')
console.log('======================================================================')
