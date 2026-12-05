/**
 * Game 11: THE LAST DOOR - 3D Environment Arena Wrapper
 *
 * Combines atmospheric lighting/fog and brutalist architecture for Game 11.
 * Collision logic and spatial constraints remain centralized in game11Logic.ts.
 */

import React from 'react'
import { TheLastDoorLighting } from './TheLastDoorLighting'
import { TheLastDoorArchitecture } from './TheLastDoorArchitecture'

export {
  constrainLastDoorPosition,
  isPointInWalkableZones,
  LAST_DOOR_ZONES,
  LAST_DOOR_STATIC_OBSTACLES,
  LAST_DOOR_BARRIER_OBSTACLE,
} from './game11Logic'

export const TheLastDoorArena: React.FC = () => {
  return (
    <group name="the-last-door-arena">
      <TheLastDoorLighting />
      <TheLastDoorArchitecture />
    </group>
  )
}
