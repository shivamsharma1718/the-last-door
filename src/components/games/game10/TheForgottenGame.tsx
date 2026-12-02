/**
 * Game 10: THE FORGOTTEN GAME - 3D Gameplay & Navigation Coordinator
 * Theme: Memory Manipulation, Psychological Horror, Distorted History.
 *
 * Coordinates:
 * - 3D Environment Arena rendering (TheForgottenGameArena)
 * - First-person PlayerControls with sliding AABB collision boundaries
 * - Continuous frame-loop player camera position tracking and area classification
 * - Atmospheric location feedback banner (TheForgottenGameUI)
 * - Safe lifecycle management and reset triggers
 */

import React, { useCallback, useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import { TheForgottenGameArena, constrainForgottenGamePosition } from './TheForgottenGameArena'
import { PlayerControls } from '../../canvas/PlayerControls'
import {
  INITIAL_GAME10_POS,
  INITIAL_GAME10_LOOK,
  GAME10_TOTAL_WIDTH,
  GAME10_TOTAL_DEPTH,
} from './game10Types'
import {
  useForgottenGameStore,
  forgottenGameStore,
} from './forgottenGameStore'
import { TheForgottenGameUI } from './TheForgottenGameUI'

export interface TheForgottenGameProps {
  onComplete?: () => void
}

export const TheForgottenGame: React.FC<TheForgottenGameProps> = ({
  onComplete,
}) => {
  const {
    resetCounter,
    interactionStatus,
    proximity,
    isJournalOpen,
    isReconstructionOpen,
    verdictPhase,
  } = useForgottenGameStore()
  const isExploring =
    interactionStatus === 'exploring' &&
    !isJournalOpen &&
    !isReconstructionOpen &&
    verdictPhase === 'closed'

  // Activate Game 10 store on mount and clean up on unmount
  useEffect(() => {
    forgottenGameStore.setActive(true)
    forgottenGameStore.initFreshRun()
    forgottenGameStore.setOnComplete(onComplete)

    return () => {
      forgottenGameStore.setActive(false)
    }
  }, [onComplete])

  // Prioritized keyboard handler (Verdict/Ending > Reconstruction > Journal > Inspection)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        (e.target instanceof HTMLElement && e.target.isContentEditable)
      ) {
        return
      }

      if (e.code === 'Escape') {
        if (verdictPhase === 'cinematic' || verdictPhase === 'resolved') {
          return
        } else if (verdictPhase === 'confirming') {
          forgottenGameStore.cancelVerdictSelection()
        } else if (verdictPhase === 'selecting' || verdictPhase === 'locked_notice') {
          forgottenGameStore.closeVerdictTerminal()
        } else if (isReconstructionOpen) {
          forgottenGameStore.closeReconstruction()
        } else if (isJournalOpen) {
          forgottenGameStore.closeJournal()
        } else if (interactionStatus === 'inspecting') {
          forgottenGameStore.closeInspection()
        }
      } else if (e.code === 'KeyR') {
        if (
          interactionStatus === 'exploring' &&
          (verdictPhase === 'closed' || verdictPhase === 'locked_notice')
        ) {
          forgottenGameStore.toggleReconstruction()
        }
      } else if (e.code === 'KeyJ') {
        if (
          interactionStatus === 'exploring' &&
          !isReconstructionOpen &&
          verdictPhase === 'closed'
        ) {
          forgottenGameStore.toggleJournal()
        }
      } else if (e.code === 'KeyE') {
        if (isExploring && proximity.promptText) {
          forgottenGameStore.interact()
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [
    interactionStatus,
    isJournalOpen,
    isReconstructionOpen,
    verdictPhase,
    isExploring,
    proximity.promptText,
  ])

  // Sliding AABB collision constraint preventing player from clipping walls or obstacles
  const handleConstrainPosition = useCallback(
    (
      proposed: { x: number; z: number },
      current: { x: number; z: number },
      radius: number
    ) => {
      return constrainForgottenGamePosition(proposed, current, radius)
    },
    []
  )

  // Continuous frame loop for player position and area tracking (active during exploration)
  useFrame(({ camera }) => {
    if (isExploring) {
      forgottenGameStore.updatePlayerPosition({
        x: camera.position.x,
        z: camera.position.z,
      })
    }
  })

  return (
    <group name="the-forgotten-game">
      {/* 3D Physical Brutalist Environment Arena */}
      <TheForgottenGameArena />

      {/* First-person Look & Movement Controls */}
      <PlayerControls
        roomWidth={GAME10_TOTAL_WIDTH}
        roomDepth={GAME10_TOTAL_DEPTH}
        initialPosition={INITIAL_GAME10_POS}
        initialLookAt={INITIAL_GAME10_LOOK}
        playerRadius={0.35}
        enabled={isExploring}
        movementEnabled={isExploring}
        constrainPosition={handleConstrainPosition}
        resetTrigger={resetCounter}
      />

      {/* Exploration HUD & Location Banner Overlay */}
      <TheForgottenGameUI />
    </group>
  )
}
