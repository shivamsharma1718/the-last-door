/**
 * Game 11: THE LAST DOOR - Player Interaction, Calibration & Acoustic Ping Queue Tests (Step 5)
 */

import {
  CALIBRATION_PING_RADIUS,
  EMERGENCY_RECHARGE_POS,
  LURE_INITIAL_CHARGES,
  type AnchorId,
  type Point2D,
} from './game11Types'
import { CANONICAL_ANCHORS, getAnchorDefinition } from './game11Logic'
import { createInitialEchoRuntimeState, stepEchoAI } from './echoAI'
import { theLastDoorStore } from './theLastDoorStore'

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`[Assertion Failed]: ${message}`)
  }
}

function alignAnchorNodes(id: AnchorId) {
  const def = getAnchorDefinition(id)!
  for (let idx = 0 as 0 | 1 | 2; idx < 3; idx = (idx + 1) as 0 | 1 | 2) {
    while (
      theLastDoorStore.getSnapshot().anchors[id].currentPolarity[idx] !==
      def.targetPolarity[idx]
    ) {
      assert(
        theLastDoorStore.cycleAnchorNode(id, idx),
        `Failed to cycle node ${idx} on ${id}`
      )
    }
  }
}

console.log('>>> [Game 11 Calibration & Interaction Integration Tests] Starting...')

// ===========================================================================
// 1. Proximity Prompt & Independent Store Radius Validation (2.4m)
// ===========================================================================
{
  theLastDoorStore.initFreshRun()

  // Edge-triggered nearbyInteractable
  theLastDoorStore.setNearbyInteractable({
    kind: 'anchor',
    anchorId: 'anchor_west_cryo',
    label: 'Anchor 01',
  })
  assert(
    theLastDoorStore.getSnapshot().nearbyInteractable?.kind === 'anchor',
    'Nearby anchor prompt should be set'
  )

  // Store must independently reject startCalibration outside 2.4m even if nearbyInteractable is set
  const farSample = {
    playerPos: { x: -13.0, z: 6.0 }, // 3.0m from [-16, 6]
    echoPos: { x: 6.8, z: 8.0 },
  }
  assert(
    !theLastDoorStore.startCalibration('anchor_west_cryo', farSample),
    'Store must independently reject startCalibration outside 2.4m radius'
  )

  // Within 2.4m succeeds
  const nearSample = {
    playerPos: { x: -14.0, z: 6.0 }, // 2.0m from [-16, 6]
    echoPos: { x: 6.8, z: 8.0 },
  }
  assert(
    theLastDoorStore.startCalibration('anchor_west_cryo', nearSample),
    'startCalibration must succeed within 2.4m'
  )
  assert(
    theLastDoorStore.getSnapshot().status === 'calibrating' &&
      theLastDoorStore.getSnapshot().activeAnchorId === 'anchor_west_cryo',
    'Status must become calibrating with activeAnchorId'
  )

  // Prevent simultaneous calibration session
  assert(
    !theLastDoorStore.startCalibration('anchor_east_acoustic', {
      playerPos: { x: 16.0, z: 6.0 },
      echoPos: { x: -6.8, z: -9.5 },
    }),
    'Cannot open a second calibration session while already calibrating'
  )

  assert(theLastDoorStore.abortCalibration(), 'abortCalibration must succeed')
  assert(
    theLastDoorStore.getSnapshot().status === 'exploring' &&
      theLastDoorStore.getSnapshot().activeAnchorId === null,
    'Abort must restore exploring and clear activeAnchorId'
  )

  console.log('✓ Section 1 Passed: Proximity validation, simultaneous lock, and abort verified.')
}

// ===========================================================================
// 2. Reliable Acoustic Ping Queue (No Overwrite, Preserved Across Start/Abort)
// ===========================================================================
{
  theLastDoorStore.initFreshRun()
  const westSample = {
    playerPos: { x: -15.0, z: 6.0 },
    echoPos: { x: 6.8, z: 8.0 },
  }

  assert(theLastDoorStore.startCalibration('anchor_west_cryo', westSample), 'Open West anchor')

  // Trigger two rapid failed confirmations before Echo ticks
  assert(!theLastDoorStore.lockAnchor('anchor_west_cryo', westSample), 'Mismatch 1 fails')
  assert(theLastDoorStore.getSnapshot().calibrationMismatchFlash, 'Mismatch flash set')
  assert(!theLastDoorStore.lockAnchor('anchor_west_cryo', westSample), 'Mismatch 2 fails')

  const pingsAfterTwo = theLastDoorStore.getSnapshot().pendingAcousticPings
  assert(pingsAfterTwo.length === 2, `Expected 2 queued pings, got ${pingsAfterTwo.length}`)
  assert(
    pingsAfterTwo[1].seq > pingsAfterTwo[0].seq &&
      pingsAfterTwo[0].radius === CALIBRATION_PING_RADIUS &&
      pingsAfterTwo[0].position.x === -16.0 &&
      pingsAfterTwo[0].position.z === 6.0,
    'Queued pings must have monotonic seq, 10m radius, and failed anchor origin'
  )

  // abortCalibration and startCalibration must NOT clear pendingAcousticPings
  assert(theLastDoorStore.abortCalibration(), 'Abort calibration')
  assert(
    theLastDoorStore.getSnapshot().pendingAcousticPings.length === 2,
    'abortCalibration must preserve pendingAcousticPings'
  )
  assert(theLastDoorStore.startCalibration('anchor_west_cryo', westSample), 'Re-open calibration')
  assert(
    theLastDoorStore.getSnapshot().pendingAcousticPings.length === 2,
    'startCalibration must preserve pendingAcousticPings'
  )
  assert(theLastDoorStore.abortCalibration(), 'Abort again')

  // Echo within 10m investigates once, then consumeAcousticPings drains queue
  const echoNear = createInitialEchoRuntimeState()
  echoNear.position = { x: -8.5, z: 6.0 } // 7.5m from [-16, 6] <= 10m
  stepEchoAI(
    echoNear,
    {
      isActive: true,
      status: 'exploring',
      playerPos: { x: 0, z: 20 },
      playerSpeed: 0,
      stabilizedCount: 0,
      activeLure: null,
      pendingAcousticPings: theLastDoorStore.getSnapshot().pendingAcousticPings,
    },
    0.05
  )
  assert(
    echoNear.aiState === 'investigate' &&
      echoNear.investigateTarget?.x === -16.0 &&
      echoNear.investigateTarget?.z === 6.0,
    'Echo within 10m must investigate failed anchor position'
  )
  assert(
    echoNear.lastProcessedPingSeq === pingsAfterTwo[1].seq,
    'Echo must advance lastProcessedPingSeq to latest consumed ping'
  )

  // Calling stepEchoAI again with same pings must NOT re-trigger investigation
  echoNear.aiState = 'patrol'
  echoNear.investigateTarget = null
  stepEchoAI(
    echoNear,
    {
      isActive: true,
      status: 'exploring',
      playerPos: { x: 0, z: 20 },
      playerSpeed: 0,
      stabilizedCount: 0,
      activeLure: null,
      pendingAcousticPings: theLastDoorStore.getSnapshot().pendingAcousticPings,
    },
    0.05
  )
  assert(
    echoNear.aiState === 'patrol',
    'Already-processed ping seq must not re-trigger investigation'
  )

  // Acknowledge/consume pings in store
  theLastDoorStore.consumeAcousticPings(echoNear.lastProcessedPingSeq)
  assert(
    theLastDoorStore.getSnapshot().pendingAcousticPings.length === 0,
    'consumeAcousticPings must drain acknowledged pings'
  )

  // Echo outside 10m ignores ping; pursue/lured Echo retains priority
  assert(theLastDoorStore.startCalibration('anchor_west_cryo', westSample), 'Open West')
  assert(!theLastDoorStore.lockAnchor('anchor_west_cryo', westSample), 'Emit ping 3')
  const ping3 = theLastDoorStore.getSnapshot().pendingAcousticPings
  assert(ping3.length === 1, 'One ping queued')

  const echoFar = createInitialEchoRuntimeState()
  echoFar.position = { x: 6.0, z: 6.0 } // 22m > 10m
  stepEchoAI(
    echoFar,
    {
      isActive: true,
      status: 'exploring',
      playerPos: { x: 0, z: 20 },
      playerSpeed: 0,
      stabilizedCount: 0,
      activeLure: null,
      pendingAcousticPings: ping3,
    },
    0.05
  )
  assert(echoFar.aiState === 'patrol', 'Echo beyond 10m must ignore acoustic ping')

  const echoPursuing = createInitialEchoRuntimeState()
  echoPursuing.position = { x: -8.5, z: 6.0 }
  echoPursuing.aiState = 'pursue'
  echoPursuing.lastSeenPlayerPos = { x: -6.0, z: 6.0 }
  stepEchoAI(
    echoPursuing,
    {
      isActive: true,
      status: 'exploring',
      playerPos: { x: -6.0, z: 6.0 },
      playerSpeed: 0,
      stabilizedCount: 0,
      activeLure: null,
      pendingAcousticPings: ping3,
    },
    0.05
  )
  assert(echoPursuing.aiState === 'pursue', 'Pursuit retains priority over acoustic ping')

  console.log('✓ Section 2 Passed: Reliable acoustic ping queue and Echo priority verified.')
}

// ===========================================================================
// 3. All 3 Anchors, Emergency Recharge, Door Unseal, Reset & Catch Priority
// ===========================================================================
{
  theLastDoorStore.initFreshRun()

  // Emergency recharge blocked before 2 anchors
  assert(
    !theLastDoorStore.useEmergencyRecharge({
      playerPos: { ...EMERGENCY_RECHARGE_POS },
      echoPos: { x: 6.8, z: 8.0 },
    }),
    'Emergency recharge must be blocked before 2 anchors are stabilized'
  )

  // Stabilize Anchor 1 & Anchor 2
  for (const anchor of CANONICAL_ANCHORS.slice(0, 2)) {
    const sample = { playerPos: anchor.position, echoPos: { x: 0, z: 20 } }
    assert(theLastDoorStore.startCalibration(anchor.id, sample), `Start ${anchor.id}`)
    alignAnchorNodes(anchor.id)
    assert(theLastDoorStore.lockAnchor(anchor.id, sample), `Lock ${anchor.id}`)
    assert(
      theLastDoorStore.getSnapshot().status === 'exploring',
      'Status returns to exploring while < 3 anchors stabilized'
    )
    // Completed anchor cannot reopen
    assert(
      !theLastDoorStore.startCalibration(anchor.id, sample),
      `Completed anchor ${anchor.id} must not reopen`
    )
  }

  // Emergency recharge blocked while calibrating Anchor 3
  const northAnchor = CANONICAL_ANCHORS[2]
  const northSample = { playerPos: northAnchor.position, echoPos: { x: 6.8, z: 8.0 } }
  assert(theLastDoorStore.startCalibration(northAnchor.id, northSample), 'Open North anchor')
  assert(
    !theLastDoorStore.useEmergencyRecharge({
      playerPos: { ...EMERGENCY_RECHARGE_POS },
      echoPos: { x: 6.8, z: 8.0 },
    }),
    'Emergency recharge must be blocked while calibrating'
  )
  assert(theLastDoorStore.abortCalibration(), 'Abort North anchor')

  // Emergency recharge succeeds at <= 2.2m, once only
  assert(
    theLastDoorStore.useEmergencyRecharge({
      playerPos: { x: 1.5, z: 0.0 }, // 1.5m <= 2.2m
      echoPos: { x: 6.8, z: 8.0 },
    }),
    'Emergency recharge should succeed after 2 anchors within 2.2m'
  )
  assert(
    theLastDoorStore.getSnapshot().luresRemaining === LURE_INITIAL_CHARGES + 1 &&
      theLastDoorStore.getSnapshot().hasUsedEmergencyRecharge === true,
    'Emergency recharge must grant +1 lure once'
  )
  assert(
    !theLastDoorStore.useEmergencyRecharge({
      playerPos: { x: 0, z: 0 },
      echoPos: { x: 6.8, z: 8.0 },
    }),
    'Emergency recharge cannot be used twice'
  )

  // Stabilize Anchor 3 -> door_unsealed
  assert(theLastDoorStore.startCalibration(northAnchor.id, northSample), 'Open North anchor')
  alignAnchorNodes(northAnchor.id)
  assert(theLastDoorStore.lockAnchor(northAnchor.id, northSample), 'Lock North anchor')
  assert(
    theLastDoorStore.getSnapshot().status === 'door_unsealed' &&
      theLastDoorStore.getSnapshot().activeAnchorId === null,
    '3rd anchor must unseal Last Door and close calibration'
  )

  // Catch priority during calibration lockAnchor (player beside pedestal, unobstructed LOS)
  theLastDoorStore.initFreshRun()
  const west = CANONICAL_ANCHORS[0]
  const besideWest: Point2D = { x: -14.5, z: 6.0 }
  assert(
    theLastDoorStore.startCalibration(west.id, {
      playerPos: besideWest,
      echoPos: { x: 0, z: 20 },
    }),
    'Start West calibration'
  )
  alignAnchorNodes(west.id)
  assert(
    !theLastDoorStore.lockAnchor(west.id, {
      playerPos: besideWest,
      echoPos: { x: besideWest.x + 0.8, z: besideWest.z }, // < 1.15m + LOS
    }),
    'lockAnchor must fail when Echo catches player'
  )
  assert(
    theLastDoorStore.getSnapshot().status === 'failed' &&
      !theLastDoorStore.getSnapshot().anchors[west.id].isStabilized &&
      theLastDoorStore.getSnapshot().pendingAcousticPings.length === 0,
    'Catch priority must trigger failed, leave anchor unstabilized, and clear pending pings'
  )

  // Reset & deactivation cleanup
  theLastDoorStore.resetGame()
  assert(
    theLastDoorStore.getSnapshot().status === 'exploring' &&
      theLastDoorStore.getSnapshot().pendingAcousticPings.length === 0 &&
      theLastDoorStore.getSnapshot().nearbyInteractable === null,
    'resetGame must restore exploring and clear pings/nearby state'
  )
  theLastDoorStore.setActive(false)
  assert(!theLastDoorStore.getSnapshot().isActive, 'setActive(false) deactivates store')

  console.log('✓ Section 3 Passed: 3-anchor unlock, recharge, catch priority, and reset verified.')
}

console.log('>>> [Game 11 Calibration & Interaction Integration Tests] ALL TESTS PASSED!')
