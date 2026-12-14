/**
 * Game 11: THE LAST DOOR - Reactive Store & Centralized Priority Guards
 * Uses useSyncExternalStore pattern, independent of React/Three.js components.
 */

import { useSyncExternalStore } from 'react'
import type {
  AcousticPingEvent,
  AnchorId,
  EchoAIState,
  Game11State,
  NearbyInteractable,
  Point2D,
  PositionSample,
  PositionSampler,
} from './game11Types'
import {
  CALIBRATION_PING_RADIUS,
  EMERGENCY_RECHARGE_POS,
  EMERGENCY_RECHARGE_RADIUS,
  INITIAL_ECHO_POS,
  INITIAL_GAME11_POS,
  LURE_COOLDOWN_SECONDS,
  LURE_DURATION_SECONDS,
  LURE_INITIAL_CHARGES,
} from './game11Types'
import {
  CANONICAL_ANCHORS,
  createInitialAnchorsState,
  cyclePolarity,
  distance2D,
  getAnchorDefinition,
  getThreatLevelForDistance,
  hasPlayerCrossedLastDoor,
  isAnchorPolarityAligned,
  isEchoCatchingPlayer,
  LAST_DOOR_STATIC_OBSTACLES,
} from './game11Logic'

class TheLastDoorStore {
  private state: Game11State
  private listeners: Set<() => void> = new Set()
  private positionSampler: PositionSampler | null = null
  private victoryTimerId: ReturnType<typeof setTimeout> | null = null
  private victoryRunToken: number = 0
  private pingSequence: number = 0

  constructor() {
    this.state = this.buildInitialState(0)
  }

  private buildInitialState(resetCounter: number): Game11State {
    return {
      isActive: false,
      status: 'exploring',
      playerPosition: { x: INITIAL_GAME11_POS[0], z: INITIAL_GAME11_POS[2] },
      echoPosition: { ...INITIAL_ECHO_POS },
      echoAIState: 'patrol',
      threatLevel: 'clear',
      anchors: createInitialAnchorsState(),
      stabilizedAnchorIds: [],
      activeAnchorId: null,
      nearbyInteractable: null,
      pendingAcousticPings: [],
      calibrationMismatchFlash: false,
      luresRemaining: LURE_INITIAL_CHARGES,
      lureCooldownRemaining: 0,
      activeLure: null,
      hasUsedEmergencyRecharge: false,
      victoryBeat: 0,
      failureReason: null,
      resetCounter,
    }
  }

  private clearVictoryTimer(): void {
    if (this.victoryTimerId !== null) {
      clearTimeout(this.victoryTimerId)
      this.victoryTimerId = null
    }
    this.victoryRunToken++
  }

  // --- External Store Subscriptions ---
  public subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  public getSnapshot = (): Game11State => {
    return this.state
  }

  private emitChange(): void {
    this.listeners.forEach((listener) => listener())
  }

  // --- Synchronous Position Sampler ---
  public registerPositionSampler(sampler: PositionSampler | null): void {
    this.positionSampler = sampler
  }

  public unregisterPositionSampler(sampler: PositionSampler): void {
    if (this.positionSampler === sampler) {
      this.positionSampler = null
    }
  }

  private sampleLatestPositions(override?: PositionSample): PositionSample {
    if (override) return override
    if (this.positionSampler) return this.positionSampler()
    return {
      playerPos: this.state.playerPosition,
      echoPos: this.state.echoPosition,
    }
  }

  private isTerminalStatus(): boolean {
    return (
      this.state.status === 'failed' ||
      this.state.status === 'victory_cinematic' ||
      this.state.status === 'completed'
    )
  }

  private evaluateCatchPriority(positions: PositionSample): boolean {
    if (this.isTerminalStatus()) return this.state.status === 'failed'
    if (
      isEchoCatchingPlayer(
        positions.echoPos,
        positions.playerPos,
        LAST_DOOR_STATIC_OBSTACLES
      )
    ) {
      this.triggerFailure('THE ECHO RECLAIMED THE SILENCE.')
      return true
    }
    return false
  }

  // --- Lifecycle ---
  public setActive(active: boolean): void {
    if (this.state.isActive === active) return
    if (!active) {
      this.clearVictoryTimer()
      this.positionSampler = null
    }
    this.state = {
      ...this.state,
      isActive: active,
      activeAnchorId: active ? this.state.activeAnchorId : null,
      nearbyInteractable: active ? this.state.nearbyInteractable : null,
      pendingAcousticPings: active ? this.state.pendingAcousticPings : [],
    }
    this.emitChange()
  }

  public setNearbyInteractable(next: NearbyInteractable | null): void {
    const prev = this.state.nearbyInteractable
    if (prev === next) return
    if (
      prev !== null &&
      next !== null &&
      prev.kind === next.kind &&
      (prev.kind !== 'anchor' ||
        (next.kind === 'anchor' && prev.anchorId === next.anchorId))
    ) {
      return
    }
    this.state = {
      ...this.state,
      nearbyInteractable: next,
    }
    this.emitChange()
  }

  public consumeAcousticPings(upToSeq: number): void {
    if (this.state.pendingAcousticPings.length === 0) return
    const remaining = this.state.pendingAcousticPings.filter(
      (p: AcousticPingEvent) => p.seq > upToSeq
    )
    if (remaining.length === this.state.pendingAcousticPings.length) return
    this.state = {
      ...this.state,
      pendingAcousticPings: remaining,
    }
    this.emitChange()
  }

  public initFreshRun(): void {
    this.clearVictoryTimer()
    const base = this.buildInitialState(this.state.resetCounter)
    this.state = {
      ...base,
      isActive: true,
    }
    this.emitChange()
  }

  public resetGame = (): void => {
    this.clearVictoryTimer()
    const base = this.buildInitialState(this.state.resetCounter + 1)
    this.state = {
      ...base,
      isActive: true,
    }
    this.emitChange()
  }

  // --- Simulation Synchronization ---
  public updatePositionsAndCheck(
    playerPos: Point2D,
    echoPos: Point2D,
    echoAIState: EchoAIState
  ): void {
    if (!this.state.isActive || this.isTerminalStatus()) {
      return
    }

    const dist = distance2D(echoPos, playerPos)
    const nextThreat = getThreatLevelForDistance(dist)

    this.state = {
      ...this.state,
      playerPosition: playerPos,
      echoPosition: echoPos,
      echoAIState,
      threatLevel: nextThreat,
    }

    // Step 1: Catch priority check first
    if (this.evaluateCatchPriority({ playerPos, echoPos })) {
      return
    }

    // Step 2: Doorway crossing check second (only when all 3 anchors stabilized)
    if (
      this.state.status === 'door_unsealed' &&
      hasPlayerCrossedLastDoor(playerPos, this.state.stabilizedAnchorIds.length)
    ) {
      this.triggerVictory()
      return
    }

    this.emitChange()
  }

  // --- Anchor Calibration ---
  public startCalibration(anchorId: AnchorId, overridePositions?: PositionSample): boolean {
    if (
      !this.state.isActive ||
      (this.state.status !== 'exploring' && this.state.status !== 'door_unsealed')
    ) {
      return false
    }

    const positions = this.sampleLatestPositions(overridePositions)
    if (this.evaluateCatchPriority(positions)) {
      return false
    }

    const def = getAnchorDefinition(anchorId)
    const anchor = this.state.anchors[anchorId]
    if (!def || !anchor || anchor.isStabilized) {
      return false
    }

    if (distance2D(positions.playerPos, def.position) > def.interactionRadius) {
      return false
    }

    this.state = {
      ...this.state,
      status: 'calibrating',
      activeAnchorId: anchorId,
      nearbyInteractable: null,
      calibrationMismatchFlash: false,
    }
    this.emitChange()
    return true
  }

  public cycleAnchorNode(anchorId: AnchorId, nodeIndex: 0 | 1 | 2): boolean {
    if (
      this.state.status !== 'calibrating' ||
      this.state.activeAnchorId !== anchorId
    ) {
      return false
    }

    const anchor = this.state.anchors[anchorId]
    if (!anchor || anchor.isStabilized) {
      return false
    }

    const nextPolarity: [
      typeof anchor.currentPolarity[0],
      typeof anchor.currentPolarity[1],
      typeof anchor.currentPolarity[2],
    ] = [...anchor.currentPolarity]
    nextPolarity[nodeIndex] = cyclePolarity(nextPolarity[nodeIndex])

    this.state = {
      ...this.state,
      calibrationMismatchFlash: false,
      anchors: {
        ...this.state.anchors,
        [anchorId]: {
          ...anchor,
          currentPolarity: nextPolarity,
        },
      },
    }
    this.emitChange()
    return true
  }

  public lockAnchor(anchorId: AnchorId, overridePositions?: PositionSample): boolean {
    if (!this.state.isActive || this.isTerminalStatus()) {
      return false
    }

    // Synchronously sample latest player & Echo positions before evaluating lock
    const positions = this.sampleLatestPositions(overridePositions)
    if (this.evaluateCatchPriority(positions)) {
      return false
    }

    if (
      this.state.status !== 'calibrating' ||
      this.state.activeAnchorId !== anchorId
    ) {
      return false
    }

    const def = getAnchorDefinition(anchorId)
    const anchor = this.state.anchors[anchorId]
    if (!def || !anchor || anchor.isStabilized) {
      return false
    }

    if (!isAnchorPolarityAligned(anchor.currentPolarity, def.targetPolarity)) {
      const ping: AcousticPingEvent = {
        seq: ++this.pingSequence,
        position: { ...def.position },
        radius: CALIBRATION_PING_RADIUS,
      }
      this.state = {
        ...this.state,
        calibrationMismatchFlash: true,
        pendingAcousticPings: [...this.state.pendingAcousticPings, ping],
      }
      this.emitChange()
      return false
    }

    const nextStabilized = this.state.stabilizedAnchorIds.includes(anchorId)
      ? this.state.stabilizedAnchorIds
      : [...this.state.stabilizedAnchorIds, anchorId]

    const allDone = nextStabilized.length === CANONICAL_ANCHORS.length

    this.state = {
      ...this.state,
      status: allDone ? 'door_unsealed' : 'exploring',
      activeAnchorId: null,
      calibrationMismatchFlash: false,
      stabilizedAnchorIds: nextStabilized,
      anchors: {
        ...this.state.anchors,
        [anchorId]: {
          ...anchor,
          isStabilized: true,
        },
      },
    }
    this.emitChange()
    return true
  }

  public abortCalibration(): boolean {
    if (this.state.status !== 'calibrating') {
      return false
    }

    const allDone = this.state.stabilizedAnchorIds.length === CANONICAL_ANCHORS.length
    this.state = {
      ...this.state,
      status: allDone ? 'door_unsealed' : 'exploring',
      activeAnchorId: null,
      calibrationMismatchFlash: false,
    }
    this.emitChange()
    return true
  }

  // --- Lure & Emergency Recharge ---
  public deployLure(overridePositions?: PositionSample): boolean {
    if (
      !this.state.isActive ||
      (this.state.status !== 'exploring' && this.state.status !== 'door_unsealed') ||
      this.state.luresRemaining <= 0 ||
      this.state.lureCooldownRemaining > 0
    ) {
      return false
    }

    const positions = this.sampleLatestPositions(overridePositions)
    if (this.evaluateCatchPriority(positions)) {
      return false
    }

    this.state = {
      ...this.state,
      luresRemaining: this.state.luresRemaining - 1,
      lureCooldownRemaining: LURE_COOLDOWN_SECONDS,
      activeLure: {
        position: { ...positions.playerPos },
        remainingSeconds: LURE_DURATION_SECONDS,
      },
    }
    this.emitChange()
    return true
  }

  public tickLureTimers(deltaSeconds: number): void {
    if (!this.state.isActive || this.isTerminalStatus()) return

    let changed = false
    let nextCooldown = this.state.lureCooldownRemaining
    let nextLure = this.state.activeLure

    if (nextCooldown > 0) {
      nextCooldown = Math.max(0, nextCooldown - deltaSeconds)
      changed = true
    }

    if (nextLure !== null) {
      const remaining = nextLure.remainingSeconds - deltaSeconds
      nextLure =
        remaining <= 0 ? null : { ...nextLure, remainingSeconds: remaining }
      changed = true
    }

    if (!changed) return

    this.state = {
      ...this.state,
      lureCooldownRemaining: nextCooldown,
      activeLure: nextLure,
    }
    this.emitChange()
  }

  public useEmergencyRecharge(overridePositions?: PositionSample): boolean {
    if (
      !this.state.isActive ||
      this.isTerminalStatus() ||
      this.state.status === 'calibrating' ||
      this.state.hasUsedEmergencyRecharge ||
      this.state.stabilizedAnchorIds.length < 2
    ) {
      return false
    }

    const positions = this.sampleLatestPositions(overridePositions)
    if (this.evaluateCatchPriority(positions)) {
      return false
    }

    if (
      distance2D(positions.playerPos, EMERGENCY_RECHARGE_POS) >
      EMERGENCY_RECHARGE_RADIUS
    ) {
      return false
    }

    this.state = {
      ...this.state,
      luresRemaining: this.state.luresRemaining + 1,
      hasUsedEmergencyRecharge: true,
    }
    this.emitChange()
    return true
  }

  // --- Terminal States ---
  public triggerFailure(reason = 'THE ECHO RECLAIMED THE SILENCE.'): boolean {
    if (this.isTerminalStatus()) {
      return false
    }

    this.clearVictoryTimer()
    this.state = {
      ...this.state,
      status: 'failed',
      activeAnchorId: null,
      nearbyInteractable: null,
      pendingAcousticPings: [],
      calibrationMismatchFlash: false,
      activeLure: null,
      failureReason: reason,
    }
    this.emitChange()
    return true
  }

  public triggerVictory(): boolean {
    if (
      !this.state.isActive ||
      this.state.status !== 'door_unsealed' ||
      this.state.stabilizedAnchorIds.length !== CANONICAL_ANCHORS.length
    ) {
      return false
    }

    this.clearVictoryTimer()
    const token = this.victoryRunToken

    this.state = {
      ...this.state,
      status: 'victory_cinematic',
      activeAnchorId: null,
      nearbyInteractable: null,
      pendingAcousticPings: [],
      activeLure: null,
      victoryBeat: 0,
    }
    this.emitChange()

    const scheduleBeat = (delayMs: number, onTick: () => void) => {
      this.victoryTimerId = setTimeout(() => {
        if (
          token !== this.victoryRunToken ||
          !this.state.isActive ||
          this.state.status !== 'victory_cinematic'
        ) {
          return
        }
        onTick()
      }, delayMs)
    }

    scheduleBeat(1200, () => {
      this.state = { ...this.state, victoryBeat: 1 }
      this.emitChange()
      scheduleBeat(1200, () => {
        this.state = { ...this.state, victoryBeat: 2 }
        this.emitChange()
        scheduleBeat(1100, () => {
          this.victoryTimerId = null
          this.state = {
            ...this.state,
            status: 'completed',
          }
          this.emitChange()
        })
      })
    })

    return true
  }
}

export const theLastDoorStore = new TheLastDoorStore()

export function useTheLastDoorStore(): Game11State {
  return useSyncExternalStore(
    theLastDoorStore.subscribe,
    theLastDoorStore.getSnapshot
  )
}
