/**
 * Game 11: THE LAST DOOR - Foundational Types & Canonical Constants
 * Theme: Final Threshold, Acoustic Stealth, Containment Seal, Closure of All 11 Trials.
 */

export interface Point2D {
  x: number
  z: number
}

export interface AABB {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
}

export type Game11Status =
  | 'exploring'
  | 'calibrating'
  | 'door_unsealed'
  | 'victory_cinematic'
  | 'completed'
  | 'failed'

export type EchoAIState = 'patrol' | 'investigate' | 'pursue' | 'lured'

export type ThreatProximityLevel = 'clear' | 'near' | 'danger'

export type AnchorId =
  | 'anchor_west_cryo'
  | 'anchor_east_acoustic'
  | 'anchor_north_hydraulic'

export type PolarityLevel = -1 | 0 | 1

export type PolarityTriplet = [PolarityLevel, PolarityLevel, PolarityLevel]

export interface AnchorDefinition {
  id: AnchorId
  name: string
  sectorLabel: string
  position: Point2D
  interactionRadius: number
  targetPolarity: PolarityTriplet
}

export interface AnchorRuntimeState {
  id: AnchorId
  currentPolarity: PolarityTriplet
  isStabilized: boolean
}

export type NavNodeId =
  | 'WP1'
  | 'WP2'
  | 'WP3'
  | 'WP4'
  | 'WP5'
  | 'WP6'
  | 'N_SOUTH_CENTER'
  | 'N_NORTH_CENTER'
  | 'N_WEST_DOOR'
  | 'N_WEST_INNER'
  | 'N_EAST_DOOR'
  | 'N_EAST_INNER'

export interface ActiveLureState {
  position: Point2D
  remainingSeconds: number
}

export interface AcousticPingEvent {
  seq: number
  position: Point2D
  radius: number
}

export type NearbyInteractable =
  | { kind: 'anchor'; anchorId: AnchorId; label: string }
  | { kind: 'recharge'; label: string }

export interface PositionSample {
  playerPos: Point2D
  echoPos: Point2D
}

export type PositionSampler = () => PositionSample

export interface Game11State {
  isActive: boolean
  status: Game11Status
  playerPosition: Point2D
  echoPosition: Point2D
  echoAIState: EchoAIState
  threatLevel: ThreatProximityLevel
  anchors: Record<AnchorId, AnchorRuntimeState>
  stabilizedAnchorIds: readonly AnchorId[]
  activeAnchorId: AnchorId | null
  nearbyInteractable: NearbyInteractable | null
  pendingAcousticPings: readonly AcousticPingEvent[]
  calibrationMismatchFlash: boolean
  luresRemaining: number
  lureCooldownRemaining: number
  activeLure: ActiveLureState | null
  hasUsedEmergencyRecharge: boolean
  victoryBeat: 0 | 1 | 2
  failureReason: string | null
  resetCounter: number
}

// ---------------------------------------------------------------------------
// Canonical Constants
// ---------------------------------------------------------------------------

export const GAME11_TOTAL_WIDTH = 40.0
export const GAME11_TOTAL_DEPTH = 48.0

export const INITIAL_GAME11_POS: [number, number, number] = [0, 1.65, 20.0]
export const INITIAL_GAME11_LOOK: [number, number, number] = [0, 1.65, 0.0]

export const INITIAL_ECHO_POS: Point2D = { x: -6.8, z: -9.5 }

export const PLAYER_RADIUS = 0.35
export const ECHO_RADIUS = 0.45
export const ECHO_CATCH_DISTANCE = 1.15
export const ECHO_LURE_OVERRIDE_DISTANCE = 1.8

export const ECHO_PATROL_SPEED = 2.1
export const ECHO_INVESTIGATE_SPEED = 2.9
export const ECHO_LURE_SPEED = 3.2
export const ECHO_PURSUE_SPEEDS: readonly [number, number, number, number] = [
  3.7, // 0 anchors stabilized
  3.9, // 1 anchor stabilized
  4.1, // 2 anchors stabilized
  4.1, // 3 anchors stabilized (door_unsealed)
]
export const ECHO_VISION_RANGES: readonly [number, number, number, number] = [
  13.0,
  14.5,
  16.0,
  16.0,
]
export const ECHO_FOV_RADIANS = (100 * Math.PI) / 180

export const SPRINT_SPEED_THRESHOLD = 3.4
export const SPRINT_HEARING_RADIUS = 15.0
export const WALK_HEARING_RADIUS = 3.0

export const LURE_INITIAL_CHARGES = 3
export const LURE_DURATION_SECONDS = 6.0
export const LURE_COOLDOWN_SECONDS = 2.0

export const EMERGENCY_RECHARGE_POS: Point2D = { x: 0.0, z: 0.0 }
export const EMERGENCY_RECHARGE_RADIUS = 2.2
export const CALIBRATION_PING_RADIUS = 10.0

export const DOORWAY_PLANE_Z = -22.0
export const DOORWAY_CROSSING_Z = -22.35
export const DOORWAY_HALF_WIDTH = 2.2
