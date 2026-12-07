/**
 * Game 11: THE LAST DOOR - Runtime Coordinator
 *
 * Mounts PlayerControls, TheLastDoorArena, and TheLastDoorEcho as siblings
 * in deterministic frame-execution order, manages activation/deactivation,
 * and handles KeyF lure deployment.
 */

import React, { useCallback, useEffect, useRef } from 'react'
import { PlayerControls } from '../../canvas/PlayerControls'
import { TheLastDoorArena, constrainLastDoorPosition } from './TheLastDoorArena'
import { TheLastDoorEcho } from './TheLastDoorEcho'
import type { Point2D } from './game11Types'
import {
  INITIAL_GAME11_LOOK,
  INITIAL_GAME11_POS,
  PLAYER_RADIUS,
} from './game11Types'
import { theLastDoorStore, useTheLastDoorStore } from './theLastDoorStore'

export const TheLastDoorGame: React.FC = () => {
  const { isActive, status, resetCounter } = useTheLastDoorStore()

  const playerPosRef = useRef<Point2D>({
    x: INITIAL_GAME11_POS[0],
    z: INITIAL_GAME11_POS[2],
  })

  const isDoorUnsealed =
    status === 'door_unsealed' ||
    status === 'victory_cinematic' ||
    status === 'completed'
  const isTerminal =
    status === 'failed' ||
    status === 'victory_cinematic' ||
    status === 'completed'

  // Initialize fresh run on mount (sets isActive = true) and deactivate on unmount
  useEffect(() => {
    theLastDoorStore.initFreshRun()
    return () => {
      theLastDoorStore.setActive(false)
    }
  }, [])

  // KeyF lure deployment with strict repeat and editable-element filtering
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement ||
        (e.target instanceof HTMLElement && e.target.isContentEditable)
      ) {
        return
      }
      if (e.code !== 'KeyF') return

      const snapshot = theLastDoorStore.getSnapshot()
      if (
        !snapshot.isActive ||
        (snapshot.status !== 'exploring' && snapshot.status !== 'door_unsealed')
      ) {
        return
      }

      theLastDoorStore.deployLure()
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const handlePlayerPositionChange = useCallback((pos: Point2D) => {
    playerPosRef.current = pos
  }, [])

  const handleConstrainPosition = useCallback(
    (proposed: Point2D, current: Point2D, radius: number) => {
      return constrainLastDoorPosition(proposed, current, radius, isDoorUnsealed)
    },
    [isDoorUnsealed]
  )

  return (
    <>
      <PlayerControls
        initialPosition={INITIAL_GAME11_POS}
        initialLookAt={INITIAL_GAME11_LOOK}
        playerRadius={PLAYER_RADIUS}
        enabled={isActive && !isTerminal && status !== 'calibrating'}
        movementEnabled={status === 'exploring' || status === 'door_unsealed'}
        resetTrigger={resetCounter}
        onPositionChange={handlePlayerPositionChange}
        constrainPosition={handleConstrainPosition}
      />
      <TheLastDoorArena />
      <TheLastDoorEcho playerPosRef={playerPosRef} />
    </>
  )
}
