/**
 * Game 10: THE FORGOTTEN GAME - Investigation Objects & Artifact Registry
 * Theme: Memory Manipulation, Psychological Horror, Distorted History.
 *
 * Defines the canonical interactable artifacts distributed across the memory facility wings.
 * Provides distance computation and nearest-interactable spatial query.
 */

import type { Game10InteractableObject } from '../game10Types'

// ---------------------------------------------------------------------------
// Canonical Investigation Artifacts (Step 2.4)
// ---------------------------------------------------------------------------

export const GAME10_INTERACTION_OBJECTS: readonly Game10InteractableObject[] = [
  {
    id: 'obj_w01_observation_log',
    name: 'Observation Log Terminal',
    areaId: 'wing_01_first_rule',
    worldPosition: [-16.0, 1.0, 10.0],
    interactionRadius: 2.2,
    isInteractable: true,
    title: 'OBSERVATION LOG // PROTOCOL 01',
    description:
      'An institutional CRT telemetry terminal anchored into the observation masonry, displaying corrupted Red Light chamber logs.',
    hint: 'Cross-reference the official protocol record with your own recollection.',
    artifactContent: {
      artifactType: 'terminal_log',
      recordId: 'REC-01-RLBS-884',
      observationTime: 'CYCLE 01 // 03:41:09 UTC',
      officialEvent:
        'SUBJECT FAILED CONTAINMENT RULE IN RED LIGHT CHAMBER. COMPLIANCE HALT RECORDED; SUBJECT TERMINATED ON SITE.',
      anomalousNote:
        'TELEMETRY AUDIT: BIOMETRIC HEARTBEAT SIGNAL REMAINED CONTINUOUS BEYOND MARKED TERMINATION TIMESTAMP. CHECKSUM MANUALLY OVERWRITTEN 14 MINUTES LATER.',
      discrepancyHint:
        'The official log claims you failed the first rule, yet your vital trace never stopped.',
    },
  },
  {
    id: 'obj_w02_admissions_ledger',
    name: 'Admissions Registry Ledger',
    areaId: 'wing_02_forgotten_name',
    worldPosition: [14.0, 1.0, -0.8],
    interactionRadius: 2.2,
    isInteractable: true,
    title: 'ADMISSIONS REGISTRY // PATIENT 02',
    description:
      'A cold-rolled steel hospital intake ledger from the Room of Names, with several identity lines forcefully redacted.',
    hint: 'Examine the margin corrections beneath the official intake stamp.',
    artifactContent: {
      artifactType: 'admissions_registry',
      registryNumber: 'WARD-02 // INTAKE #0094-B',
      admissionDetails: 'ROOM OF NAMES // EMERGENCY PSYCHIATRIC ISOLATION',
      nameField: 'SUBJECT DESIGNATION: [REDACTED]',
      redactedFields: [
        { label: 'PRIOR IDENTITY', value: '████████████', redacted: true },
        { label: 'ADMITTING PHYSICIAN', value: 'ARCHIVIST 04 (COUNTERSIGNED)' },
        { label: 'OFFICIAL STATUS', value: 'AMNESIC PATIENT — NO PRIOR CLEARANCE' },
      ],
      handwrittenCorrection:
        'Faint graphite scrawl in the margin: "He was not admitted as a patient. They struck his name from the register after he refused the ward."',
      discrepancyHint:
        'The ledger classifies you as an unnamed patient, contradicting the margin note.',
    },
  },
  {
    id: 'obj_w03_optical_relay',
    name: 'Decoupled Optical Relay',
    areaId: 'wing_03_command_verdict',
    worldPosition: [-16.0, 1.0, 0.0],
    interactionRadius: 2.2,
    isInteractable: true,
    title: 'COMMAND RELAY // VERDICT 09',
    description:
      'An industrial bunker optical trunk console containing a decoupled transmission buffer from the Control Room.',
    hint: 'Compare the archived verdict with the physical relay buffer state.',
    artifactContent: {
      artifactType: 'optical_relay',
      relayId: 'OPT-TRUNK-09-DELTA',
      sourceSector: 'GAME 09 // CONTROL ROOM // OVERSEER BUS',
      transmissionTimestamp: 'INDEX 09 // 23:58:44 UTC',
      commandText:
        'ARCHIVE CONVERGENCE LOG: SUBJECT SURRENDERED MASTER CORE AUTHORITY TO OVERSEER. FACILITY LOCKDOWN AFFIRMED.',
      statusLabel: 'DECOUPLED // BUFFER INTEGRITY UNVERIFIED',
      contradictionNote:
        'PHYSICAL FIBER SNAPSHOT SHOWS MANUAL OVERRIDE PULSE SENT PRIOR TO ARCHIVE LOCK. SOMEONE REWROTE THE VERDICT AFTER TRANSMISSION.',
    },
  },
  {
    id: 'obj_core_memory_matrix',
    name: 'Memory Core Judgment Terminal',
    areaId: 'memory_core_chamber',
    worldPosition: [0.0, 1.0, -16.0],
    interactionRadius: 3.4,
    isInteractable: true,
    title: 'MEMORY CORE // FINAL VERDICT',
    description:
      'The suspended cognitive prism hums above the central dais, awaiting final verdict authorization.',
  },
] as const

// ---------------------------------------------------------------------------
// Spatial Proximity Helper
// ---------------------------------------------------------------------------

export interface ProximityQueryResult {
  nearest: Game10InteractableObject | null
  distance: number
}

/**
 * Finds the nearest interactable object within its interaction radius from the player position.
 * Uses 2D horizontal distance (X, Z).
 */
export function findNearestInteractable(
  playerPos: { x: number; z: number },
  objects: readonly Game10InteractableObject[] = GAME10_INTERACTION_OBJECTS
): ProximityQueryResult {
  let nearest: Game10InteractableObject | null = null
  let minDistance = Infinity

  for (const obj of objects) {
    if (!obj.isInteractable) continue

    const dx = playerPos.x - obj.worldPosition[0]
    const dz = playerPos.z - obj.worldPosition[2]
    const dist = Math.sqrt(dx * dx + dz * dz)

    if (dist <= obj.interactionRadius && dist < minDistance) {
      minDistance = dist
      nearest = obj
    }
  }

  return {
    nearest,
    distance: minDistance === Infinity ? Infinity : minDistance,
  }
}
