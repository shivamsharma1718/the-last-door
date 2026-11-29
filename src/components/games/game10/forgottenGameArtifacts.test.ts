/**
 * Game 10: THE FORGOTTEN GAME - Artifact Examination & Discovery Tracking Tests (Step 2.4)
 * Validates all 12 requirements from Section 8:
 * 1. Initial run starts with zero examined artifacts.
 * 2. Examining Artifact 01 marks only Artifact 01.
 * 3. Examining Artifact 02 marks only Artifact 02.
 * 4. Examining Artifact 03 marks only Artifact 03.
 * 5. Re-examining an artifact is allowed and updates discovery feedback properly.
 * 6. Closing examination does not clear discovery and clears justDiscoveredArtifactId.
 * 7. Discovery status can be queried via store helpers and immutable array references.
 * 8. resetGame() clears all discovery state.
 * 9. initFreshRun() clears all discovery state.
 * 10. Existing interaction proximity and nearest-object behavior remains unchanged.
 * 11. Existing Game 10 navigation and area detection behavior remains unchanged.
 * 12. No integrity changes, memory completions, or Game 11 unlocks occur from examination.
 */

import { forgottenGameStore } from './forgottenGameStore'
import { GAME10_INTERACTION_OBJECTS } from './interactions/game10InteractionRegistry'
import { getForgottenGameArea } from './TheForgottenGameArena'

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`[Assertion Failed]: ${message}`)
  }
}

console.log('>>> [Game 10 Artifact Examination & Discovery Test Suite] Starting execution...')

// ===========================================================================
// 1. Artifact Content & Discriminated Union Verification
// ===========================================================================
console.log('--- 1. Artifact Content & Discriminated Union Verification ---')

const w01 = GAME10_INTERACTION_OBJECTS.find((o) => o.id === 'obj_w01_observation_log')!
const w02 = GAME10_INTERACTION_OBJECTS.find((o) => o.id === 'obj_w02_admissions_ledger')!
const w03 = GAME10_INTERACTION_OBJECTS.find((o) => o.id === 'obj_w03_optical_relay')!

assert(w01.title === 'OBSERVATION LOG // PROTOCOL 01', 'Artifact 01 title must match spec')
assert(w01.artifactContent?.artifactType === 'terminal_log', 'Artifact 01 must be terminal_log')
assert(w02.title === 'ADMISSIONS REGISTRY // PATIENT 02', 'Artifact 02 title must match spec')
assert(w02.artifactContent?.artifactType === 'admissions_registry', 'Artifact 02 must be admissions_registry')
assert(w03.title === 'COMMAND RELAY // VERDICT 09', 'Artifact 03 title must match spec')
assert(w03.artifactContent?.artifactType === 'optical_relay', 'Artifact 03 must be optical_relay')

console.log('✓ Section 1 Passed: Discriminated artifact content verified.')

// ===========================================================================
// 2. Initial Run Starts with Zero Examined Artifacts
// ===========================================================================
console.log('--- 2. Initial Run Starts with Zero Examined Artifacts ---')

forgottenGameStore.initFreshRun()
let state = forgottenGameStore.getSnapshot()

assert(state.examinedArtifactIds.length === 0, 'Initial run must have 0 examined artifacts')
assert(state.justDiscoveredArtifactId === null, 'Initial justDiscoveredArtifactId must be null')
assert(forgottenGameStore.getExaminedArtifactCount() === 0, 'Count helper must return 0')
assert(forgottenGameStore.isArtifactExamined('obj_w01_observation_log') === false, 'W01 not examined')
assert(forgottenGameStore.isArtifactExamined('obj_w02_admissions_ledger') === false, 'W02 not examined')
assert(forgottenGameStore.isArtifactExamined('obj_w03_optical_relay') === false, 'W03 not examined')
assert(state.memoryIntegrity === 0, 'Initial integrity must be 0')

console.log('✓ Section 2 Passed: Initial run state verified.')

// ===========================================================================
// 3. Individual Examination Isolation (Artifacts 01, 02, 03)
// ===========================================================================
console.log('--- 3. Individual Examination Isolation ---')

// Track subscriber notifications and array immutability
let subscriberCalls = 0
const unsubscribe = forgottenGameStore.subscribe(() => {
  subscriberCalls++
})
const initialExaminedRef = state.examinedArtifactIds

// Examine Artifact 01
forgottenGameStore.updatePlayerPosition({ x: -15.0, z: 10.0 })
state = forgottenGameStore.getSnapshot()
assert(state.proximity.promptText === '[E] Examine — Observation Log Terminal', 'Prompt must show Examine before discovery')

const prevCalls = subscriberCalls
assert(forgottenGameStore.interact() === true, 'Interact W01 succeeds')
state = forgottenGameStore.getSnapshot()

assert(subscriberCalls > prevCalls, 'Subscriber must be notified on discovery')
assert(state.examinedArtifactIds !== initialExaminedRef, 'examinedArtifactIds must produce a new immutable array reference')
assert(state.examinedArtifactIds.length === 1, 'Only 1 artifact must be marked')
assert(forgottenGameStore.isArtifactExamined('obj_w01_observation_log') === true, 'W01 must be marked examined')
assert(forgottenGameStore.isArtifactExamined('obj_w02_admissions_ledger') === false, 'W02 must remain unexamined')
assert(forgottenGameStore.isArtifactExamined('obj_w03_optical_relay') === false, 'W03 must remain unexamined')
assert(state.justDiscoveredArtifactId === 'obj_w01_observation_log', 'justDiscoveredArtifactId set on first examination')

// Close examination: discovery persists, justDiscoveredArtifactId clears, prompt switches to Revisit
assert(forgottenGameStore.closeInspection() === true, 'Close W01 succeeds')
state = forgottenGameStore.getSnapshot()
assert(state.justDiscoveredArtifactId === null, 'justDiscoveredArtifactId must clear immediately on close')
assert(forgottenGameStore.isArtifactExamined('obj_w01_observation_log') === true, 'Closing does not clear discovery')
assert(state.proximity.promptText === '[E] Revisit — Observation Log Terminal', 'Prompt must switch to Revisit after discovery')

// Examine Artifact 02
forgottenGameStore.updatePlayerPosition({ x: 13.5, z: -0.8 })
state = forgottenGameStore.getSnapshot()
assert(state.proximity.promptText === '[E] Examine — Admissions Registry Ledger', 'W02 prompt shows Examine')
assert(forgottenGameStore.interact() === true, 'Interact W02 succeeds')
state = forgottenGameStore.getSnapshot()

assert(state.examinedArtifactIds.length === 2, '2 artifacts must be marked')
assert(forgottenGameStore.isArtifactExamined('obj_w02_admissions_ledger') === true, 'W02 marked examined')
assert(forgottenGameStore.isArtifactExamined('obj_w03_optical_relay') === false, 'W03 still unexamined')
assert(state.justDiscoveredArtifactId === 'obj_w02_admissions_ledger', 'justDiscoveredArtifactId set to W02')
forgottenGameStore.closeInspection()

// Examine Artifact 03
forgottenGameStore.updatePlayerPosition({ x: -15.5, z: 0.0 })
state = forgottenGameStore.getSnapshot()
assert(state.proximity.promptText === '[E] Examine — Decoupled Optical Relay', 'W03 prompt shows Examine')
assert(forgottenGameStore.interact() === true, 'Interact W03 succeeds')
state = forgottenGameStore.getSnapshot()

assert(state.examinedArtifactIds.length === 3, 'All 3 artifacts must be marked')
assert(forgottenGameStore.isArtifactExamined('obj_w03_optical_relay') === true, 'W03 marked examined')
assert(state.justDiscoveredArtifactId === 'obj_w03_optical_relay', 'justDiscoveredArtifactId set to W03')
forgottenGameStore.closeInspection()

console.log('✓ Section 3 Passed: Individual examination isolation & prompt transitions verified.')

// ===========================================================================
// 4. Re-Examining an Artifact & No Integrity/Progression Side Effects
// ===========================================================================
console.log('--- 4. Re-Examining an Artifact & Progression Isolation ---')

const preRevisitRef = forgottenGameStore.getSnapshot().examinedArtifactIds
assert(forgottenGameStore.interact() === true, 'Re-examining W03 must be allowed')
state = forgottenGameStore.getSnapshot()

assert(state.examinedArtifactIds === preRevisitRef, 'Re-examining must not duplicate IDs or mutate array')
assert(state.examinedArtifactIds.length === 3, 'Count remains 3')
assert(state.justDiscoveredArtifactId === null, 'justDiscoveredArtifactId must be null on revisit')
assert(state.inspectingObject?.id === 'obj_w03_optical_relay', 'Revisit still opens full artifact content')

// Verify zero side effects on integrity, memories, or Game 11 progression
assert(state.memoryIntegrity === 0, 'Examination must NOT alter memoryIntegrity')
assert(state.currentStage === 'memory_01', 'Examination must NOT advance game stage')
assert(state.discoveredEvidenceIds.size === 0, 'Examination must NOT alter puzzle evidence state')
assert(state.isGameCompleted === false, 'Examination must NOT complete the game')
assert(state.ending === null, 'Examination must NOT trigger an ending')

forgottenGameStore.closeInspection()

console.log('✓ Section 4 Passed: Re-examination and progression isolation verified.')

// ===========================================================================
// 5. Reset & initFreshRun Clear Discovery State
// ===========================================================================
console.log('--- 5. Reset & initFreshRun Clear Discovery State ---')

// Open W03 so justDiscovered/inspecting state is active before reset
forgottenGameStore.updatePlayerPosition({ x: -15.5, z: 0.0 })
forgottenGameStore.interact()

forgottenGameStore.resetGame()
state = forgottenGameStore.getSnapshot()
assert(state.examinedArtifactIds.length === 0, 'resetGame() must clear examinedArtifactIds')
assert(state.justDiscoveredArtifactId === null, 'resetGame() must clear justDiscoveredArtifactId')
assert(state.inspectingObject === null, 'resetGame() must clear inspectingObject')
assert(forgottenGameStore.getExaminedArtifactCount() === 0, 'Count must be 0 after resetGame()')

// Examine W01 again, then call initFreshRun()
forgottenGameStore.updatePlayerPosition({ x: -15.0, z: 10.0 })
forgottenGameStore.interact()
assert(forgottenGameStore.getExaminedArtifactCount() === 1, 'W01 examined before initFreshRun')

forgottenGameStore.initFreshRun()
state = forgottenGameStore.getSnapshot()
assert(state.examinedArtifactIds.length === 0, 'initFreshRun() must clear examinedArtifactIds')
assert(state.justDiscoveredArtifactId === null, 'initFreshRun() must clear justDiscoveredArtifactId')
assert(state.inspectingObject === null, 'initFreshRun() must clear inspectingObject')

console.log('✓ Section 5 Passed: resetGame() and initFreshRun() cleanly clear discovery state.')

// ===========================================================================
// 6. Navigation & Area Detection Unchanged
// ===========================================================================
console.log('--- 6. Navigation & Area Detection Unchanged ---')

assert(getForgottenGameArea(0, 18.0) === 'hall_of_mirrors', 'Spawn stays in hall_of_mirrors')
assert(getForgottenGameArea(-15.0, 10.0) === 'wing_01_first_rule', 'W01 area detection unchanged')
assert(getForgottenGameArea(14.0, -0.8) === 'wing_02_forgotten_name', 'W02 area detection unchanged')
assert(getForgottenGameArea(-16.0, 0.0) === 'wing_03_command_verdict', 'W03 area detection unchanged')
assert(getForgottenGameArea(0, -16.0) === 'memory_core_chamber', 'Core chamber area detection unchanged')

unsubscribe()

console.log('======================================================================')
console.log('>>> [Game 10 Artifact Examination Test Suite] ALL TESTS PASSED! <<<')
console.log('======================================================================')
