/**
 * Game 10: THE FORGOTTEN GAME - Reactive Game Store
 * Theme: Memory Manipulation, Psychological Horror, Distorted History, Gaslighting & Free Will.
 * Central Message: "YOU REMEMBER WINNING. THE SYSTEM REMEMBERS OTHERWISE."
 *
 * Implements useSyncExternalStore pattern for clean reactivity outside Canvas.
 * Manages:
 * - Stage progression state machine (Stages 0–6)
 * - Memory investigation, evidence discovery and verification
 * - Memory decision evaluation and integrity scoring
 * - Final judgment unlocked, selection and immutable confirmation
 * - Safe reset strictly isolated to Game 10
 */

import { useSyncExternalStore } from 'react'
import type {
  MemoryId,
  EvidenceId,
  PlayerDecision,
  FinalDecisionChoice,
  Game10Ending,
  Game10State,
  Game10AreaId,
  Game10InteractableObject,
  Game10ProximityState,
  Game10InteractionStatus,
  Game10JournalEvidenceId,
  Game10JournalEvidenceEntry,
  Game10TimelineSlotId,
  Game10CausalPivotId,
  Game10TheoryId,
  Game10ReconstructionStatus,
  Game10TimelinePlacements,
  Game10ReconstructionFeedback,
  Game10VerdictPhase,
} from './game10Types'
import { INITIAL_GAME10_POS } from './game10Types'
import { getForgottenGameArea } from './TheForgottenGameArena'
import { findNearestInteractable } from './interactions/game10InteractionRegistry'
import {
  getEvidenceIdForArtifact,
  getJournalEvidenceForWing,
} from './evidence/game10EvidenceRegistry'
import {
  CANONICAL_TIMELINE_SLOTS,
  validateReconstruction,
} from './reconstruction/game10ReconstructionRegistry'
import {
  createInitialGame10State,
  getFinalDecisionDefinition,
  discoverEvidence,
  verifyEvidence,
  evaluateMemoryDecision,
  isFinalJudgmentUnlocked,
  enterFinalDecision,
  selectFinalDecision,
  cancelFinalDecisionSelection,
  confirmFinalDecision,
  resetGame10State,
} from './forgottenGameLogic'

// ---------------------------------------------------------------------------
// 1. Store State Interface
// ---------------------------------------------------------------------------

export interface ForgottenGameStoreState extends Game10State {
  isActive: boolean
  lastMessage: string | null
  currentAreaId: Game10AreaId
  playerPosition: { x: number; z: number }
  interactionStatus: Game10InteractionStatus
  proximity: Game10ProximityState
  inspectingObject: Game10InteractableObject | null
  examinedArtifactIds: readonly string[]
  justDiscoveredArtifactId: string | null
  collectedEvidenceIds: readonly Game10JournalEvidenceId[]
  justDiscoveredEvidenceId: Game10JournalEvidenceId | null
  isJournalOpen: boolean
  isReconstructionOpen: boolean
  timelinePlacements: Game10TimelinePlacements
  selectedCausalPivotId: Game10CausalPivotId | null
  selectedTheoryId: Game10TheoryId | null
  reconstructionStatus: Game10ReconstructionStatus
  reconstructionFeedback: Game10ReconstructionFeedback | null
  reconstructionAttempts: number
  verdictPhase: Game10VerdictPhase
  cinematicBeat: 0 | 1 | 2
  hasTriggeredGame11Transition: boolean
}

function buildArtifactPromptText(
  obj: Game10InteractableObject,
  examinedArtifactIds: readonly string[]
): string {
  const action = examinedArtifactIds.includes(obj.id) ? 'Revisit' : 'Examine'
  return `[E] ${action} — ${obj.name}`
}

// ---------------------------------------------------------------------------
// 2. Store Implementation
// ---------------------------------------------------------------------------

class ForgottenGameStore {
  private state: ForgottenGameStoreState
  private listeners: Set<() => void> = new Set()
  private onCompleteCallback?: () => void
  private cinematicTimerId: ReturnType<typeof setTimeout> | null = null
  private cinematicRunToken: number = 0

  constructor() {
    this.state = this.buildInitialState()
  }

  private clearCinematicTimer(): void {
    if (this.cinematicTimerId !== null) {
      clearTimeout(this.cinematicTimerId)
      this.cinematicTimerId = null
    }
    this.cinematicRunToken++
  }

  private buildInitialState(): ForgottenGameStoreState {
    const base = createInitialGame10State()
    return {
      ...base,
      isActive: false,
      lastMessage: null,
      currentAreaId: 'hall_of_mirrors',
      playerPosition: { x: INITIAL_GAME10_POS[0], z: INITIAL_GAME10_POS[2] },
      interactionStatus: 'exploring',
      proximity: {
        targetId: null,
        targetName: null,
        distance: Infinity,
        promptText: null,
        activeObject: null,
      },
      inspectingObject: null,
      examinedArtifactIds: [],
      justDiscoveredArtifactId: null,
      collectedEvidenceIds: [],
      justDiscoveredEvidenceId: null,
      isJournalOpen: false,
      isReconstructionOpen: false,
      timelinePlacements: {},
      selectedCausalPivotId: null,
      selectedTheoryId: null,
      reconstructionStatus: 'idle',
      reconstructionFeedback: null,
      reconstructionAttempts: 0,
      verdictPhase: 'closed',
      cinematicBeat: 0,
      hasTriggeredGame11Transition: false,
    }
  }

  // --- External Store Subscription Hooks ---
  public subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  public getSnapshot = (): ForgottenGameStoreState => {
    return this.state
  }

  private emitChange(): void {
    this.listeners.forEach((listener) => listener())
  }

  // --- Lifecycle Management ---
  public setActive(active: boolean): void {
    if (this.state.isActive === active) return
    if (!active) {
      this.clearCinematicTimer()
    }
    this.state = active
      ? {
          ...this.state,
          isActive: true,
        }
      : {
          ...this.state,
          isActive: false,
          isJournalOpen: false,
          isReconstructionOpen: false,
          verdictPhase: 'closed',
          cinematicBeat: 0,
          interactionStatus: 'exploring',
          inspectingObject: null,
          justDiscoveredArtifactId: null,
          justDiscoveredEvidenceId: null,
        }
    this.emitChange()
  }

  public setOnComplete(cb?: () => void): void {
    this.onCompleteCallback = cb
  }

  public initFreshRun(): void {
    this.clearCinematicTimer()
    const base = this.buildInitialState()
    this.state = {
      ...base,
      isActive: true,
      currentAreaId: 'hall_of_mirrors',
      playerPosition: { x: INITIAL_GAME10_POS[0], z: INITIAL_GAME10_POS[2] },
      interactionStatus: 'exploring',
      proximity: {
        targetId: null,
        targetName: null,
        distance: Infinity,
        promptText: null,
        activeObject: null,
      },
      inspectingObject: null,
      examinedArtifactIds: [],
      justDiscoveredArtifactId: null,
      collectedEvidenceIds: [],
      justDiscoveredEvidenceId: null,
      isJournalOpen: false,
      isReconstructionOpen: false,
      timelinePlacements: {},
      selectedCausalPivotId: null,
      selectedTheoryId: null,
      reconstructionStatus: 'idle',
      reconstructionFeedback: null,
      reconstructionAttempts: 0,
      verdictPhase: 'closed',
      cinematicBeat: 0,
      hasTriggeredGame11Transition: false,
    }
    this.emitChange()
  }

  // --- Spatial Navigation, Area Classification & Proximity ---
  public updatePlayerPosition(pos: { x: number; z: number }): void {
    const area = getForgottenGameArea(pos.x, pos.z)
    const posChanged =
      this.state.playerPosition.x !== pos.x || this.state.playerPosition.z !== pos.z
    const areaChanged = this.state.currentAreaId !== area

    let proximityChanged = false
    let nextProximity = this.state.proximity

    if (this.state.interactionStatus === 'exploring') {
      const { nearest, distance } = findNearestInteractable(pos)
      if (nearest) {
        const nextPromptText = buildArtifactPromptText(nearest, this.state.examinedArtifactIds)
        if (
          this.state.proximity.targetId !== nearest.id ||
          this.state.proximity.promptText !== nextPromptText ||
          Math.abs(this.state.proximity.distance - distance) > 0.001
        ) {
          nextProximity = {
            targetId: nearest.id,
            targetName: nearest.name,
            distance,
            promptText: nextPromptText,
            activeObject: nearest,
          }
          proximityChanged = true
        }
      } else {
        if (this.state.proximity.targetId !== null) {
          nextProximity = {
            targetId: null,
            targetName: null,
            distance: Infinity,
            promptText: null,
            activeObject: null,
          }
          proximityChanged = true
        }
      }
    }

    if (!posChanged && !areaChanged && !proximityChanged) {
      return
    }

    this.state = {
      ...this.state,
      playerPosition: pos,
      currentAreaId: area,
      proximity: nextProximity,
    }
    this.emitChange()
  }

  // --- Evidence Discovery & Verification ---
  public discoverEvidence(evidenceId: EvidenceId): boolean {
    const result = discoverEvidence(this.state, evidenceId)
    if (!result.isNew || result.state === this.state) {
      return false
    }
    this.state = {
      ...this.state,
      ...result.state,
    }
    this.emitChange()
    return true
  }

  public verifyEvidence(evidenceId: EvidenceId): { success: boolean; message: string } {
    const result = verifyEvidence(this.state, evidenceId)
    if (!result.success || result.state === this.state) {
      return { success: false, message: result.message }
    }
    this.state = {
      ...this.state,
      ...result.state,
      lastMessage: result.message,
    }
    this.emitChange()
    return { success: true, message: result.message }
  }

  // --- Memory Decision Evaluation ---
  public submitMemoryDecision(
    memoryId: MemoryId,
    decision: PlayerDecision
  ): { success: boolean; isCorrect: boolean; message: string } {
    const result = evaluateMemoryDecision(this.state, memoryId, decision)
    if (!result.success || result.state === this.state) {
      return { success: false, isCorrect: false, message: result.message }
    }
    this.state = {
      ...this.state,
      ...result.state,
      lastMessage: result.message,
    }
    this.emitChange()
    return { success: true, isCorrect: result.isCorrect, message: result.message }
  }

  // --- Final Judgment & Decisions ---
  public unlockFinalJudgment(): boolean {
    if (!isFinalJudgmentUnlocked(this.state)) return false
    if (this.state.currentStage === 'judgment_unlocked') return true
    this.state = {
      ...this.state,
      currentStage: 'judgment_unlocked',
    }
    this.emitChange()
    return true
  }

  public enterFinalDecision(): boolean {
    const next = enterFinalDecision(this.state)
    if (next === this.state || next.currentStage === this.state.currentStage) return false
    this.state = {
      ...this.state,
      ...next,
    }
    this.emitChange()
    return true
  }

  public selectFinalDecision(choice: FinalDecisionChoice): boolean {
    const next = selectFinalDecision(this.state, choice)
    if (next === this.state || next.selectedFinalChoice === this.state.selectedFinalChoice) {
      return false
    }
    this.state = {
      ...this.state,
      ...next,
    }
    this.emitChange()
    return true
  }

  public cancelFinalDecision(): boolean {
    const next = cancelFinalDecisionSelection(this.state)
    if (
      next === this.state ||
      (this.state.selectedFinalChoice === null && this.state.finalDecision === null)
    ) {
      return false
    }
    this.state = {
      ...this.state,
      ...next,
    }
    this.emitChange()
    return true
  }

  public confirmFinalDecision(choice: FinalDecisionChoice): {
    success: boolean
    ending: Game10Ending
    isVictory: boolean
    message: string
  } {
    const result = confirmFinalDecision(this.state, choice)
    if (!result.success || result.state === this.state) {
      return {
        success: false,
        ending: result.ending,
        isVictory: result.isVictory,
        message: result.message,
      }
    }
    this.state = {
      ...this.state,
      ...result.state,
      lastMessage: result.message,
    }
    this.emitChange()
    return {
      success: true,
      ending: result.ending,
      isVictory: result.isVictory,
      message: result.message,
    }
  }

  // --- Investigation & Artifact Examination (Steps 2.3 & 2.4) ---
  public isArtifactExamined(artifactId: string): boolean {
    return this.state.examinedArtifactIds.includes(artifactId)
  }

  public getExaminedArtifactCount(): number {
    return this.state.examinedArtifactIds.length
  }

  public interact(): boolean {
    if (
      this.state.interactionStatus !== 'exploring' ||
      this.state.isJournalOpen ||
      this.state.isReconstructionOpen ||
      this.state.verdictPhase !== 'closed' ||
      !this.state.proximity.activeObject
    ) {
      return false
    }

    const targetObj = this.state.proximity.activeObject
    if (targetObj.id === 'obj_core_memory_matrix') {
      return this.openVerdictTerminal()
    }
    const isNewArtifact = !this.state.examinedArtifactIds.includes(targetObj.id)
    const nextExamined = isNewArtifact
      ? [...this.state.examinedArtifactIds, targetObj.id]
      : this.state.examinedArtifactIds

    const mappedEvidenceId = getEvidenceIdForArtifact(targetObj.id)
    const isNewEvidence =
      mappedEvidenceId !== undefined &&
      !this.state.collectedEvidenceIds.includes(mappedEvidenceId)
    const nextCollectedEvidence = isNewEvidence
      ? [...this.state.collectedEvidenceIds, mappedEvidenceId]
      : this.state.collectedEvidenceIds

    this.state = {
      ...this.state,
      interactionStatus: 'inspecting',
      inspectingObject: targetObj,
      examinedArtifactIds: nextExamined,
      justDiscoveredArtifactId: isNewArtifact ? targetObj.id : null,
      collectedEvidenceIds: nextCollectedEvidence,
      justDiscoveredEvidenceId: isNewEvidence ? mappedEvidenceId : null,
    }
    this.emitChange()
    return true
  }

  public closeInspection(): boolean {
    if (this.state.interactionStatus !== 'inspecting') {
      return false
    }

    const { nearest, distance } = findNearestInteractable(this.state.playerPosition)
    const nextProximity: Game10ProximityState = nearest
      ? {
          targetId: nearest.id,
          targetName: nearest.name,
          distance,
          promptText: buildArtifactPromptText(nearest, this.state.examinedArtifactIds),
          activeObject: nearest,
        }
      : {
          targetId: null,
          targetName: null,
          distance: Infinity,
          promptText: null,
          activeObject: null,
        }

    this.state = {
      ...this.state,
      interactionStatus: 'exploring',
      inspectingObject: null,
      justDiscoveredArtifactId: null,
      justDiscoveredEvidenceId: null,
      proximity: nextProximity,
    }
    this.emitChange()
    return true
  }

  // --- Exploration Evidence Journal (Step 2.5) ---
  public isJournalEvidenceCollected(evidenceId: Game10JournalEvidenceId): boolean {
    return this.state.collectedEvidenceIds.includes(evidenceId)
  }

  public getCollectedEvidenceCount(): number {
    return this.state.collectedEvidenceIds.length
  }

  public getCollectedEvidenceByWing(
    wingId: Game10AreaId
  ): readonly Game10JournalEvidenceEntry[] {
    return getJournalEvidenceForWing(wingId).filter((entry) =>
      this.state.collectedEvidenceIds.includes(entry.id)
    )
  }

  public openJournal(): boolean {
    if (
      !this.state.isActive ||
      this.state.interactionStatus !== 'exploring' ||
      this.state.isJournalOpen ||
      this.state.isReconstructionOpen ||
      this.state.verdictPhase !== 'closed'
    ) {
      return false
    }

    this.state = {
      ...this.state,
      isJournalOpen: true,
    }
    this.emitChange()
    return true
  }

  public closeJournal(): boolean {
    if (!this.state.isJournalOpen) {
      return false
    }

    this.state = {
      ...this.state,
      isJournalOpen: false,
    }
    this.emitChange()
    return true
  }

  public toggleJournal(): boolean {
    if (this.state.isJournalOpen) {
      return this.closeJournal()
    }
    return this.openJournal()
  }

  // --- Forensic Reconstruction Console (Step 2.6) ---
  public openReconstruction(): boolean {
    if (
      !this.state.isActive ||
      this.state.interactionStatus !== 'exploring' ||
      this.state.isReconstructionOpen ||
      (this.state.verdictPhase !== 'closed' && this.state.verdictPhase !== 'locked_notice')
    ) {
      return false
    }

    this.state = {
      ...this.state,
      isJournalOpen: false,
      verdictPhase: 'closed',
      isReconstructionOpen: true,
    }
    this.emitChange()
    return true
  }

  public closeReconstruction(): boolean {
    if (!this.state.isReconstructionOpen) {
      return false
    }

    this.state = {
      ...this.state,
      isReconstructionOpen: false,
    }
    this.emitChange()
    return true
  }

  public toggleReconstruction(): boolean {
    if (this.state.isReconstructionOpen) {
      return this.closeReconstruction()
    }
    return this.openReconstruction()
  }

  public placeEvidenceInSlot(
    slotId: Game10TimelineSlotId,
    evidenceId: Game10JournalEvidenceId
  ): boolean {
    if (
      !CANONICAL_TIMELINE_SLOTS.some((s) => s.id === slotId) ||
      !this.state.collectedEvidenceIds.includes(evidenceId)
    ) {
      return false
    }

    const nextPlacements: Game10TimelinePlacements = { ...this.state.timelinePlacements }
    // Prevent same evidence from occupying multiple slots simultaneously
    for (const key of Object.keys(nextPlacements) as Game10TimelineSlotId[]) {
      if (nextPlacements[key] === evidenceId) {
        delete nextPlacements[key]
      }
    }
    nextPlacements[slotId] = evidenceId

    this.state = {
      ...this.state,
      timelinePlacements: nextPlacements,
      reconstructionStatus: 'idle',
      reconstructionFeedback: null,
    }
    this.emitChange()
    return true
  }

  public clearTimelineSlot(slotId: Game10TimelineSlotId): boolean {
    if (this.state.timelinePlacements[slotId] === undefined) {
      return false
    }

    const nextPlacements: Game10TimelinePlacements = { ...this.state.timelinePlacements }
    delete nextPlacements[slotId]

    this.state = {
      ...this.state,
      timelinePlacements: nextPlacements,
      reconstructionStatus: 'idle',
      reconstructionFeedback: null,
    }
    this.emitChange()
    return true
  }

  public selectCausalPivot(causalId: Game10CausalPivotId): void {
    if (this.state.selectedCausalPivotId === causalId) return
    this.state = {
      ...this.state,
      selectedCausalPivotId: causalId,
      reconstructionStatus: 'idle',
      reconstructionFeedback: null,
    }
    this.emitChange()
  }

  public selectReconstructionTheory(theoryId: Game10TheoryId): void {
    if (this.state.selectedTheoryId === theoryId) return
    this.state = {
      ...this.state,
      selectedTheoryId: theoryId,
      reconstructionStatus: 'idle',
      reconstructionFeedback: null,
    }
    this.emitChange()
  }

  public submitReconstruction(): Game10ReconstructionFeedback {
    const result = validateReconstruction(
      this.state.timelinePlacements,
      this.state.selectedCausalPivotId,
      this.state.selectedTheoryId,
      this.state.collectedEvidenceIds
    )

    this.state = {
      ...this.state,
      reconstructionStatus: result.status,
      reconstructionFeedback: result,
      reconstructionAttempts: this.state.reconstructionAttempts + 1,
    }
    this.emitChange()
    return result
  }

  // --- Final Verdict & Ending Cinematic (Step 2.7) ---
  public isCoreVerdictUnlocked(): boolean {
    return this.state.reconstructionStatus === 'validated'
  }

  public openVerdictTerminal(): boolean {
    if (
      !this.state.isActive ||
      this.state.interactionStatus !== 'exploring' ||
      this.state.isFinalDecisionConfirmed ||
      this.state.verdictPhase === 'cinematic' ||
      this.state.verdictPhase === 'resolved'
    ) {
      return false
    }

    if (this.state.reconstructionStatus !== 'validated') {
      this.state = {
        ...this.state,
        isJournalOpen: false,
        isReconstructionOpen: false,
        verdictPhase: 'locked_notice',
      }
      this.emitChange()
      return true
    }

    this.state = {
      ...this.state,
      isJournalOpen: false,
      isReconstructionOpen: false,
      currentStage: 'final_decision',
      verdictPhase: 'selecting',
    }
    this.emitChange()
    return true
  }

  public closeVerdictTerminal(): boolean {
    if (
      this.state.verdictPhase !== 'locked_notice' &&
      this.state.verdictPhase !== 'selecting' &&
      this.state.verdictPhase !== 'confirming'
    ) {
      return false
    }

    this.state = {
      ...this.state,
      verdictPhase: 'closed',
    }
    this.emitChange()
    return true
  }

  public selectVerdictChoice(choice: FinalDecisionChoice): boolean {
    if (
      (this.state.verdictPhase !== 'selecting' && this.state.verdictPhase !== 'confirming') ||
      this.state.isFinalDecisionConfirmed
    ) {
      return false
    }

    const def = getFinalDecisionDefinition(choice)
    if (!def) {
      return false
    }

    this.state = {
      ...this.state,
      selectedFinalChoice: choice,
      finalDecision: choice,
      verdictPhase: 'selecting',
    }
    this.emitChange()
    return true
  }

  public cancelVerdictSelection(): boolean {
    if (
      (this.state.verdictPhase !== 'selecting' && this.state.verdictPhase !== 'confirming') ||
      this.state.isFinalDecisionConfirmed
    ) {
      return false
    }

    if (this.state.verdictPhase === 'confirming') {
      this.state = {
        ...this.state,
        verdictPhase: 'selecting',
      }
      this.emitChange()
      return true
    }

    if (this.state.selectedFinalChoice === null && this.state.finalDecision === null) {
      return false
    }

    this.state = {
      ...this.state,
      selectedFinalChoice: null,
      finalDecision: null,
    }
    this.emitChange()
    return true
  }

  public requestVerdictConfirmation(): boolean {
    if (
      this.state.verdictPhase !== 'selecting' ||
      this.state.selectedFinalChoice === null ||
      this.state.isFinalDecisionConfirmed
    ) {
      return false
    }

    this.state = {
      ...this.state,
      verdictPhase: 'confirming',
    }
    this.emitChange()
    return true
  }

  public confirmVerdictChoice(): boolean {
    if (
      !this.state.isActive ||
      this.state.reconstructionStatus !== 'validated' ||
      this.state.verdictPhase !== 'confirming' ||
      this.state.selectedFinalChoice === null ||
      this.state.isFinalDecisionConfirmed
    ) {
      return false
    }

    const def = getFinalDecisionDefinition(this.state.selectedFinalChoice)
    if (!def) {
      return false
    }

    this.clearCinematicTimer()
    const token = this.cinematicRunToken

    this.state = {
      ...this.state,
      isFinalDecisionConfirmed: true,
      ending: def.ending,
      currentStage: 'ending',
      verdictPhase: 'cinematic',
      cinematicBeat: 0,
      lastMessage: def.narrativeOutcome,
    }
    this.emitChange()

    const scheduleBeat = (delayMs: number, onTick: () => void) => {
      this.cinematicTimerId = setTimeout(() => {
        if (
          token !== this.cinematicRunToken ||
          !this.state.isActive ||
          this.state.verdictPhase !== 'cinematic'
        ) {
          return
        }
        onTick()
      }, delayMs)
    }

    scheduleBeat(1500, () => {
      this.state = { ...this.state, cinematicBeat: 1 }
      this.emitChange()
      scheduleBeat(1500, () => {
        this.state = { ...this.state, cinematicBeat: 2 }
        this.emitChange()
        scheduleBeat(1500, () => {
          this.cinematicTimerId = null
          this.state = {
            ...this.state,
            verdictPhase: 'resolved',
            isGameCompleted: true,
          }
          this.emitChange()
        })
      })
    })

    return true
  }

  // --- Progression to Game 11 ---
  public proceedToGame11 = (): void => {
    if (
      !this.state.isFinalDecisionConfirmed ||
      this.state.ending !== 'ending_remember' ||
      !this.state.isGameCompleted ||
      this.state.verdictPhase === 'cinematic' ||
      this.state.hasTriggeredGame11Transition
    ) {
      return
    }

    this.state = {
      ...this.state,
      hasTriggeredGame11Transition: true,
    }
    this.emitChange()

    if (this.onCompleteCallback) {
      this.onCompleteCallback()
    }
  }

  // --- Clean Reset ---
  public resetGame = (): void => {
    this.clearCinematicTimer()
    const base = resetGame10State(this.state)
    this.state = {
      ...base,
      isActive: true,
      lastMessage: null,
      currentAreaId: 'hall_of_mirrors',
      playerPosition: { x: INITIAL_GAME10_POS[0], z: INITIAL_GAME10_POS[2] },
      interactionStatus: 'exploring',
      proximity: {
        targetId: null,
        targetName: null,
        distance: Infinity,
        promptText: null,
        activeObject: null,
      },
      inspectingObject: null,
      examinedArtifactIds: [],
      justDiscoveredArtifactId: null,
      collectedEvidenceIds: [],
      justDiscoveredEvidenceId: null,
      isJournalOpen: false,
      isReconstructionOpen: false,
      timelinePlacements: {},
      selectedCausalPivotId: null,
      selectedTheoryId: null,
      reconstructionStatus: 'idle',
      reconstructionFeedback: null,
      reconstructionAttempts: 0,
      verdictPhase: 'closed',
      cinematicBeat: 0,
      hasTriggeredGame11Transition: false,
    }
    this.emitChange()
  }
}

export const forgottenGameStore = new ForgottenGameStore()

export function useForgottenGameStore(): ForgottenGameStoreState {
  return useSyncExternalStore(
    forgottenGameStore.subscribe,
    forgottenGameStore.getSnapshot
  )
}
