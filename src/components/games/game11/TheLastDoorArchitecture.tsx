/**
 * Game 11: THE LAST DOOR - Complete 3D Brutalist Architecture & Layout Descriptors
 *
 * Spatial Layout (40.0m x 48.0m):
 * - Central Rotunda + South Entry + North Seal Approach: X in [-7.8, 7.8], Z in [-22.0, 22.8]
 * - West Wing (Cryo Conduit): X in [-19.8, -8.2], Z in [-1.8, 13.8] (Doorway Z in [4.0, 8.0])
 * - East Wing (Acoustic Vault): X in [8.2, 19.8], Z in [-1.8, 13.8] (Doorway Z in [4.0, 8.0])
 * - North Dawn Threshold Bay: X in [-2.8, 2.8], Z in [-24.3, -21.8]
 */

import React, { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { AABB, AnchorId } from './game11Types'
import { DOORWAY_HALF_WIDTH, DOORWAY_PLANE_Z } from './game11Types'
import { useTheLastDoorStore } from './theLastDoorStore'

// ---------------------------------------------------------------------------
// Exported Shared Layout Descriptors (Single Source of Truth for Geometry & Tests)
// ---------------------------------------------------------------------------

export type VisualSolidCategory =
  | 'pillar'
  | 'anchor_pedestal'
  | 'recharge_pedestal'
  | 'divider_wall'
  | 'north_wall'

export interface VisualSolidBox {
  id: string
  aabb: AABB
  height: number
  category: VisualSolidCategory
}

export interface VisualPerimeterWall {
  id: string
  aabb: AABB
  height: number
  zoneId: string
}

export interface VisualOpening {
  id: string
  xRange: readonly [number, number]
  zRange: readonly [number, number]
  lintelMinY: number
}

export const ROTUNDA_CEILING_HEIGHT = 5.5
export const WING_CEILING_HEIGHT = 4.5
export const DIVIDER_LINTEL_MIN_Y = 3.2
export const LAST_DOOR_LINTEL_MIN_Y = 3.6
export const LAST_DOOR_LEAF_TRAVEL_X = 2.4

/**
 * Floor-level solid visual structures whose footprints map to LAST_DOOR_STATIC_OBSTACLES:
 * - Pillars / pedestals: multi-mesh decorative assemblies contained inside one footprint AABB.
 * - Divider walls: 1:1 with LAST_DOOR_STATIC_OBSTACLES.
 * - North Rotunda walls: local visual segments contained inside the full-width [-20, -2.2] / [2.2, 20] collision walls.
 */
export const LAST_DOOR_VISUAL_SOLID_BOXES: readonly VisualSolidBox[] = [
  // Four Central Rotunda Structural Pillars (1.6m x 1.6m)
  {
    id: 'pillar_sw',
    aabb: { minX: -5.3, maxX: -3.7, minZ: 3.2, maxZ: 4.8 },
    height: ROTUNDA_CEILING_HEIGHT,
    category: 'pillar',
  },
  {
    id: 'pillar_se',
    aabb: { minX: 3.7, maxX: 5.3, minZ: 3.2, maxZ: 4.8 },
    height: ROTUNDA_CEILING_HEIGHT,
    category: 'pillar',
  },
  {
    id: 'pillar_nw',
    aabb: { minX: -5.3, maxX: -3.7, minZ: -6.8, maxZ: -5.2 },
    height: ROTUNDA_CEILING_HEIGHT,
    category: 'pillar',
  },
  {
    id: 'pillar_ne',
    aabb: { minX: 3.7, maxX: 5.3, minZ: -6.8, maxZ: -5.2 },
    height: ROTUNDA_CEILING_HEIGHT,
    category: 'pillar',
  },

  // Three Anchor Pedestals (1.4m x 1.4m)
  {
    id: 'anchor_west_cryo',
    aabb: { minX: -16.7, maxX: -15.3, minZ: 5.3, maxZ: 6.7 },
    height: 1.4,
    category: 'anchor_pedestal',
  },
  {
    id: 'anchor_east_acoustic',
    aabb: { minX: 15.3, maxX: 16.7, minZ: 5.3, maxZ: 6.7 },
    height: 1.4,
    category: 'anchor_pedestal',
  },
  {
    id: 'anchor_north_hydraulic',
    aabb: { minX: -0.7, maxX: 0.7, minZ: -14.7, maxZ: -13.3 },
    height: 1.4,
    category: 'anchor_pedestal',
  },

  // Central Emergency Recharge Pedestal (1.2m x 1.2m)
  {
    id: 'emergency_recharge_pedestal',
    aabb: { minX: -0.6, maxX: 0.6, minZ: -0.6, maxZ: 0.6 },
    height: 1.15,
    category: 'recharge_pedestal',
  },

  // West Wing Divider Wall Segments (X = -8.0, doorway Z in [4.0, 8.0])
  {
    id: 'divider_west_north',
    aabb: { minX: -8.2, maxX: -7.8, minZ: -2.0, maxZ: 4.0 },
    height: WING_CEILING_HEIGHT,
    category: 'divider_wall',
  },
  {
    id: 'divider_west_south',
    aabb: { minX: -8.2, maxX: -7.8, minZ: 8.0, maxZ: 14.0 },
    height: WING_CEILING_HEIGHT,
    category: 'divider_wall',
  },

  // East Wing Divider Wall Segments (X = 8.0, doorway Z in [4.0, 8.0])
  {
    id: 'divider_east_north',
    aabb: { minX: 7.8, maxX: 8.2, minZ: -2.0, maxZ: 4.0 },
    height: WING_CEILING_HEIGHT,
    category: 'divider_wall',
  },
  {
    id: 'divider_east_south',
    aabb: { minX: 7.8, maxX: 8.2, minZ: 8.0, maxZ: 14.0 },
    height: WING_CEILING_HEIGHT,
    category: 'divider_wall',
  },

  // North Rotunda Wall Segments flanking The Last Door (Z = -22.0)
  {
    id: 'north_wall_west',
    aabb: { minX: -8.2, maxX: -2.2, minZ: -22.2, maxZ: -21.8 },
    height: ROTUNDA_CEILING_HEIGHT,
    category: 'north_wall',
  },
  {
    id: 'north_wall_east',
    aabb: { minX: 2.2, maxX: 8.2, minZ: -22.2, maxZ: -21.8 },
    height: ROTUNDA_CEILING_HEIGHT,
    category: 'north_wall',
  },
] as const

/**
 * Sealed Last Door barrier footprint matching LAST_DOOR_BARRIER_OBSTACLE.
 */
export const LAST_DOOR_VISUAL_BARRIER_BOX: AABB = {
  minX: -DOORWAY_HALF_WIDTH,
  maxX: DOORWAY_HALF_WIDTH,
  minZ: DOORWAY_PLANE_Z - 0.2,
  maxZ: DOORWAY_PLANE_Z + 0.2,
}

/**
 * Computes the left and right sliding door leaf AABBs for sealed vs. unsealed states.
 * Each leaf is 2.2m wide; when unsealed, each leaf retracts ±2.4m (clearing [-2.2, 2.2] with 4.8m opening).
 */
export function getLastDoorLeafBoxes(isDoorUnsealed: boolean): readonly [AABB, AABB] {
  const offset = isDoorUnsealed ? LAST_DOOR_LEAF_TRAVEL_X : 0
  return [
    {
      minX: -DOORWAY_HALF_WIDTH - offset,
      maxX: 0 - offset,
      minZ: LAST_DOOR_VISUAL_BARRIER_BOX.minZ,
      maxZ: LAST_DOOR_VISUAL_BARRIER_BOX.maxZ,
    },
    {
      minX: 0 + offset,
      maxX: DOORWAY_HALF_WIDTH + offset,
      minZ: LAST_DOOR_VISUAL_BARRIER_BOX.minZ,
      maxZ: LAST_DOOR_VISUAL_BARRIER_BOX.maxZ,
    },
  ]
}

/**
 * Outer perimeter and zone-boundary walls enforced by LAST_DOOR_ZONES containment.
 */
export const LAST_DOOR_PERIMETER_WALLS: readonly VisualPerimeterWall[] = [
  // West Wing (X in [-19.8, -8.2], Z in [-1.8, 13.8])
  {
    id: 'west_wing_outer',
    aabb: { minX: -20.2, maxX: -19.8, minZ: -2.2, maxZ: 14.2 },
    height: WING_CEILING_HEIGHT,
    zoneId: 'west_wing',
  },
  {
    id: 'west_wing_north',
    aabb: { minX: -19.8, maxX: -8.2, minZ: -2.2, maxZ: -1.8 },
    height: WING_CEILING_HEIGHT,
    zoneId: 'west_wing',
  },
  {
    id: 'west_wing_south',
    aabb: { minX: -19.8, maxX: -8.2, minZ: 13.8, maxZ: 14.2 },
    height: WING_CEILING_HEIGHT,
    zoneId: 'west_wing',
  },

  // East Wing (X in [8.2, 19.8], Z in [-1.8, 13.8])
  {
    id: 'east_wing_outer',
    aabb: { minX: 19.8, maxX: 20.2, minZ: -2.2, maxZ: 14.2 },
    height: WING_CEILING_HEIGHT,
    zoneId: 'east_wing',
  },
  {
    id: 'east_wing_north',
    aabb: { minX: 8.2, maxX: 19.8, minZ: -2.2, maxZ: -1.8 },
    height: WING_CEILING_HEIGHT,
    zoneId: 'east_wing',
  },
  {
    id: 'east_wing_south',
    aabb: { minX: 8.2, maxX: 19.8, minZ: 13.8, maxZ: 14.2 },
    height: WING_CEILING_HEIGHT,
    zoneId: 'east_wing',
  },

  // Central Rotunda Side Walls outside Wing spans
  {
    id: 'rotunda_west_north',
    aabb: { minX: -8.2, maxX: -7.8, minZ: -22.2, maxZ: -2.0 },
    height: ROTUNDA_CEILING_HEIGHT,
    zoneId: 'rotunda',
  },
  {
    id: 'rotunda_west_south',
    aabb: { minX: -8.2, maxX: -7.8, minZ: 14.0, maxZ: 23.2 },
    height: ROTUNDA_CEILING_HEIGHT,
    zoneId: 'rotunda',
  },
  {
    id: 'rotunda_east_north',
    aabb: { minX: 7.8, maxX: 8.2, minZ: -22.2, maxZ: -2.0 },
    height: ROTUNDA_CEILING_HEIGHT,
    zoneId: 'rotunda',
  },
  {
    id: 'rotunda_east_south',
    aabb: { minX: 7.8, maxX: 8.2, minZ: 14.0, maxZ: 23.2 },
    height: ROTUNDA_CEILING_HEIGHT,
    zoneId: 'rotunda',
  },

  // South Airlock Wall (inner face Z = 22.8)
  {
    id: 'south_airlock_wall',
    aabb: { minX: -8.2, maxX: 8.2, minZ: 22.8, maxZ: 23.2 },
    height: ROTUNDA_CEILING_HEIGHT,
    zoneId: 'rotunda',
  },

  // North Dawn Threshold Bay (X in [-2.8, 2.8], Z in [-24.3, -21.8])
  {
    id: 'dawn_bay_west',
    aabb: { minX: -3.2, maxX: -2.8, minZ: -24.7, maxZ: -22.2 },
    height: ROTUNDA_CEILING_HEIGHT,
    zoneId: 'dawn_bay',
  },
  {
    id: 'dawn_bay_east',
    aabb: { minX: 2.8, maxX: 3.2, minZ: -24.7, maxZ: -22.2 },
    height: ROTUNDA_CEILING_HEIGHT,
    zoneId: 'dawn_bay',
  },
  {
    id: 'dawn_bay_north',
    aabb: { minX: -3.2, maxX: 3.2, minZ: -24.7, maxZ: -24.3 },
    height: ROTUNDA_CEILING_HEIGHT,
    zoneId: 'dawn_bay',
  },
] as const

/**
 * Walkable doorway openings with overhead lintels only.
 */
export const LAST_DOOR_VISUAL_OPENINGS: readonly VisualOpening[] = [
  {
    id: 'west_divider_doorway',
    xRange: [-8.2, -7.8],
    zRange: [4.0, 8.0],
    lintelMinY: DIVIDER_LINTEL_MIN_Y,
  },
  {
    id: 'east_divider_doorway',
    xRange: [7.8, 8.2],
    zRange: [4.0, 8.0],
    lintelMinY: DIVIDER_LINTEL_MIN_Y,
  },
  {
    id: 'north_last_doorway',
    xRange: [-DOORWAY_HALF_WIDTH, DOORWAY_HALF_WIDTH],
    zRange: [DOORWAY_PLANE_Z - 0.2, DOORWAY_PLANE_Z + 0.2],
    lintelMinY: LAST_DOOR_LINTEL_MIN_Y,
  },
] as const

// ---------------------------------------------------------------------------
// Internal Geometry Helpers
// ---------------------------------------------------------------------------

function boxTransformFromAABB(aabb: AABB, minY: number, maxY: number) {
  const width = aabb.maxX - aabb.minX
  const depth = aabb.maxZ - aabb.minZ
  const height = maxY - minY
  return {
    position: [
      (aabb.minX + aabb.maxX) / 2,
      minY + height / 2,
      (aabb.minZ + aabb.maxZ) / 2,
    ] as [number, number, number],
    args: [width, height, depth] as [number, number, number],
  }
}

const ANCHOR_ACCENT_COLORS: Record<AnchorId, string> = {
  anchor_west_cryo: '#38bdf8',
  anchor_east_acoustic: '#a78bfa',
  anchor_north_hydraulic: '#f59e0b',
}

// ---------------------------------------------------------------------------
// Subcomponents
// ---------------------------------------------------------------------------

const RotundaPillar: React.FC<{ box: VisualSolidBox }> = ({ box }) => {
  const { position, args } = boxTransformFromAABB(box.aabb, 0, box.height)
  const [cx, , cz] = position
  const [w, h, d] = args

  return (
    <group name={box.id} position={[cx, 0, cz]}>
      {/* Main Concrete Column */}
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w - 0.12, h, d - 0.12]} />
        <meshStandardMaterial color="#18202c" roughness={0.85} metalness={0.18} />
      </mesh>
      {/* Base Plinth Collar (fits exact 1.6m x 1.6m footprint) */}
      <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, 0.5, d]} />
        <meshStandardMaterial color="#101620" roughness={0.75} metalness={0.35} />
      </mesh>
      {/* Top Capital Collar */}
      <mesh position={[0, h - 0.22, 0]} receiveShadow>
        <boxGeometry args={[w, 0.44, d]} />
        <meshStandardMaterial color="#101620" roughness={0.75} metalness={0.35} />
      </mesh>
      {/* Vertical Diagnostic Seam Strip */}
      <mesh position={[0, h / 2, cz > 0 ? -d / 2 + 0.04 : d / 2 - 0.04]}>
        <boxGeometry args={[0.08, h - 1.2, 0.04]} />
        <meshStandardMaterial
          color="#334155"
          emissive="#1e293b"
          emissiveIntensity={0.4}
          roughness={0.4}
        />
      </mesh>
    </group>
  )
}

const AnchorPedestal: React.FC<{
  box: VisualSolidBox
  isStabilized: boolean
}> = ({ box, isStabilized }) => {
  const anchorId = box.id as AnchorId
  const { position, args } = boxTransformFromAABB(box.aabb, 0, box.height)
  const [cx, , cz] = position
  const [w, , d] = args
  const accentColor = isStabilized ? '#10b981' : ANCHOR_ACCENT_COLORS[anchorId]

  return (
    <group name={box.id} position={[cx, 0, cz]}>
      {/* Heavy Anchor Plinth (1.4m x 1.4m footprint) */}
      <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, 0.44, d]} />
        <meshStandardMaterial color="#111824" roughness={0.72} metalness={0.45} />
      </mesh>
      {/* Instrument Housing Column */}
      <mesh position={[0, 0.82, 0]} castShadow receiveShadow>
        <boxGeometry args={[w * 0.72, 0.78, d * 0.72]} />
        <meshStandardMaterial color="#1e293b" roughness={0.58} metalness={0.55} />
      </mesh>
      {/* Upper Calibration Cap */}
      <mesh position={[0, 1.28, 0]} castShadow>
        <cylinderGeometry args={[0.38, 0.45, 0.18, 16]} />
        <meshStandardMaterial color="#0f172a" roughness={0.45} metalness={0.68} />
      </mesh>
      {/* Polarity Core Beacon Ring */}
      <mesh position={[0, 1.4, 0]}>
        <torusGeometry args={[0.26, 0.045, 12, 24]} />
        <meshStandardMaterial
          color={accentColor}
          emissive={accentColor}
          emissiveIntensity={isStabilized ? 1.5 : 0.9}
          roughness={0.25}
        />
      </mesh>
    </group>
  )
}

const EmergencyRechargePedestal: React.FC<{
  box: VisualSolidBox
  hasUsedRecharge: boolean
}> = ({ box, hasUsedRecharge }) => {
  const { position, args } = boxTransformFromAABB(box.aabb, 0, box.height)
  const [cx, , cz] = position
  const [w, , d] = args
  const coreColor = hasUsedRecharge ? '#334155' : '#38bdf8'

  return (
    <group name={box.id} position={[cx, 0, cz]}>
      {/* Base Housing (1.2m x 1.2m footprint) */}
      <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, 0.4, d]} />
        <meshStandardMaterial color="#131b28" roughness={0.7} metalness={0.48} />
      </mesh>
      {/* Central Conduit Column */}
      <mesh position={[0, 0.7, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.36, 0.44, 0.62, 16]} />
        <meshStandardMaterial color="#1e293b" roughness={0.5} metalness={0.62} />
      </mesh>
      {/* Acoustic Charge Core */}
      <mesh position={[0, 1.08, 0]}>
        <cylinderGeometry args={[0.24, 0.24, 0.16, 20]} />
        <meshStandardMaterial
          color={coreColor}
          emissive={coreColor}
          emissiveIntensity={hasUsedRecharge ? 0.12 : 1.25}
          roughness={0.2}
        />
      </mesh>
    </group>
  )
}

const LastDoorMonument: React.FC<{
  isDoorUnsealed: boolean
  stabilizedStates: readonly [boolean, boolean, boolean]
}> = ({ isDoorUnsealed, stabilizedStates }) => {
  const leftLeafRef = useRef<THREE.Mesh>(null!)
  const rightLeafRef = useRef<THREE.Mesh>(null!)

  const leafHeight = LAST_DOOR_LINTEL_MIN_Y
  const leafWidth = DOORWAY_HALF_WIDTH
  const leafDepth = 0.36

  useFrame((_, delta) => {
    const targetOffset = isDoorUnsealed ? LAST_DOOR_LEAF_TRAVEL_X : 0
    const leftTargetX = -DOORWAY_HALF_WIDTH / 2 - targetOffset
    const rightTargetX = DOORWAY_HALF_WIDTH / 2 + targetOffset
    const step = Math.min(1, delta * 3.5)

    if (leftLeafRef.current) {
      leftLeafRef.current.position.x = THREE.MathUtils.lerp(
        leftLeafRef.current.position.x,
        leftTargetX,
        step
      )
    }
    if (rightLeafRef.current) {
      rightLeafRef.current.position.x = THREE.MathUtils.lerp(
        rightLeafRef.current.position.x,
        rightTargetX,
        step
      )
    }
  })

  return (
    <group name="the-last-door-gate">
      {/* Monumental Outer Frame Jambs */}
      <mesh position={[-DOORWAY_HALF_WIDTH - 0.2, 2.2, DOORWAY_PLANE_Z]} castShadow receiveShadow>
        <boxGeometry args={[0.4, 4.4, 0.65]} />
        <meshStandardMaterial color="#0f172a" roughness={0.6} metalness={0.65} />
      </mesh>
      <mesh position={[DOORWAY_HALF_WIDTH + 0.2, 2.2, DOORWAY_PLANE_Z]} castShadow receiveShadow>
        <boxGeometry args={[0.4, 4.4, 0.65]} />
        <meshStandardMaterial color="#0f172a" roughness={0.6} metalness={0.65} />
      </mesh>

      {/* Overhead Monumental Lintel (Y in [3.6, 5.5]) */}
      <mesh
        position={[
          0,
          (LAST_DOOR_LINTEL_MIN_Y + ROTUNDA_CEILING_HEIGHT) / 2,
          DOORWAY_PLANE_Z,
        ]}
        castShadow
        receiveShadow
      >
        <boxGeometry
          args={[
            DOORWAY_HALF_WIDTH * 2 + 0.8,
            ROTUNDA_CEILING_HEIGHT - LAST_DOOR_LINTEL_MIN_Y,
            0.7,
          ]}
        />
        <meshStandardMaterial color="#111827" roughness={0.68} metalness={0.5} />
      </mesh>

      {/* Three Seal Indicator Lamps on Overhead Lintel */}
      {([-0.9, 0, 0.9] as const).map((xPos, idx) => {
        const lit = stabilizedStates[idx]
        const color = lit ? '#10b981' : '#ef4444'
        return (
          <mesh key={xPos} position={[xPos, LAST_DOOR_LINTEL_MIN_Y + 0.35, DOORWAY_PLANE_Z + 0.37]}>
            <boxGeometry args={[0.42, 0.18, 0.06]} />
            <meshStandardMaterial
              color={color}
              emissive={color}
              emissiveIntensity={lit ? 1.6 : 0.8}
              roughness={0.25}
            />
          </mesh>
        )
      })}

      {/* Left Sliding Blast Leaf */}
      <mesh
        ref={leftLeafRef}
        position={[-DOORWAY_HALF_WIDTH / 2, leafHeight / 2, DOORWAY_PLANE_Z]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[leafWidth, leafHeight, leafDepth]} />
        <meshStandardMaterial color="#182232" roughness={0.52} metalness={0.72} />
      </mesh>

      {/* Right Sliding Blast Leaf */}
      <mesh
        ref={rightLeafRef}
        position={[DOORWAY_HALF_WIDTH / 2, leafHeight / 2, DOORWAY_PLANE_Z]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[leafWidth, leafHeight, leafDepth]} />
        <meshStandardMaterial color="#182232" roughness={0.52} metalness={0.72} />
      </mesh>

      {/* Dawn Horizon Glow Plane inside North Dawn Threshold Bay */}
      <mesh position={[0, 2.6, -24.22]}>
        <planeGeometry args={[5.2, 5.0]} />
        <meshBasicMaterial
          color={isDoorUnsealed ? '#fef3c7' : '#0b1120'}
          transparent
          opacity={isDoorUnsealed ? 0.9 : 0.4}
        />
      </mesh>
    </group>
  )
}

// ---------------------------------------------------------------------------
// Main Architecture Component
// ---------------------------------------------------------------------------

export const TheLastDoorArchitecture: React.FC = () => {
  const { status, anchors, hasUsedEmergencyRecharge } = useTheLastDoorStore()

  const isDoorUnsealed =
    status === 'door_unsealed' ||
    status === 'victory_cinematic' ||
    status === 'completed'

  const dividerWalls = LAST_DOOR_VISUAL_SOLID_BOXES.filter(
    (b) => b.category === 'divider_wall' || b.category === 'north_wall'
  )
  const pillars = LAST_DOOR_VISUAL_SOLID_BOXES.filter((b) => b.category === 'pillar')
  const anchorPedestals = LAST_DOOR_VISUAL_SOLID_BOXES.filter(
    (b) => b.category === 'anchor_pedestal'
  )
  const rechargePedestal = LAST_DOOR_VISUAL_SOLID_BOXES.find(
    (b) => b.category === 'recharge_pedestal'
  )

  return (
    <group name="the-last-door-architecture">
      {/* ===================================================================
          1. FLOORS & WALKABLE DECKING
          =================================================================== */}
      {/* Central Rotunda + South Entry + North Seal Approach Floor (16.0m x 45.2m) */}
      <mesh position={[0, 0, 0.4]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[16.0, 45.2]} />
        <meshStandardMaterial color="#0e141f" roughness={0.86} metalness={0.18} />
      </mesh>

      {/* Central Rotunda Axial Runner */}
      <mesh position={[0, 0.006, 0.4]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[2.6, 44.4]} />
        <meshStandardMaterial color="#131c2b" roughness={0.72} metalness={0.28} />
      </mesh>

      {/* West Wing Floor (Cryo Conduit: X in [-20, -8], Z in [-2, 14]) */}
      <mesh position={[-14.0, 0, 6.0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[12.0, 16.0]} />
        <meshStandardMaterial color="#0d1722" roughness={0.84} metalness={0.2} />
      </mesh>

      {/* East Wing Floor (Acoustic Vault: X in [8, 20], Z in [-2, 14]) */}
      <mesh position={[14.0, 0, 6.0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[12.0, 16.0]} />
        <meshStandardMaterial color="#121424" roughness={0.84} metalness={0.2} />
      </mesh>

      {/* North Dawn Threshold Bay Floor (X in [-3, 3], Z in [-24.5, -22.0]) */}
      <mesh position={[0, 0, -23.25]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[6.0, 2.5]} />
        <meshStandardMaterial
          color={isDoorUnsealed ? '#3b3326' : '#0f1622'}
          roughness={0.75}
          metalness={0.25}
        />
      </mesh>

      {/* ===================================================================
          2. CEILINGS & OVERHEAD LINTELS
          =================================================================== */}
      {/* Central Rotunda Ceiling (Y = 5.5m) */}
      <mesh position={[0, ROTUNDA_CEILING_HEIGHT, 0.4]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[16.0, 45.2]} />
        <meshStandardMaterial color="#090d14" roughness={0.92} metalness={0.12} />
      </mesh>

      {/* West Wing Ceiling (Y = 4.5m) */}
      <mesh position={[-14.0, WING_CEILING_HEIGHT, 6.0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[12.0, 16.0]} />
        <meshStandardMaterial color="#090d14" roughness={0.92} metalness={0.12} />
      </mesh>

      {/* East Wing Ceiling (Y = 4.5m) */}
      <mesh position={[14.0, WING_CEILING_HEIGHT, 6.0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[12.0, 16.0]} />
        <meshStandardMaterial color="#090d14" roughness={0.92} metalness={0.12} />
      </mesh>

      {/* North Dawn Threshold Bay Ceiling (Y = 5.5m) */}
      <mesh position={[0, ROTUNDA_CEILING_HEIGHT, -23.25]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[6.0, 2.5]} />
        <meshStandardMaterial color="#0b1019" roughness={0.9} metalness={0.15} />
      </mesh>

      {/* Divider Doorway Overhead Lintels (West & East, Y in [3.2, 4.5]) */}
      {LAST_DOOR_VISUAL_OPENINGS.filter((op) => op.id !== 'north_last_doorway').map((op) => {
        const { position, args } = boxTransformFromAABB(
          {
            minX: op.xRange[0],
            maxX: op.xRange[1],
            minZ: op.zRange[0],
            maxZ: op.zRange[1],
          },
          op.lintelMinY,
          WING_CEILING_HEIGHT
        )
        return (
          <mesh key={op.id} position={position} castShadow receiveShadow>
            <boxGeometry args={args} />
            <meshStandardMaterial color="#161f2e" roughness={0.82} metalness={0.22} />
          </mesh>
        )
      })}

      {/* ===================================================================
          3. PERIMETER & DIVIDER WALLS (Driven by Shared Descriptors)
          =================================================================== */}
      {LAST_DOOR_PERIMETER_WALLS.map((wall) => {
        const { position, args } = boxTransformFromAABB(wall.aabb, 0, wall.height)
        return (
          <mesh key={wall.id} name={wall.id} position={position} castShadow receiveShadow>
            <boxGeometry args={args} />
            <meshStandardMaterial color="#141c29" roughness={0.88} metalness={0.16} />
          </mesh>
        )
      })}

      {dividerWalls.map((wall) => {
        const { position, args } = boxTransformFromAABB(wall.aabb, 0, wall.height)
        return (
          <mesh key={wall.id} name={wall.id} position={position} castShadow receiveShadow>
            <boxGeometry args={args} />
            <meshStandardMaterial color="#182232" roughness={0.85} metalness={0.2} />
          </mesh>
        )
      })}

      {/* ===================================================================
          4. PILLARS, ANCHOR PEDESTALS, RECHARGE PEDESTAL & THE LAST DOOR
          =================================================================== */}
      {pillars.map((pillar) => (
        <RotundaPillar key={pillar.id} box={pillar} />
      ))}

      {anchorPedestals.map((pedestal) => {
        const anchorState = anchors[pedestal.id as AnchorId]
        return (
          <AnchorPedestal
            key={pedestal.id}
            box={pedestal}
            isStabilized={anchorState.isStabilized}
          />
        )
      })}

      {rechargePedestal && (
        <EmergencyRechargePedestal
          box={rechargePedestal}
          hasUsedRecharge={hasUsedEmergencyRecharge}
        />
      )}

      <LastDoorMonument
        isDoorUnsealed={isDoorUnsealed}
        stabilizedStates={[
          anchors.anchor_west_cryo.isStabilized,
          anchors.anchor_east_acoustic.isStabilized,
          anchors.anchor_north_hydraulic.isStabilized,
        ]}
      />
    </group>
  )
}
