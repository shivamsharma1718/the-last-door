/**
 * Game 11: THE LAST DOOR - 3D Echo Entity & AI Frame Driver
 *
 * Responsibilities:
 * - Renders the 3D Echo threat entity inside the arena.
 * - Drives stepEchoAI() in useFrame using mutable refs (zero 60Hz React rerenders).
 * - Owns PositionSampler registration/identity-checked cleanup.
 * - Sole owner of tickLureTimers() (10Hz + immediate expiry flush).
 * - Immediate store sync on catch, doorway victory, AI state, or threat changes (0.25s heartbeat).
 */

import React, { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { EchoAIState, Point2D, ThreatProximityLevel } from './game11Types'
import { INITIAL_ECHO_POS, INITIAL_GAME11_POS } from './game11Types'
import {
  distance2D,
  getThreatLevelForDistance,
  hasPlayerCrossedLastDoor,
  isEchoCatchingPlayer,
  LAST_DOOR_STATIC_OBSTACLES,
} from './game11Logic'
import {
  createInitialEchoRuntimeState,
  stepEchoAI,
  type EchoRuntimeState,
} from './echoAI'
import { theLastDoorStore, useTheLastDoorStore } from './theLastDoorStore'

export interface TheLastDoorEchoProps {
  playerPosRef: React.MutableRefObject<Point2D>
}

const STATE_COLORS: Record<EchoAIState, string> = {
  patrol: '#38bdf8',
  investigate: '#f59e0b',
  pursue: '#ef4444',
  lured: '#a78bfa',
}

export const TheLastDoorEcho: React.FC<TheLastDoorEchoProps> = ({
  playerPosRef,
}) => {
  const { isActive, resetCounter } = useTheLastDoorStore()

  const groupRef = useRef<THREE.Group>(null!)
  const bodyRef = useRef<THREE.Group>(null!)
  const coreMatRef = useRef<THREE.MeshStandardMaterial>(null!)
  const sensorMatRef = useRef<THREE.MeshStandardMaterial>(null!)

  const runtimeRef = useRef<EchoRuntimeState>(createInitialEchoRuntimeState())
  const echoPosRef = useRef<Point2D>({ ...INITIAL_ECHO_POS })
  const prevPlayerPosRef = useRef<Point2D>({
    x: INITIAL_GAME11_POS[0],
    z: INITIAL_GAME11_POS[2],
  })
  const skipNextSpeedCheckRef = useRef<boolean>(true)
  const lureTickAccumRef = useRef<number>(0)
  const positionHeartbeatRef = useRef<number>(0)
  const lastSyncedAIStateRef = useRef<EchoAIState>('patrol')
  const lastSyncedThreatRef = useRef<ThreatProximityLevel>('clear')
  const prevResetCounterRef = useRef<number>(resetCounter)

  //Register PositionSampler when active and unregister safely with identity checked
  useEffect(() => {
    if (!isActive) return

    const sampler = () => ({
      playerPos: { ...playerPosRef.current },
      echoPos: { ...echoPosRef.current },
    })

    theLastDoorStore.registerPositionSampler(sampler)
    return () => {
      theLastDoorStore.unregisterPositionSampler(sampler)
    }
  }, [isActive, playerPosRef])

  // Reset Echo runtime & position tracking on resetCounter change
  useEffect(() => {
    if (prevResetCounterRef.current === resetCounter) return
    prevResetCounterRef.current = resetCounter

    runtimeRef.current = createInitialEchoRuntimeState()
    echoPosRef.current = { ...INITIAL_ECHO_POS }
    playerPosRef.current = {
      x: INITIAL_GAME11_POS[0],
      z: INITIAL_GAME11_POS[2],
    }
    prevPlayerPosRef.current = {
      x: INITIAL_GAME11_POS[0],
      z: INITIAL_GAME11_POS[2],
    }
    skipNextSpeedCheckRef.current = true
    lureTickAccumRef.current = 0
    positionHeartbeatRef.current = 0
    lastSyncedAIStateRef.current = 'patrol'
    lastSyncedThreatRef.current = 'clear'

    if (groupRef.current) {
      groupRef.current.position.set(INITIAL_ECHO_POS.x, 0, INITIAL_ECHO_POS.z)
      groupRef.current.rotation.y = 0
    }
  }, [resetCounter, playerPosRef])

  useFrame(({ camera, clock }, delta) => {
    const state = theLastDoorStore.getSnapshot()
    const isTerminal =
      state.status === 'failed' ||
      state.status === 'victory_cinematic' ||
      state.status === 'completed'

    if (!state.isActive || isTerminal) {
      return
    }

    const dt = Math.min(delta, 0.1)

    // 1. Read authoritative player position and derive speed from frame displacement
    const currPlayerPos: Point2D = {
      x: camera.position.x,
      z: camera.position.z,
    }
    playerPosRef.current = currPlayerPos

    let playerSpeed = 0
    if (skipNextSpeedCheckRef.current || dt <= 1e-6) {
      skipNextSpeedCheckRef.current = false
    } else {
      playerSpeed = distance2D(currPlayerPos, prevPlayerPosRef.current) / dt
    }
    prevPlayerPosRef.current = currPlayerPos

    // 2. Sole owner of tickLureTimers (10Hz throttled, immediate flush on expiry)
    if (state.activeLure !== null || state.lureCooldownRemaining > 0) {
      lureTickAccumRef.current += dt
      const expiringNow =
        state.activeLure !== null &&
        state.activeLure.remainingSeconds - lureTickAccumRef.current <= 0
      if (lureTickAccumRef.current >= 0.1 || expiringNow) {
        const flushDt = lureTickAccumRef.current
        lureTickAccumRef.current = 0
        theLastDoorStore.tickLureTimers(flushDt)
      }
    } else {
      lureTickAccumRef.current = 0
    }

    // 3. Step Echo AI state machine & substepped collision movement
    const latestState = theLastDoorStore.getSnapshot()
    const runtime = stepEchoAI(
      runtimeRef.current,
      {
        isActive: latestState.isActive,
        status: latestState.status,
        playerPos: currPlayerPos,
        playerSpeed,
        stabilizedCount: latestState.stabilizedAnchorIds.length,
        activeLure: latestState.activeLure,
        pendingAcousticPings: latestState.pendingAcousticPings,
      },
      dt
    )
    echoPosRef.current = runtime.position

    if (
      latestState.pendingAcousticPings.length > 0 &&
      runtime.lastProcessedPingSeq > 0
    ) {
      theLastDoorStore.consumeAcousticPings(runtime.lastProcessedPingSeq)
    }

    // 4. Synchronize 3D visual transform and state feedback
    if (groupRef.current) {
      groupRef.current.position.set(runtime.position.x, 0, runtime.position.z)
      groupRef.current.rotation.y = runtime.headingRad
    }

    const t = clock.getElapsedTime()
    if (bodyRef.current) {
      const hoverSpeed = runtime.aiState === 'pursue' ? 5.5 : 2.2
      bodyRef.current.position.y = Math.sin(t * hoverSpeed) * 0.06
    }

    const activeColor = STATE_COLORS[runtime.aiState]
    if (coreMatRef.current) {
      coreMatRef.current.color.set(activeColor)
      coreMatRef.current.emissive.set(activeColor)
      coreMatRef.current.emissiveIntensity =
        runtime.aiState === 'pursue' ? 2.2 + Math.sin(t * 10) * 0.4 : 1.15
    }
    if (sensorMatRef.current) {
      sensorMatRef.current.color.set(activeColor)
      sensorMatRef.current.emissive.set(activeColor)
    }

    // 5. Immediate store sync on catch,  victory, AI/threat   change,or 0.25s  heartbeat
    const dist = distance2D(runtime.position, currPlayerPos)
    const threat = getThreatLevelForDistance(dist)
    const caughtNow = isEchoCatchingPlayer(
      runtime.position,
      currPlayerPos,
      LAST_DOOR_STATIC_OBSTACLES
    )
    const crossedNow =
      latestState.status === 'door_unsealed' &&
      hasPlayerCrossedLastDoor(
        currPlayerPos,
        latestState.stabilizedAnchorIds.length
      )

    positionHeartbeatRef.current += dt

    if (
      caughtNow ||
      crossedNow ||
      runtime.aiState !== lastSyncedAIStateRef.current ||
      threat !== lastSyncedThreatRef.current ||
      positionHeartbeatRef.current >= 0.25
    ) {
      positionHeartbeatRef.current = 0
      lastSyncedAIStateRef.current = runtime.aiState
      lastSyncedThreatRef.current = threat
      theLastDoorStore.updatePositionsAndCheck(
        currPlayerPos,
        runtime.position,
        runtime.aiState
      )
    }
  })

  return (
    <group
      ref={groupRef}
      name="the-last-door-echo"
      position={[INITIAL_ECHO_POS.x, 0, INITIAL_ECHO_POS.z]}
    >
      <group ref={bodyRef}>
        {/* Ground Shadow / Acoustic Ring */}
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.36, 0.45, 24]} />
          <meshBasicMaterial color="#0f172a" transparent opacity={0.75} />
        </mesh>

        {/* Lower Acoustic Shroud */}
        <mesh position={[0, 0.75, 0]} castShadow>
          <cylinderGeometry args={[0.24, 0.38, 1.3, 16]} />
          <meshStandardMaterial
            color="#0b111d"
            roughness={0.55}
            metalness={0.6}
          />
        </mesh>

        {/* Central Resonant Core */}
        <mesh position={[0, 1.45, 0]} castShadow>
          <octahedronGeometry args={[0.28, 1]} />
          <meshStandardMaterial
            ref={coreMatRef}
            color="#38bdf8"
            emissive="#38bdf8"
            emissiveIntensity={1.15}
            roughness={0.25}
          />
        </mesh>

        {/* Forward Directional Sensor Visor (+Z local forward matching Math.atan2(dx, dz)) */}
        <mesh position={[0, 1.82, 0.14]} castShadow>
          <boxGeometry args={[0.26, 0.12, 0.22]} />
          <meshStandardMaterial
            ref={sensorMatRef}
            color="#38bdf8"
            emissive="#38bdf8"
            emissiveIntensity={1.6}
            roughness={0.2}
          />
        </mesh>
      </group>
    </group>
  )
}
