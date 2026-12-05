/**
 * Game 11: THE LAST DOOR - Atmospheric 3D Lighting & Fog
 * Theme: Final Threshold, Acoustic Stealth, Containment Seal.
 *
 * Lighting zones:
 * - Deep cold void background (#03060d) and depth fog (near: 4.0m, far: 32.0m).
 * - South Airlock Entry: cool slate/cyan threshold fill.
 * - Central Rotunda: overhead hub fill + Emergency Recharge Pedestal beacon.
 * - West Wing (Cryo Conduit): cold cyan/ice illumination + Anchor 01 status light.
 * - East Wing (Acoustic Vault): deep violet/indigo illumination + Anchor 02 status light.
 * - North Seal Approach: hydraulic amber/steel illumination + Anchor 03 status light.
 * - The Last Door Threshold: crimson containment light when sealed, warm dawn light when unsealed.
 */

import React, { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useTheLastDoorStore } from './theLastDoorStore'

export const LAST_DOOR_FOG_NEAR = 4.0
export const LAST_DOOR_FOG_FAR = 32.0

export const TheLastDoorLighting: React.FC = () => {
  const rechargeLightRef = useRef<THREE.PointLight>(null!)
  const doorThresholdLightRef = useRef<THREE.PointLight>(null!)
  const dawnBayLightRef = useRef<THREE.PointLight>(null!)

  const { status, anchors, hasUsedEmergencyRecharge } = useTheLastDoorStore()

  const isDoorUnsealed =
    status === 'door_unsealed' ||
    status === 'victory_cinematic' ||
    status === 'completed'

  const westStabilized = anchors.anchor_west_cryo.isStabilized
  const eastStabilized = anchors.anchor_east_acoustic.isStabilized
  const northStabilized = anchors.anchor_north_hydraulic.isStabilized

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()

    if (rechargeLightRef.current) {
      rechargeLightRef.current.intensity = hasUsedEmergencyRecharge
        ? 0.18
        : 0.95 + Math.sin(t * 2.4) * 0.25
    }

    if (doorThresholdLightRef.current) {
      if (isDoorUnsealed) {
        doorThresholdLightRef.current.intensity = 1.6 + Math.sin(t * 1.8) * 0.2
      } else {
        doorThresholdLightRef.current.intensity = 0.85 + Math.sin(t * 3.2) * 0.25
      }
    }

    if (dawnBayLightRef.current) {
      dawnBayLightRef.current.intensity = isDoorUnsealed
        ? 2.2 + Math.sin(t * 1.5) * 0.15
        : 0.08
    }
  })

  return (
    <group name="the-last-door-lighting">
      {/* Deep void background & calibrated depth fog */}
      <color attach="background" args={[isDoorUnsealed ? '#070c16' : '#03060d']} />
      <fog
        attach="fog"
        args={[
          isDoorUnsealed ? '#070c16' : '#03060d',
          LAST_DOOR_FOG_NEAR,
          LAST_DOOR_FOG_FAR,
        ]}
      />

      {/* Global low-intensity brutalist ambient fill */}
      <ambientLight color="#0c1526" intensity={0.34} />
      <hemisphereLight args={['#1e293b', '#05080f', 0.28]} />

      {/* ===================================================================
          1. SOUTH AIRLOCK ENTRY (Z = 20.0)
          =================================================================== */}
      <pointLight
        position={[0, 4.2, 20.0]}
        color="#64748b"
        intensity={0.75}
        distance={11.0}
        decay={2}
      />
      <pointLight
        position={[0, 4.2, 12.0]}
        color="#38bdf8"
        intensity={0.6}
        distance={11.0}
        decay={2}
      />

      {/* ===================================================================
          2. CENTRAL ROTUNDA & EMERGENCY RECHARGE PEDESTAL (Z = 0.0)
          =================================================================== */}
      <pointLight
        position={[0, 4.8, 0.0]}
        color="#475569"
        intensity={0.85}
        distance={14.0}
        decay={2}
      />
      <pointLight
        ref={rechargeLightRef}
        position={[0, 1.65, 0.0]}
        color={hasUsedEmergencyRecharge ? '#334155' : '#38bdf8'}
        intensity={hasUsedEmergencyRecharge ? 0.18 : 1.0}
        distance={7.5}
        decay={2}
      />

      {/* ===================================================================
          3. WEST WING — CRYO CONDUIT (X = -14.0, Z = 6.0)
          =================================================================== */}
      <pointLight
        position={[-11.5, 3.8, 6.0]}
        color="#0ea5e9"
        intensity={0.7}
        distance={10.5}
        decay={2}
      />
      <pointLight
        position={[-16.0, 2.6, 6.0]}
        color={westStabilized ? '#10b981' : '#38bdf8'}
        intensity={westStabilized ? 1.35 : 0.95}
        distance={9.0}
        decay={2}
      />

      {/* ===================================================================
          4. EAST WING — ACOUSTIC VAULT (X = 14.0, Z = 6.0)
          =================================================================== */}
      <pointLight
        position={[11.5, 3.8, 6.0]}
        color="#818cf8"
        intensity={0.7}
        distance={10.5}
        decay={2}
      />
      <pointLight
        position={[16.0, 2.6, 6.0]}
        color={eastStabilized ? '#10b981' : '#a78bfa'}
        intensity={eastStabilized ? 1.35 : 0.95}
        distance={9.0}
        decay={2}
      />

      {/* ===================================================================
          5. NORTH SEAL APPROACH — HYDRAULIC CONDUIT (Z = -14.0)
          =================================================================== */}
      <pointLight
        position={[0, 4.6, -9.0]}
        color="#64748b"
        intensity={0.65}
        distance={11.0}
        decay={2}
      />
      <pointLight
        position={[0, 2.6, -14.0]}
        color={northStabilized ? '#10b981' : '#f59e0b'}
        intensity={northStabilized ? 1.35 : 0.95}
        distance={9.5}
        decay={2}
      />

      {/* ===================================================================
          6. THE LAST DOOR & NORTH DAWN THRESHOLD BAY (Z = -22.0 to -24.3)
          =================================================================== */}
      <pointLight
        ref={doorThresholdLightRef}
        position={[0, 3.6, -20.8]}
        color={isDoorUnsealed ? '#fde68a' : '#ef4444'}
        intensity={isDoorUnsealed ? 1.6 : 0.85}
        distance={11.0}
        decay={2}
      />
      <pointLight
        ref={dawnBayLightRef}
        position={[0, 3.8, -23.2]}
        color="#fef3c7"
        intensity={isDoorUnsealed ? 2.2 : 0.08}
        distance={10.0}
        decay={2}
      />
    </group>
  )
}
