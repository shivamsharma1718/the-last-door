/**
 * Game 10: THE FORGOTTEN GAME - Forensic Reconstruction Registry & Pure Validator (Step 2.6)
 * Theme: Memory Manipulation, Psychological Horror, Distorted History.
 *
 * Implements chronological event reconstruction, causal pivot evaluation, and neutral
 * model synthesis grounded in Game 01, Game 02, and Game 09 lore.
 * Pure, deterministic validation decoupled from UI rendering and Step 1 puzzle logic.
 */

import type {
  Game10CausalPivotId,
  Game10JournalEvidenceId,
  Game10ReconstructionFeedback,
  Game10TheoryId,
  Game10TimelinePlacements,
  Game10TimelineSlotId,
} from '../game10Types'
import { CANONICAL_JOURNAL_EVIDENCE } from '../evidence/game10EvidenceRegistry'

// ---------------------------------------------------------------------------
// 1. Chronological Timeline Slots (Unlabeled to Prevent Wing-Number Matching)
// ---------------------------------------------------------------------------

export interface TimelineSlotDefinition {
  id: Game10TimelineSlotId
  label: string
  sublabel: string
}

export const CANONICAL_TIMELINE_SLOTS: readonly TimelineSlotDefinition[] = [
  {
    id: 'slot_1_earliest',
    label: 'STAGE I',
    sublabel: 'INITIAL INCIDENT (EARLIEST)',
  },
  {
    id: 'slot_2_intermediate',
    label: 'STAGE II',
    sublabel: 'ESCALATION & STATUS CHANGE (INTERMEDIATE)',
  },
  {
    id: 'slot_3_terminal',
    label: 'STAGE III',
    sublabel: 'TERMINAL PHASE (LATEST)',
  },
] as const

const EXPECTED_TIMELINE_ORDER: Readonly<Record<Game10TimelineSlotId, Game10JournalEvidenceId>> = {
  slot_1_earliest: 'ev_journal_w01_protocol_telemetry',
  slot_2_intermediate: 'ev_journal_w02_admissions_erasure',
  slot_3_terminal: 'ev_journal_w03_relay_override',
}

// ---------------------------------------------------------------------------
// 2. Causal Pivot Options
// ---------------------------------------------------------------------------

export interface CausalPivotDefinition {
  id: Game10CausalPivotId
  label: string
  description: string
}

export const CANONICAL_CAUSAL_PIVOTS: readonly CausalPivotDefinition[] = [
  {
    id: 'causal_early_sensor_skew',
    label: 'PRIMARY PIVOT A',
    description:
      'An early sensor calibration error propagated forward, corrupting downstream intake and relay logs.',
  },
  {
    id: 'causal_survival_enabled_defiance',
    label: 'PRIMARY PIVOT B',
    description:
      'Surviving the initial containment rule enabled subsequent ward refusal and the final physical core override.',
  },
  {
    id: 'causal_assimilation_first',
    label: 'PRIMARY PIVOT C',
    description:
      'Final-phase integration occurred first, generating retrospective anomalies across earlier facility records.',
  },
] as const

const EXPECTED_CAUSAL_PIVOT: Game10CausalPivotId = 'causal_survival_enabled_defiance'

// ---------------------------------------------------------------------------
// 3. Neutral Interpretation Models
// ---------------------------------------------------------------------------

export interface ReconstructionTheoryDefinition {
  id: Game10TheoryId
  title: string
  summary: string
}

export const CANONICAL_RECONSTRUCTION_THEORIES: readonly ReconstructionTheoryDefinition[] = [
  {
    id: 'theory_sensor_drift',
    title: 'Model A: Cascading Telemetry Desynchronization',
    summary:
      'Clock skew and buffer corruption during lockdown caused facility systems to misreport subject status across consecutive sectors.',
  },
  {
    id: 'theory_archival_revision',
    title: 'Model B: Coordinated Archival Revision',
    summary:
      'Official records across consecutive phases were altered after the events occurred to replace an uncooperative outcome with a compliant history.',
  },
  {
    id: 'theory_cognitive_artifact',
    title: 'Model C: Post-Integration Memory Artifact',
    summary:
      'Contradictory entries reflect residual cognitive noise produced after subject assimilation, rather than physical events outside the archive.',
  },
] as const

const EXPECTED_THEORY: Game10TheoryId = 'theory_archival_revision'

// ---------------------------------------------------------------------------
// 4. Pure Non-Spoiling Reconstruction Validator
// ---------------------------------------------------------------------------

export function validateReconstruction(
  placements: Game10TimelinePlacements,
  selectedCausalPivotId: Game10CausalPivotId | null,
  selectedTheoryId: Game10TheoryId | null,
  collectedEvidenceIds: readonly Game10JournalEvidenceId[]
): Game10ReconstructionFeedback {
  const requiredEvidenceCount = CANONICAL_JOURNAL_EVIDENCE.length
  const hasAllEvidence = collectedEvidenceIds.length >= requiredEvidenceCount

  const slot1 = placements.slot_1_earliest
  const slot2 = placements.slot_2_intermediate
  const slot3 = placements.slot_3_terminal

  const allSlotsFilled =
    slot1 !== undefined &&
    slot2 !== undefined &&
    slot3 !== undefined &&
    collectedEvidenceIds.includes(slot1) &&
    collectedEvidenceIds.includes(slot2) &&
    collectedEvidenceIds.includes(slot3)

  if (!hasAllEvidence || !allSlotsFilled || !selectedCausalPivotId || !selectedTheoryId) {
    return {
      status: 'invalid',
      reason: 'incomplete',
      isValid: false,
      headline: 'RECONSTRUCTION INCOMPLETE',
      detail:
        'RECONSTRUCTION INCOMPLETE: COLLECT AND PLACE ALL REQUIRED RECORDS, CAUSAL PIVOT, AND MODEL.',
    }
  }

  const isTimelineExact =
    slot1 === EXPECTED_TIMELINE_ORDER.slot_1_earliest &&
    slot2 === EXPECTED_TIMELINE_ORDER.slot_2_intermediate &&
    slot3 === EXPECTED_TIMELINE_ORDER.slot_3_terminal

  const isCausalExact = selectedCausalPivotId === EXPECTED_CAUSAL_PIVOT

  if (!isTimelineExact || !isCausalExact) {
    return {
      status: 'invalid',
      reason: 'inconsistent_sequence',
      isValid: false,
      headline: 'CORRELATION FAULT',
      detail:
        'RECONSTRUCTION INCONSISTENT: THE TIMELINE ORDER OR CAUSAL LINK CONFLICTS WITH THE RECORDED FACTS.',
    }
  }

  if (selectedTheoryId !== EXPECTED_THEORY) {
    return {
      status: 'invalid',
      reason: 'unsupported_model',
      isValid: false,
      headline: 'INTERPRETATION UNSUPPORTED',
      detail:
        'SEQUENCE COHERENT, INTERPRETATION UNSUPPORTED: YOUR SELECTED MODEL DOES NOT ACCOUNT FOR THE RECONSTRUCTED EVENTS.',
    }
  }

  return {
    status: 'validated',
    reason: 'validated',
    isValid: true,
    headline: 'RECONSTRUCTION VALIDATED',
    detail:
      'RECONSTRUCTION VALIDATED: TIMELINE, CAUSAL CHAIN, AND MODEL ARE CONSISTENT WITH RECOVERED RECORDS.',
  }
}
