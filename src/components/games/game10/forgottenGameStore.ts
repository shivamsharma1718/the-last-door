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
} from './game10Types'
import { INITIAL_GAME10_POS } from './game10Types'
import { getForgottenGameArea } from './TheForgottenGameArena'
import { findNearestInteractable } from './interactions/game10InteractionRegistry'
import {
  getEvidenceIdForArtifact,
  getJournalEvidenceForWing,
} from './evidence/game10EvidenceRegistry'
import {
  createInitialGame10State,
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

  constructor() {
    this.state = this.buildInitialState()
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
    this.state = active
      ? {
          ...this.state,
          isActive: true,
        }
      : {
          ...this.state,
          isActive: false,
          isJournalOpen: false,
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
      !this.state.proximity.activeObject
    ) {
      return false
    }

    const targetObj = this.state.proximity.activeObject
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
      this.state.isJournalOpen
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

  // --- Progression to Game 11 ---
  public proceedToGame11 = (): void => {
    if (this.onCompleteCallback) {
      this.onCompleteCallback()
    }
  }

  // --- Clean Reset ---
  public resetGame = (): void => {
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
