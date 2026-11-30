/**
 * Game 10: THE FORGOTTEN GAME - Memory Evidence & Journal Tests (Step 2.5)
 * Validates:
 * 1. Initial run starts with 0 collected evidence and journal closed
 * 2. Proximity alone does NOT discover evidence
 * 3. Genuine artifact examination (interact) discovers mapped wing evidence
 * 4. Immutable array updates, subscriber notifications, and no duplicates on revisit
 * 5. Separation between examinedArtifactIds, collectedEvidenceIds, and Step 1 discoveredEvidenceIds
 * 6. Journal open/close/toggle gating (cannot open while inspecting; interact blocked while journal open)
 * 7. Dynamic registry count and per-wing queries
 * 8. Reset, initFreshRun, and setActive(false) unmount cleanup
 * 9. Zero side effects on memoryIntegrity, stage progression, or Game 11 unlock
 */

import { forgottenGameStore } from './forgottenGameStore'
import {
  CANONICAL_JOURNAL_EVIDENCE,
  getEvidenceIdForArtifact,
  getJournalEvidenceById,
  getJournalEvidenceForWing,
} from './evidence/game10EvidenceRegistry'

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`[Assertion Failed]: ${message}`)
  }
}

console.log('>>> [Game 10 Evidence & Journal Test Suite] Starting execution...')

// ===========================================================================
// 1. Registry Integrity & Dynamic Counts
// ===========================================================================
console.log('--- 1. Registry Integrity & Dynamic Counts ---')

assert(CANONICAL_JOURNAL_EVIDENCE.length === 3, 'Registry defines 3 wing evidence entries')
assert(
  getEvidenceIdForArtifact('obj_w01_observation_log') === 'ev_journal_w01_protocol_telemetry',
  'Wing 01 artifact maps to protocol telemetry evidence'
)
assert(
  getEvidenceIdForArtifact('obj_w02_admissions_ledger') === 'ev_journal_w02_admissions_erasure',
  'Wing 02 artifact maps to admissions erasure evidence'
)
assert(
  getEvidenceIdForArtifact('obj_w03_optical_relay') === 'ev_journal_w03_relay_override',
  'Wing 03 artifact maps to relay override evidence'
)
assert(getJournalEvidenceForWing('wing_01_first_rule').length === 1, 'Wing 01 has 1 evidence entry')
assert(getJournalEvidenceForWing('wing_02_forgotten_name').length === 1, 'Wing 02 has 1 evidence entry')
assert(getJournalEvidenceForWing('wing_03_command_verdict').length === 1, 'Wing 03 has 1 evidence entry')

console.log('✓ Section 1 Passed: Registry and wing mappings verified.')

// ===========================================================================
// 2. Initial Run State & Proximity Non-Discovery
// ===========================================================================
console.log('--- 2. Initial Run State & Proximity Non-Discovery ---')

forgottenGameStore.initFreshRun()
let state = forgottenGameStore.getSnapshot()

assert(state.collectedEvidenceIds.length === 0, 'Initial run has 0 collected evidence')
assert(forgottenGameStore.getCollectedEvidenceCount() === 0, 'Count helper returns 0')
assert(state.justDiscoveredEvidenceId === null, 'Initial justDiscoveredEvidenceId is null')
assert(state.isJournalOpen === false, 'Journal starts closed')

// Move into proximity of Wing 01 artifact WITHOUT interacting
forgottenGameStore.updatePlayerPosition({ x: -15.0, z: 10.0 })
state = forgottenGameStore.getSnapshot()

assert(state.proximity.targetId === 'obj_w01_observation_log', 'Proximity target detected')
assert(state.collectedEvidenceIds.length === 0, 'Proximity alone MUST NOT discover evidence')
assert(state.examinedArtifactIds.length === 0, 'Proximity alone MUST NOT mark artifact examined')
assert(state.justDiscoveredEvidenceId === null, 'Proximity alone MUST NOT trigger discovery feedback')

console.log('✓ Section 2 Passed: Proximity alone does not discover evidence.')

// ===========================================================================
// 3. Genuine Examination Discovery, Immutability & Separation
// ===========================================================================
console.log('--- 3. Genuine Examination Discovery, Immutability & Separation ---')

let notifyCount = 0
const unsubscribe = forgottenGameStore.subscribe(() => {
  notifyCount++
})

const initialEvidenceRef = state.collectedEvidenceIds
const prevNotify = notifyCount

// Actually examine Wing 01 artifact
assert(forgottenGameStore.interact() === true, 'interact() succeeds on Wing 01 artifact')
state = forgottenGameStore.getSnapshot()

assert(notifyCount > prevNotify, 'Subscribers notified on evidence discovery')
assert(state.collectedEvidenceIds !== initialEvidenceRef, 'collectedEvidenceIds creates new immutable reference')
assert(state.collectedEvidenceIds.length === 1, '1 evidence entry collected')
assert(
  forgottenGameStore.isJournalEvidenceCollected('ev_journal_w01_protocol_telemetry') === true,
  'Wing 01 evidence marked collected'
)
assert(
  state.justDiscoveredEvidenceId === 'ev_journal_w01_protocol_telemetry',
  'justDiscoveredEvidenceId set on first examination'
)

// Separation check: Step 1 puzzle evidence (discoveredEvidenceIds) must remain untouched
assert(state.discoveredEvidenceIds.size === 0, 'Step 1 discoveredEvidenceIds remains untouched')
assert(state.examinedArtifactIds.length === 1, 'examinedArtifactIds tracks artifact separately')
assert(state.examinedArtifactIds[0] === 'obj_w01_observation_log', 'Artifact ID stored in examinedArtifactIds')
assert(
  state.collectedEvidenceIds[0] === 'ev_journal_w01_protocol_telemetry',
  'Evidence ID stored in collectedEvidenceIds'
)

// Journal CANNOT open while inspecting an artifact
assert(forgottenGameStore.openJournal() === false, 'openJournal() blocked while inspecting')
assert(forgottenGameStore.toggleJournal() === false, 'toggleJournal() blocked while inspecting')
assert(forgottenGameStore.getSnapshot().isJournalOpen === false, 'isJournalOpen stays false')

// Close inspection: clears transient feedback, preserves collected evidence
assert(forgottenGameStore.closeInspection() === true, 'closeInspection() succeeds')
state = forgottenGameStore.getSnapshot()
assert(state.justDiscoveredEvidenceId === null, 'justDiscoveredEvidenceId clears on close')
assert(state.justDiscoveredArtifactId === null, 'justDiscoveredArtifactId clears on close')
assert(state.collectedEvidenceIds.length === 1, 'Collected evidence persists after close')

// Revisit Wing 01 artifact: no duplicates, no discovery re-trigger
const preRevisitEvidenceRef = state.collectedEvidenceIds
assert(forgottenGameStore.interact() === true, 'Revisit interact() succeeds')
state = forgottenGameStore.getSnapshot()
assert(state.collectedEvidenceIds === preRevisitEvidenceRef, 'Revisit does not mutate or duplicate collectedEvidenceIds')
assert(state.collectedEvidenceIds.length === 1, 'Count remains 1 on revisit')
assert(state.justDiscoveredEvidenceId === null, 'Revisit does not re-trigger justDiscoveredEvidenceId')
forgottenGameStore.closeInspection()

console.log('✓ Section 3 Passed: Genuine examination discovery, immutability, and separation verified.')

// ===========================================================================
// 4. Non-Linear Wing Collection & Per-Wing Queries
// ===========================================================================
console.log('--- 4. Non-Linear Wing Collection & Per-Wing Queries ---')

// Collect Wing 03 before Wing 02 (non-linear exploration)
forgottenGameStore.updatePlayerPosition({ x: -15.5, z: 0.0 })
assert(forgottenGameStore.interact() === true, 'Examine Wing 03 relay')
assert(
  forgottenGameStore.getSnapshot().justDiscoveredEvidenceId === 'ev_journal_w03_relay_override',
  'Wing 03 evidence discovered'
)
forgottenGameStore.closeInspection()

assert(forgottenGameStore.getCollectedEvidenceByWing('wing_01_first_rule').length === 1, 'Wing 01 has 1 collected')
assert(forgottenGameStore.getCollectedEvidenceByWing('wing_02_forgotten_name').length === 0, 'Wing 02 has 0 collected')
assert(forgottenGameStore.getCollectedEvidenceByWing('wing_03_command_verdict').length === 1, 'Wing 03 has 1 collected')

// Examine Wing 02
forgottenGameStore.updatePlayerPosition({ x: 13.5, z: -0.8 })
assert(forgottenGameStore.interact() === true, 'Examine Wing 02 ledger')
forgottenGameStore.closeInspection()

state = forgottenGameStore.getSnapshot()
assert(state.collectedEvidenceIds.length === CANONICAL_JOURNAL_EVIDENCE.length, 'All 3 evidence entries collected')
assert(forgottenGameStore.getCollectedEvidenceByWing('wing_02_forgotten_name').length === 1, 'Wing 02 has 1 collected')

// Verify Step 1 integrity/progression remained completely unaffected
assert(state.memoryIntegrity === 0, 'memoryIntegrity remains 0')
assert(state.currentStage === 'memory_01', 'currentStage remains memory_01')
assert(state.discoveredEvidenceIds.size === 0, 'Step 1 discoveredEvidenceIds remains empty')
assert(state.isGameCompleted === false, 'Game not completed')

console.log('✓ Section 4 Passed: Non-linear wing collection and isolation verified.')

// ===========================================================================
// 5. Journal Open/Close/Toggle & Interaction Gating
// ===========================================================================
console.log('--- 5. Journal Open/Close/Toggle & Interaction Gating ---')

// Open journal while exploring
assert(forgottenGameStore.openJournal() === true, 'openJournal() succeeds while exploring')
assert(forgottenGameStore.getSnapshot().isJournalOpen === true, 'isJournalOpen becomes true')

// Opening again is a no-op returning false
assert(forgottenGameStore.openJournal() === false, 'Duplicate openJournal() returns false')

// Artifact interaction (KeyE flow) MUST be blocked while journal is open
forgottenGameStore.updatePlayerPosition({ x: -15.0, z: 10.0 })
assert(forgottenGameStore.interact() === false, 'interact() blocked while journal is open')
assert(forgottenGameStore.getSnapshot().interactionStatus === 'exploring', 'interactionStatus stays exploring')

// Toggle closes journal cleanly
assert(forgottenGameStore.toggleJournal() === true, 'toggleJournal() closes open journal')
assert(forgottenGameStore.getSnapshot().isJournalOpen === false, 'isJournalOpen becomes false')
assert(forgottenGameStore.closeJournal() === false, 'closeJournal() when already closed returns false')

// Repeated toggle cycles stay consistent
assert(forgottenGameStore.toggleJournal() === true, 'Toggle open')
assert(forgottenGameStore.getSnapshot().isJournalOpen === true, 'Open after toggle')
assert(forgottenGameStore.toggleJournal() === true, 'Toggle close')
assert(forgottenGameStore.getSnapshot().isJournalOpen === false, 'Closed after toggle')

// Verify registry lookup returns valid entry for collected ID
const w01Entry = getJournalEvidenceById('ev_journal_w01_protocol_telemetry')
assert(w01Entry !== undefined && w01Entry.title.length > 0, 'Collected entry resolves cleanly')

console.log('✓ Section 5 Passed: Journal gating and toggle consistency verified.')

// ===========================================================================
// 6. Reset, initFreshRun & Unmount Cleanup
// ===========================================================================
console.log('--- 6. Reset, initFreshRun & Unmount Cleanup ---')

forgottenGameStore.openJournal()
assert(forgottenGameStore.getSnapshot().isJournalOpen === true, 'Journal open before reset')

forgottenGameStore.resetGame()
state = forgottenGameStore.getSnapshot()
assert(state.isJournalOpen === false, 'resetGame() closes journal')
assert(state.collectedEvidenceIds.length === 0, 'resetGame() clears collectedEvidenceIds')
assert(state.justDiscoveredEvidenceId === null, 'resetGame() clears justDiscoveredEvidenceId')
assert(state.examinedArtifactIds.length === 0, 'resetGame() clears examinedArtifactIds')

// Re-collect one item then test initFreshRun()
forgottenGameStore.updatePlayerPosition({ x: -15.0, z: 10.0 })
forgottenGameStore.interact()
assert(forgottenGameStore.getCollectedEvidenceCount() === 1, '1 evidence before initFreshRun')

forgottenGameStore.initFreshRun()
state = forgottenGameStore.getSnapshot()
assert(state.collectedEvidenceIds.length === 0, 'initFreshRun() clears collectedEvidenceIds')
assert(state.justDiscoveredEvidenceId === null, 'initFreshRun() clears justDiscoveredEvidenceId')
assert(state.isJournalOpen === false, 'initFreshRun() closes journal')
assert(state.interactionStatus === 'exploring', 'initFreshRun() restores exploring')

// Test unmount cleanup via setActive(false)
forgottenGameStore.openJournal()
assert(forgottenGameStore.getSnapshot().isJournalOpen === true, 'Journal open before unmount')
forgottenGameStore.setActive(false)
state = forgottenGameStore.getSnapshot()
assert(state.isActive === false, 'setActive(false) deactivates store')
assert(state.isJournalOpen === false, 'setActive(false) closes journal on unmount')
assert(state.interactionStatus === 'exploring', 'setActive(false) resets interactionStatus')

unsubscribe()

console.log('======================================================================')
console.log('>>> [Game 10 Evidence & Journal Test Suite] ALL TESTS PASSED! <<<')
console.log('======================================================================')
