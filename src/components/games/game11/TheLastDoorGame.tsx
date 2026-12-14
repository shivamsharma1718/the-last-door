/**
 * Game 11: THE LAST DOOR - Runtime Coordinator
 *
 * Mounts PlayerControls, TheLastDoorArena, and TheLastDoorEcho as siblings
 * in deterministic frame-execution order, manages activation/deactivation,
 * and handles KeyF lure deployment.
 */

import React, { useCallback, useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { PlayerControls } from '../../canvas/PlayerControls'
import { TheLastDoorArena, constrainLastDoorPosition } from './TheLastDoorArena'
import { TheLastDoorEcho } from './TheLastDoorEcho'
import type { NearbyInteractable, Point2D } from './game11Types'
import {
  EMERGENCY_RECHARGE_POS,
  EMERGENCY_RECHARGE_RADIUS,
  INITIAL_GAME11_LOOK,
  INITIAL_GAME11_POS,
  PLAYER_RADIUS,
} from './game11Types'
import { CANONICAL_ANCHORS, distance2D } from './game11Logic'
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

  // Unified Game 11 keyboard handler (calibrating vs. exploring/door_unsealed)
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

      const snapshot = theLastDoorStore.getSnapshot()
      if (!snapshot.isActive) return
      if (
        snapshot.status === 'failed' ||
        snapshot.status === 'victory_cinematic' ||
        snapshot.status === 'completed'
      ) {
        return
      }

      if (snapshot.status === 'calibrating' && snapshot.activeAnchorId !== null) {
        switch (e.code) {
          case 'Digit1':
          case 'Numpad1':
            e.preventDefault()
            theLastDoorStore.cycleAnchorNode(snapshot.activeAnchorId, 0)
            return
          case 'Digit2':
          case 'Numpad2':
            e.preventDefault()
            theLastDoorStore.cycleAnchorNode(snapshot.activeAnchorId, 1)
            return
          case 'Digit3':
          case 'Numpad3':
            e.preventDefault()
            theLastDoorStore.cycleAnchorNode(snapshot.activeAnchorId, 2)
            return
          case 'Space':
          case 'Enter':
            e.preventDefault()
            theLastDoorStore.lockAnchor(snapshot.activeAnchorId)
            return
          case 'Escape':
            e.preventDefault()
            theLastDoorStore.abortCalibration()
            return
        }
        return
      }

      if (snapshot.status === 'exploring' || snapshot.status === 'door_unsealed') {
        if (e.code === 'KeyE') {
          const nearby = snapshot.nearbyInteractable
          if (nearby?.kind === 'anchor') {
            theLastDoorStore.startCalibration(nearby.anchorId)
          } else if (nearby?.kind === 'recharge') {
            theLastDoorStore.useEmergencyRecharge()
          }
          return
        }
        if (e.code === 'KeyF') {
          theLastDoorStore.deployLure()
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  // Edge-triggered proximity detection for HUD interaction prompt
  useFrame(({ camera }) => {
    const snapshot = theLastDoorStore.getSnapshot()
    if (
      !snapshot.isActive ||
      (snapshot.status !== 'exploring' && snapshot.status !== 'door_unsealed')
    ) {
      return
    }

    const pos: Point2D = { x: camera.position.x, z: camera.position.z }
    let nextNearby: NearbyInteractable | null = null
    let bestAnchorDist = Infinity

    for (const anchor of CANONICAL_ANCHORS) {
      if (snapshot.anchors[anchor.id].isStabilized) continue
      const d = distance2D(pos, anchor.position)
      if (d <= anchor.interactionRadius && d < bestAnchorDist) {
        bestAnchorDist = d
        nextNearby = {
          kind: 'anchor',
          anchorId: anchor.id,
          label: anchor.name,
        }
      }
    }

    if (
      nextNearby === null &&
      snapshot.stabilizedAnchorIds.length >= 2 &&
      !snapshot.hasUsedEmergencyRecharge &&
      distance2D(pos, EMERGENCY_RECHARGE_POS) <= EMERGENCY_RECHARGE_RADIUS
    ) {
      nextNearby = {
        kind: 'recharge',
        label: 'Emergency Lure Recharge Pedestal',
      }
    }

    theLastDoorStore.setNearbyInteractable(nextNearby)
  })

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
