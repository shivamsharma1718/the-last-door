/**
 * Game 11: THE LAST DOOR - Outside-Canvas Exploration HUD & Calibration Modal
 */

import React from 'react'
import { createPortal } from 'react-dom'
import type { PolarityLevel } from './game11Types'
import { getAnchorDefinition } from './game11Logic'
import { theLastDoorStore, useTheLastDoorStore } from './theLastDoorStore'

function polarityLabel(level: PolarityLevel): string {
  if (level === -1) return 'LOW (-1)'
  if (level === 0) return 'MID (0)'
  return 'HIGH (+1)'
}

function polarityBars(level: PolarityLevel): number {
  if (level === -1) return 1
  if (level === 0) return 2
  return 3
}

export const TheLastDoorUI: React.FC = () => {
  const {
    isActive,
    status,
    anchors,
    stabilizedAnchorIds,
    activeAnchorId,
    nearbyInteractable,
    calibrationMismatchFlash,
    luresRemaining,
    lureCooldownRemaining,
    activeLure,
    hasUsedEmergencyRecharge,
    threatLevel,
  } = useTheLastDoorStore()

  if (!isActive || typeof document === 'undefined') {
    return null
  }

  const isDoorUnsealed =
    status === 'door_unsealed' ||
    status === 'victory_cinematic' ||
    status === 'completed'

  const activeAnchorDef =
    activeAnchorId !== null ? getAnchorDefinition(activeAnchorId) : undefined
  const activeAnchorState =
    activeAnchorId !== null ? anchors[activeAnchorId] : undefined

  return createPortal(
    <div
      id="game11-ui-root"
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 950,
        fontFamily: 'monospace',
        color: '#e2e8f0',
      }}
    >
      {/* Top-Left Facility & Anchor Status HUD */}
      <div
        style={{
          position: 'absolute',
          top: '20px',
          left: '20px',
          backgroundColor: 'rgba(6, 10, 18, 0.84)',
          border: '1px solid rgba(56, 189, 248, 0.3)',
          borderRadius: '4px',
          padding: '12px 16px',
          minWidth: '250px',
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
        }}
      >
        <div
          style={{
            fontSize: '11px',
            letterSpacing: '0.16em',
            color: '#38bdf8',
            fontWeight: 700,
          }}
        >
          SUB-LEVEL OMEGA // THE LAST DOOR
        </div>
        <div style={{ fontSize: '13px', fontWeight: 700, color: '#f8fafc' }}>
          ANCHORS STABILIZED: {stabilizedAnchorIds.length} / 3
        </div>
        <div
          style={{
            fontSize: '11px',
            color: isDoorUnsealed ? '#10b981' : '#94a3b8',
            fontWeight: isDoorUnsealed ? 700 : 400,
          }}
        >
          {isDoorUnsealed
            ? 'DOORWAY UNSEALED — PROCEED TO NORTH EXIT'
            : 'SEALED — STABILIZE ALL THREE ANCHORS'}
        </div>
        <div style={{ fontSize: '11px', color: '#cbd5e1', marginTop: '2px' }}>
          ACOUSTIC LURES [F]: {luresRemaining}
          {activeLure
            ? ` (ACTIVE ${activeLure.remainingSeconds.toFixed(1)}s)`
            : lureCooldownRemaining > 0
            ? ` (COOLDOWN ${lureCooldownRemaining.toFixed(1)}s)`
            : ''}
        </div>
        {stabilizedAnchorIds.length >= 2 && !hasUsedEmergencyRecharge && (
          <div style={{ fontSize: '11px', color: '#f59e0b' }}>
            EMERGENCY RECHARGE AVAILABLE AT CENTRAL PEDESTAL
          </div>
        )}
      </div>

      {/* Contextual Exploration Interaction Prompt */}
      {(status === 'exploring' || status === 'door_unsealed') &&
        nearbyInteractable !== null && (
          <div
            style={{
              position: 'absolute',
              bottom: '84px',
              left: '50%',
              transform: 'translateX(-50%)',
              backgroundColor: 'rgba(6, 10, 18, 0.92)',
              border: '1px solid rgba(56, 189, 248, 0.6)',
              borderRadius: '4px',
              padding: '10px 18px',
              fontSize: '13px',
              fontWeight: 700,
              letterSpacing: '0.08em',
              color: '#f8fafc',
            }}
          >
            {nearbyInteractable.kind === 'anchor'
              ? `[E] CALIBRATE ${nearbyInteractable.label.toUpperCase()}`
              : '[E] COLLECT EMERGENCY LURE (+1)'}
          </div>
        )}

      {/* Anchor Polarity Calibration Modal */}
      {status === 'calibrating' &&
        activeAnchorDef &&
        activeAnchorState && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Calibrate ${activeAnchorDef.name}`}
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(2, 6, 14, 0.72)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              pointerEvents: 'auto',
              padding: '20px',
            }}
          >
            <div
              style={{
                width: '100%',
                maxWidth: '560px',
                backgroundColor: '#090e18',
                border: calibrationMismatchFlash
                  ? '1px solid #ef4444'
                  : '1px solid rgba(56, 189, 248, 0.5)',
                borderRadius: '6px',
                padding: '24px 28px',
                display: 'flex',
                flexDirection: 'column',
                gap: '16px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div>
                  <div
                    style={{
                      fontSize: '11px',
                      letterSpacing: '0.18em',
                      color: '#38bdf8',
                      fontWeight: 700,
                    }}
                  >
                    {activeAnchorDef.sectorLabel} // POLARITY CALIBRATION
                  </div>
                  <div
                    style={{
                      fontSize: '18px',
                      fontWeight: 700,
                      color: '#f8fafc',
                      marginTop: '4px',
                    }}
                  >
                    {activeAnchorDef.name}
                  </div>
                </div>
                {threatLevel !== 'clear' && (
                  <div
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      padding: '4px 8px',
                      borderRadius: '3px',
                      backgroundColor:
                        threatLevel === 'danger'
                          ? 'rgba(239, 68, 68, 0.25)'
                          : 'rgba(245, 158, 11, 0.22)',
                      border:
                        threatLevel === 'danger'
                          ? '1px solid #ef4444'
                          : '1px solid #f59e0b',
                      color: threatLevel === 'danger' ? '#fca5a5' : '#fde68a',
                    }}
                  >
                    {threatLevel === 'danger'
                      ? 'THREAT: CRITICAL PROXIMITY'
                      : 'THREAT: ECHO NEAR'}
                  </div>
                )}
              </div>

              <div style={{ fontSize: '12px', color: '#94a3b8', lineHeight: 1.5 }}>
                Cycle all three polarity nodes using keys <strong>[1] [2] [3]</strong> or click
                below, then confirm with <strong>[SPACE / ENTER]</strong>. Press{' '}
                <strong>[ESC]</strong> to abort.
              </div>

              {/* Three Polarity Node Controls */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: '12px',
                }}
              >
                {([0, 1, 2] as const).map((idx) => {
                  const level = activeAnchorState.currentPolarity[idx]
                  const bars = polarityBars(level)
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur()
                        theLastDoorStore.cycleAnchorNode(activeAnchorDef.id, idx)
                      }}
                      style={{
                        backgroundColor: '#0f172a',
                        border: '1px solid rgba(56, 189, 248, 0.38)',
                        borderRadius: '5px',
                        padding: '14px 10px',
                        color: '#f8fafc',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '10px',
                        fontFamily: 'monospace',
                      }}
                    >
                      <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                        NODE {idx + 1} [{idx + 1}]
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          gap: '4px',
                          alignItems: 'flex-end',
                          height: '28px',
                        }}
                      >
                        {[1, 2, 3].map((step) => (
                          <span
                            key={step}
                            style={{
                              width: '12px',
                              height: `${step * 8 + 4}px`,
                              backgroundColor:
                                step <= bars ? '#38bdf8' : '#1e293b',
                              border: '1px solid #334155',
                              borderRadius: '2px',
                            }}
                          />
                        ))}
                      </div>
                      <div
                        style={{
                          fontSize: '13px',
                          fontWeight: 700,
                          color: '#38bdf8',
                        }}
                      >
                        {polarityLabel(level)}
                      </div>
                    </button>
                  )
                })}
              </div>

              {/* Non-color-only Feedback */}
              {calibrationMismatchFlash && (
                <div
                  role="alert"
                  style={{
                    backgroundColor: 'rgba(239, 68, 68, 0.16)',
                    border: '1px solid #ef4444',
                    borderRadius: '4px',
                    padding: '10px 12px',
                    fontSize: '12px',
                    fontWeight: 700,
                    color: '#fecaca',
                  }}
                >
                  POLARITY MISMATCH — 10m ACOUSTIC PING EMITTED
                </div>
              )}

              {/* Confirm / Abort Actions */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: '12px',
                  marginTop: '4px',
                }}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur()
                    theLastDoorStore.abortCalibration()
                  }}
                  style={{
                    flex: 1,
                    padding: '10px 14px',
                    backgroundColor: '#1e293b',
                    border: '1px solid #475569',
                    borderRadius: '4px',
                    color: '#e2e8f0',
                    fontFamily: 'monospace',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  ABORT [ESC]
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur()
                    theLastDoorStore.lockAnchor(activeAnchorDef.id)
                  }}
                  style={{
                    flex: 2,
                    padding: '10px 14px',
                    backgroundColor: '#0284c7',
                    border: '1px solid #38bdf8',
                    borderRadius: '4px',
                    color: '#f8fafc',
                    fontFamily: 'monospace',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  LOCK SEQUENCE [SPACE / ENTER]
                </button>
              </div>
            </div>
          </div>
        )}
    </div>,
    document.body
  )
}
