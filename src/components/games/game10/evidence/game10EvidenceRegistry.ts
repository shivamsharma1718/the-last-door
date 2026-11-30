/**
 * Game 10: THE FORGOTTEN GAME - Exploration Evidence Journal Registry (Step 2.5)
 * Theme: Memory Manipulation, Psychological Horror, Distorted History.
 *
 * Defines canonical exploration evidence entries mapped 1:1 from wing artifacts.
 * Kept strictly separate from Step 1 sequential puzzle evidence (discoveredEvidenceIds)
 * and Step 2.4 artifact examination history (examinedArtifactIds).
 */

import type {
  Game10AreaId,
  Game10JournalEvidenceEntry,
  Game10JournalEvidenceId,
} from '../game10Types'

// ---------------------------------------------------------------------------
// 1. Canonical Exploration Evidence Entries
// ---------------------------------------------------------------------------

export const CANONICAL_JOURNAL_EVIDENCE: readonly Game10JournalEvidenceEntry[] = [
  {
    id: 'ev_journal_w01_protocol_telemetry',
    wingId: 'wing_01_first_rule',
    wingLabel: 'WING 01 — THE FIRST RULE',
    sourceArtifactId: 'obj_w01_observation_log',
    linkedMemoryId: 'mem_01_first_game',
    title: 'Continuous Biometric Trace',
    recordTag: 'TELEMETRY CONTRADICTION',
    description:
      'Protocol 01 logs declare your termination in the Red Light chamber, yet the underlying biometric channel recorded an unbroken heartbeat and a manual checksum overwrite 14 minutes later.',
  },
  {
    id: 'ev_journal_w02_admissions_erasure',
    wingId: 'wing_02_forgotten_name',
    wingLabel: 'WING 02 — THE FORGOTTEN NAME',
    sourceArtifactId: 'obj_w02_admissions_ledger',
    linkedMemoryId: 'mem_02_identity',
    title: 'Altered Intake Margin Note',
    recordTag: 'IDENTITY REDACTION',
    description:
      'The Ward 02 admissions ledger classifies you as an unnamed amnesic patient, but a faded graphite note in the margin insists your name was struck from the register after you refused the ward.',
  },
  {
    id: 'ev_journal_w03_relay_override',
    wingId: 'wing_03_command_verdict',
    wingLabel: 'WING 03 — THE COMMAND VERDICT',
    sourceArtifactId: 'obj_w03_optical_relay',
    linkedMemoryId: 'mem_03_control_room',
    title: 'Decoupled Trunk Pulse Snapshot',
    recordTag: 'OPTICAL BUS OVERRIDE',
    description:
      'The archived Control Room verdict claims you surrendered authority to the Overseer, yet the decoupled optical buffer preserved a physical manual-override pulse sent prior to archive lock.',
  },
] as const

// ---------------------------------------------------------------------------
// 2. Artifact-to-Evidence Mapping
// ---------------------------------------------------------------------------

export const ARTIFACT_EVIDENCE_MAP: Readonly<Record<string, Game10JournalEvidenceId>> = {
  obj_w01_observation_log: 'ev_journal_w01_protocol_telemetry',
  obj_w02_admissions_ledger: 'ev_journal_w02_admissions_erasure',
  obj_w03_optical_relay: 'ev_journal_w03_relay_override',
}

// ---------------------------------------------------------------------------
// 3. Registry Lookup Helpers
// ---------------------------------------------------------------------------

export function getJournalEvidenceById(
  id: Game10JournalEvidenceId
): Game10JournalEvidenceEntry | undefined {
  return CANONICAL_JOURNAL_EVIDENCE.find((entry) => entry.id === id)
}

export function getEvidenceIdForArtifact(
  artifactId: string
): Game10JournalEvidenceId | undefined {
  return ARTIFACT_EVIDENCE_MAP[artifactId]
}

export function getJournalEvidenceForWing(
  wingId: Game10AreaId
): readonly Game10JournalEvidenceEntry[] {
  return CANONICAL_JOURNAL_EVIDENCE.filter((entry) => entry.wingId === wingId)
}
