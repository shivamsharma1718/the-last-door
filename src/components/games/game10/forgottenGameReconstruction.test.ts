/**
 * Game 10: THE FORGOTTEN GAME - Evidence Reconstruction & Validation Tests (Step 2.6)
 * Validates:
 * 1. Pure chronological + causal + neutral model validation logic
 * 2. Missing evidence & uncollected assignment rejection (zero auto-grants)
 * 3. Duplicate slot assignment prevention
 * 4. Non-spoiling diagnostic feedback & unlimited fair retries
 * 5. Draft persistence across close/reopen
 * 6. Modal mutual exclusion & gating (inspecting vs journal vs reconstruction)
 * 7. Reset, initFreshRun, and setActive(false) unmount cleanup
 * 8. Step 1 puzzle evidence, memoryIntegrity, and Game 11 progression untouched
 */

import { forgottenGameStore } from './forgottenGameStore'
import { validateReconstruction } from './reconstruction/game10ReconstructionRegistry'
import type { Game10JournalEvidenceId } from './game10Types'

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`[Assertion Failed]: ${message}`)
  }
}

console.log('>>> [Game 10 Reconstruction & Validation Test Suite] Starting execution...')

const ALL_EVIDENCE: readonly Game10JournalEvidenceId[] = [
  'ev_journal_w01_protocol_telemetry',
  'ev_journal_w02_admissions_erasure',
  'ev_journal_w03_relay_override',
]

// ===========================================================================
// 1. Pure Validation Logic (Incomplete, Sequence, Causal, Model, Validated)
// ===========================================================================
console.log('--- 1. Pure Validation Logic ---')

// Missing evidence even with correct placements/choices
const missingEv = validateReconstruction(
  {
    slot_1_earliest: 'ev_journal_w01_protocol_telemetry',
    slot_2_intermediate: 'ev_journal_w02_admissions_erasure',
    slot_3_terminal: 'ev_journal_w03_relay_override',
  },
  'causal_survival_enabled_defiance',
  'theory_archival_revision',
  ['ev_journal_w01_protocol_telemetry', 'ev_journal_w02_admissions_erasure']
)
assert(missingEv.isValid === false && missingEv.reason === 'incomplete', 'Missing evidence returns incomplete')

// Wrong chronological order
const wrongOrder = validateReconstruction(
  {
    slot_1_earliest: 'ev_journal_w02_admissions_erasure',
    slot_2_intermediate: 'ev_journal_w01_protocol_telemetry',
    slot_3_terminal: 'ev_journal_w03_relay_override',
  },
  'causal_survival_enabled_defiance',
  'theory_archival_revision',
  ALL_EVIDENCE
)
assert(wrongOrder.isValid === false && wrongOrder.reason === 'inconsistent_sequence', 'Wrong timeline returns inconsistent_sequence')
assert(!wrongOrder.detail.includes('Continuous Biometric'), 'Feedback must not spoil evidence names')

// Right order, wrong causal pivot
const wrongCausal = validateReconstruction(
  {
    slot_1_earliest: 'ev_journal_w01_protocol_telemetry',
    slot_2_intermediate: 'ev_journal_w02_admissions_erasure',
    slot_3_terminal: 'ev_journal_w03_relay_override',
  },
  'causal_assimilation_first',
  'theory_archival_revision',
  ALL_EVIDENCE
)
assert(wrongCausal.isValid === false && wrongCausal.reason === 'inconsistent_sequence', 'Wrong causal pivot returns inconsistent_sequence')

// Right order + right causal pivot + wrong neutral model
const wrongModel = validateReconstruction(
  {
    slot_1_earliest: 'ev_journal_w01_protocol_telemetry',
    slot_2_intermediate: 'ev_journal_w02_admissions_erasure',
    slot_3_terminal: 'ev_journal_w03_relay_override',
  },
  'causal_survival_enabled_defiance',
  'theory_sensor_drift',
  ALL_EVIDENCE
)
assert(wrongModel.isValid === false && wrongModel.reason === 'unsupported_model', 'Wrong theory returns unsupported_model')

// Exact valid reconstruction
const validResult = validateReconstruction(
  {
    slot_1_earliest: 'ev_journal_w01_protocol_telemetry',
    slot_2_intermediate: 'ev_journal_w02_admissions_erasure',
    slot_3_terminal: 'ev_journal_w03_relay_override',
  },
  'causal_survival_enabled_defiance',
  'theory_archival_revision',
  ALL_EVIDENCE
)
assert(validResult.isValid === true && validResult.reason === 'validated', 'Valid reconstruction passes')

console.log('✓ Section 1 Passed: Pure validation logic verified.')

// ===========================================================================
// 2. Store Eligibility & Duplicate Prevention
// ===========================================================================
console.log('--- 2. Store Eligibility & Duplicate Prevention ---')

forgottenGameStore.initFreshRun()

// Cannot place uncollected evidence
assert(
  forgottenGameStore.placeEvidenceInSlot('slot_1_earliest', 'ev_journal_w01_protocol_telemetry') === false,
  'Uncollected evidence placement rejected'
)

// Collect only Wing 01 evidence via genuine artifact examination
forgottenGameStore.updatePlayerPosition({ x: -15.0, z: 10.0 })
assert(forgottenGameStore.interact() === true, 'Examine Wing 01')

// Cannot open reconstruction while inspecting an artifact
assert(forgottenGameStore.openReconstruction() === false, 'openReconstruction blocked while inspecting')
forgottenGameStore.closeInspection()

// Open reconstruction and test duplicate slot prevention
assert(forgottenGameStore.openReconstruction() === true, 'openReconstruction succeeds while exploring')
assert(
  forgottenGameStore.placeEvidenceInSlot('slot_1_earliest', 'ev_journal_w01_protocol_telemetry') === true,
  'Place collected Wing 01 evidence in slot 1'
)
assert(
  forgottenGameStore.placeEvidenceInSlot('slot_2_intermediate', 'ev_journal_w01_protocol_telemetry') === true,
  'Move Wing 01 evidence to slot 2'
)
let state = forgottenGameStore.getSnapshot()
assert(state.timelinePlacements.slot_1_earliest === undefined, 'Moving evidence clears previous slot')
assert(
  state.timelinePlacements.slot_2_intermediate === 'ev_journal_w01_protocol_telemetry',
  'Evidence placed in new slot without duplication'
)

// Cannot interact or open journal while reconstruction is open
assert(forgottenGameStore.openJournal() === false, 'openJournal blocked while reconstruction open')
assert(forgottenGameStore.interact() === false, 'interact blocked while reconstruction open')

// Close reconstruction preserves draft
assert(forgottenGameStore.closeReconstruction() === true, 'closeReconstruction succeeds')
state = forgottenGameStore.getSnapshot()
assert(state.isReconstructionOpen === false, 'Reconstruction closed')
assert(
  state.timelinePlacements.slot_2_intermediate === 'ev_journal_w01_protocol_telemetry',
  'Draft placement preserved after close'
)

console.log('✓ Section 2 Passed: Eligibility, duplicate prevention, and mutual exclusion verified.')

// ===========================================================================
// 3. Unlimited Retries, Fairness & Validation Flow
// ===========================================================================
console.log('--- 3. Unlimited Retries, Fairness & Validation Flow ---')

// Collect remaining two evidence entries
forgottenGameStore.updatePlayerPosition({ x: 13.5, z: -0.8 })
forgottenGameStore.interact()
forgottenGameStore.closeInspection()

forgottenGameStore.updatePlayerPosition({ x: -15.5, z: 0.0 })
forgottenGameStore.interact()
forgottenGameStore.closeInspection()

// Open journal first, then transition cleanly to reconstruction
assert(forgottenGameStore.openJournal() === true, 'Open journal')
assert(forgottenGameStore.openReconstruction() === true, 'Transition from journal to reconstruction')
state = forgottenGameStore.getSnapshot()
assert(state.isJournalOpen === false && state.isReconstructionOpen === true, 'Journal closes when reconstruction opens')

// Incorrect attempt 1 (wrong order)
forgottenGameStore.placeEvidenceInSlot('slot_1_earliest', 'ev_journal_w03_relay_override')
forgottenGameStore.placeEvidenceInSlot('slot_2_intermediate', 'ev_journal_w02_admissions_erasure')
forgottenGameStore.placeEvidenceInSlot('slot_3_terminal', 'ev_journal_w01_protocol_telemetry')
forgottenGameStore.selectCausalPivot('causal_survival_enabled_defiance')
forgottenGameStore.selectReconstructionTheory('theory_archival_revision')

const fail1 = forgottenGameStore.submitReconstruction()
assert(fail1.isValid === false && fail1.reason === 'inconsistent_sequence', 'Attempt 1 fails fairly')
state = forgottenGameStore.getSnapshot()
assert(state.reconstructionAttempts === 1, 'Attempts incremented to 1')
assert(state.memoryIntegrity === 0, 'No integrity penalty')
assert(state.collectedEvidenceIds.length === 3, 'No evidence lost')

// Correct the sequence and submit valid reconstruction
forgottenGameStore.placeEvidenceInSlot('slot_1_earliest', 'ev_journal_w01_protocol_telemetry')
forgottenGameStore.placeEvidenceInSlot('slot_2_intermediate', 'ev_journal_w02_admissions_erasure')
forgottenGameStore.placeEvidenceInSlot('slot_3_terminal', 'ev_journal_w03_relay_override')

const passResult = forgottenGameStore.submitReconstruction()
assert(passResult.isValid === true && passResult.reason === 'validated', 'Corrected submission validates')
state = forgottenGameStore.getSnapshot()
assert(state.reconstructionStatus === 'validated', 'Status becomes validated')
assert(state.reconstructionAttempts === 2, 'Attempts incremented to 2')

// Step 1 progression remains completely untouched
assert(state.discoveredEvidenceIds.size === 0, 'Step 1 discoveredEvidenceIds untouched')
assert(state.currentStage === 'memory_01', 'Step 1 stage untouched')
assert(state.isGameCompleted === false, 'Game not completed')
assert(state.ending === null, 'No ending triggered')

console.log('✓ Section 3 Passed: Retries, fairness, and Step 1 isolation verified.')

// ===========================================================================
// 4. Reset, initFreshRun & Unmount Cleanup
// ===========================================================================
console.log('--- 4. Reset, initFreshRun & Unmount Cleanup ---')

forgottenGameStore.resetGame()
state = forgottenGameStore.getSnapshot()
assert(state.isReconstructionOpen === false, 'resetGame closes reconstruction')
assert(Object.keys(state.timelinePlacements).length === 0, 'resetGame clears placements')
assert(state.selectedCausalPivotId === null, 'resetGame clears causal pivot')
assert(state.selectedTheoryId === null, 'resetGame clears theory')
assert(state.reconstructionStatus === 'idle', 'resetGame resets status')
assert(state.reconstructionFeedback === null, 'resetGame clears feedback')
assert(state.reconstructionAttempts === 0, 'resetGame resets attempts')

forgottenGameStore.openReconstruction()
assert(forgottenGameStore.getSnapshot().isReconstructionOpen === true, 'Reconstruction open before initFreshRun')
forgottenGameStore.initFreshRun()
assert(forgottenGameStore.getSnapshot().isReconstructionOpen === false, 'initFreshRun closes reconstruction')

forgottenGameStore.openReconstruction()
forgottenGameStore.setActive(false)
assert(forgottenGameStore.getSnapshot().isReconstructionOpen === false, 'setActive(false) closes reconstruction on unmount')

console.log('======================================================================')
console.log('>>> [Game 10 Reconstruction & Validation Test Suite] ALL TESTS PASSED! <<<')
console.log('======================================================================')
