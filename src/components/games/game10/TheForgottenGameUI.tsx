/**
 * Game 10: THE FORGOTTEN GAME - Exploration HUD & Artifact Examination Modal
 * Theme: Psychological Horror, Memory Manipulation, Distorted History.
 *
 * Provides:
 * 1. Location banner upon entering a distinct sector (2.8s display with smooth fade).
 * 2. Contextual brutalist interaction prompt driven by store promptText.
 * 3. Artifact-specific examination modal (Terminal Log, Admissions Ledger, Optical Relay).
 * 4. Per-run discovery status badge (RECORDED TO ARCHIVE / ARCHIVED RECORD).
 */

import React, { useEffect, useState, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useForgottenGameStore, forgottenGameStore } from './forgottenGameStore'
import { GAME10_AREAS } from './game10Types'
import type {
  Game10AreaId,
  Game10ArtifactContent,
  Game10JournalEvidenceId,
  Game10TimelineSlotId,
} from './game10Types'
import {
  CANONICAL_JOURNAL_EVIDENCE,
  getJournalEvidenceById,
} from './evidence/game10EvidenceRegistry'
import {
  CANONICAL_TIMELINE_SLOTS,
  CANONICAL_CAUSAL_PIVOTS,
  CANONICAL_RECONSTRUCTION_THEORIES,
} from './reconstruction/game10ReconstructionRegistry'

function getAccentColor(content?: Game10ArtifactContent): string {
  if (!content) return '#38bdf8'
  switch (content.artifactType) {
    case 'terminal_log':
      return '#10b981' // Restrained terminal green
    case 'admissions_registry':
      return '#f59e0b' // Restrained ledger amber
    case 'optical_relay':
      return '#10b981' // Restrained relay emerald
  }
}

export const TheForgottenGameUI: React.FC = () => {
  const {
    isActive,
    currentAreaId,
    interactionStatus,
    proximity,
    inspectingObject,
    justDiscoveredArtifactId,
    collectedEvidenceIds,
    justDiscoveredEvidenceId,
    isJournalOpen,
    isReconstructionOpen,
    timelinePlacements,
    selectedCausalPivotId,
    selectedTheoryId,
    reconstructionStatus,
    reconstructionFeedback,
    reconstructionAttempts,
  } = useForgottenGameStore()

  const [activeSlotId, setActiveSlotId] = useState<Game10TimelineSlotId>('slot_1_earliest')
  const [visibleAreaId, setVisibleAreaId] = useState<Game10AreaId | null>(null)
  const [isFading, setIsFading] = useState<boolean>(false)
  const timerRef = useRef<number | null>(null)
  const prevAreaRef = useRef<Game10AreaId | null>(null)

  useEffect(() => {
    if (!isActive) {
      setVisibleAreaId(null)
      prevAreaRef.current = null
      return
    }

    // Trigger subtle location feedback whenever the player crosses into a new distinct zone
    if (currentAreaId && currentAreaId !== prevAreaRef.current) {
      prevAreaRef.current = currentAreaId
      setVisibleAreaId(currentAreaId)
      setIsFading(false)

      if (timerRef.current) clearTimeout(timerRef.current)

      // Keep location label visible for 2.8s before fading out smoothly
      timerRef.current = window.setTimeout(() => {
        setIsFading(true)
        timerRef.current = window.setTimeout(() => {
          setVisibleAreaId(null)
          setIsFading(false)
        }, 600)
      }, 2800)
    }

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [isActive, currentAreaId])

  if (!isActive || typeof document === 'undefined') {
    return null
  }

  const areaDef = visibleAreaId ? GAME10_AREAS.find((a) => a.id === visibleAreaId) : null

  const handleClose = () => {
    forgottenGameStore.closeInspection()
  }

  const promptActionLabel = proximity.promptText
    ? proximity.promptText.replace(/^\[E\]\s*/, '')
    : ''

  const artifactContent = inspectingObject?.artifactContent
  const accentColor = getAccentColor(artifactContent)
  const isNewlyDiscovered =
    inspectingObject !== null && justDiscoveredArtifactId === inspectingObject.id

  const renderArtifactBody = (content: Game10ArtifactContent) => {
    switch (content.artifactType) {
      case 'terminal_log':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                gap: '8px',
                padding: '8px 12px',
                backgroundColor: 'rgba(16, 185, 129, 0.06)',
                border: '1px solid rgba(16, 185, 129, 0.25)',
                borderRadius: '3px',
                fontSize: '11px',
                color: '#6ee7b7',
              }}
            >
              <span>RECORD: {content.recordId}</span>
              <span>TIME: {content.observationTime}</span>
            </div>

            <div
              style={{
                padding: '12px 14px',
                backgroundColor: '#050911',
                border: '1px solid rgba(148, 163, 184, 0.2)',
                borderRadius: '3px',
                fontSize: '12.5px',
                lineHeight: 1.6,
                color: '#cbd5e1',
              }}
            >
              <div style={{ fontSize: '10px', color: '#64748b', marginBottom: '4px', letterSpacing: '0.12em' }}>
                OFFICIAL RECORDED EVENT
              </div>
              {content.officialEvent}
            </div>

            <div
              style={{
                padding: '12px 14px',
                backgroundColor: 'rgba(16, 185, 129, 0.05)',
                borderLeft: '3px solid #10b981',
                fontSize: '12.5px',
                lineHeight: 1.6,
                color: '#a7f3d0',
              }}
            >
              <div style={{ fontSize: '10px', color: '#10b981', marginBottom: '4px', letterSpacing: '0.12em' }}>
                ANOMALOUS TELEMETRY NOTE
              </div>
              {content.anomalousNote}
            </div>

            <div style={{ fontSize: '12px', color: '#94a3b8', fontStyle: 'italic' }}>
              {content.discrepancyHint}
            </div>
          </div>
        )

      case 'admissions_registry':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div
              style={{
                padding: '12px 14px',
                backgroundColor: 'rgba(245, 158, 11, 0.05)',
                border: '1px solid rgba(245, 158, 11, 0.25)',
                borderRadius: '3px',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '8px', fontSize: '11px', color: '#fcd34d' }}>
                <span>{content.registryNumber}</span>
                <span>{content.nameField}</span>
              </div>
              <div style={{ fontSize: '12px', color: '#cbd5e1' }}>
                {content.admissionDetails}
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
                padding: '10px 14px',
                backgroundColor: '#050911',
                border: '1px solid rgba(148, 163, 184, 0.2)',
                borderRadius: '3px',
              }}
            >
              {content.redactedFields.map((field) => (
                <div
                  key={field.label}
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    gap: '8px',
                    fontSize: '12px',
                    padding: '4px 0',
                    borderBottom: '1px solid rgba(148, 163, 184, 0.1)',
                  }}
                >
                  <span style={{ color: '#64748b', letterSpacing: '0.08em' }}>{field.label}:</span>
                  <span
                    style={{
                      color: field.redacted ? '#1e293b' : '#cbd5e1',
                      backgroundColor: field.redacted ? '#334155' : 'transparent',
                      padding: field.redacted ? '0 6px' : '0',
                      borderRadius: '2px',
                      userSelect: field.redacted ? 'none' : 'auto',
                    }}
                  >
                    {field.value}
                  </span>
                </div>
              ))}
            </div>

            <div
              style={{
                padding: '12px 14px',
                backgroundColor: 'rgba(245, 158, 11, 0.06)',
                borderLeft: '3px solid #f59e0b',
                fontSize: '12.5px',
                lineHeight: 1.6,
                color: '#fde68a',
                fontStyle: 'italic',
              }}
            >
              {content.handwrittenCorrection}
            </div>

            <div style={{ fontSize: '12px', color: '#94a3b8' }}>
              {content.discrepancyHint}
            </div>
          </div>
        )

      case 'optical_relay':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                gap: '8px',
                padding: '10px 12px',
                backgroundColor: 'rgba(16, 185, 129, 0.05)',
                border: '1px solid rgba(16, 185, 129, 0.25)',
                borderRadius: '3px',
                fontSize: '11px',
                color: '#94a3b8',
              }}
            >
              <div>
                <span style={{ color: '#64748b' }}>RELAY: </span>
                <span style={{ color: '#e2e8f0' }}>{content.relayId}</span>
              </div>
              <div>
                <span style={{ color: '#64748b' }}>TIME: </span>
                <span style={{ color: '#e2e8f0' }}>{content.transmissionTimestamp}</span>
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <span style={{ color: '#64748b' }}>SOURCE: </span>
                <span style={{ color: '#38bdf8' }}>{content.sourceSector}</span>
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <span style={{ color: '#64748b' }}>STATUS: </span>
                <span style={{ color: '#10b981', fontWeight: 700 }}>{content.statusLabel}</span>
              </div>
            </div>

            <div
              style={{
                padding: '12px 14px',
                backgroundColor: '#050911',
                border: '1px solid rgba(148, 163, 184, 0.2)',
                borderRadius: '3px',
                fontSize: '12.5px',
                lineHeight: 1.6,
                color: '#cbd5e1',
              }}
            >
              <div style={{ fontSize: '10px', color: '#64748b', marginBottom: '4px', letterSpacing: '0.12em' }}>
                RECOVERED COMMAND TRANSMISSION
              </div>
              {content.commandText}
            </div>

            <div
              style={{
                padding: '12px 14px',
                backgroundColor: 'rgba(56, 189, 248, 0.06)',
                borderLeft: '3px solid #38bdf8',
                fontSize: '12.5px',
                lineHeight: 1.6,
                color: '#bae6fd',
              }}
            >
              <div style={{ fontSize: '10px', color: '#38bdf8', marginBottom: '4px', letterSpacing: '0.12em' }}>
                BUFFER CONTRADICTION
              </div>
              {content.contradictionNote}
            </div>
          </div>
        )
    }
  }

  const totalEvidenceCount = CANONICAL_JOURNAL_EVIDENCE.length
  const collectedEvidenceCount = collectedEvidenceIds.length
  const handleCloseJournal = () => {
    forgottenGameStore.closeJournal()
  }
  const handleCloseReconstruction = () => {
    forgottenGameStore.closeReconstruction()
  }
  const handlePlaceEvidence = (evidenceId: Game10JournalEvidenceId) => {
    forgottenGameStore.placeEvidenceInSlot(activeSlotId, evidenceId)
    const nextEmpty = CANONICAL_TIMELINE_SLOTS.find(
      (s) => s.id !== activeSlotId && !timelinePlacements[s.id]
    )
    if (nextEmpty) {
      setActiveSlotId(nextEmpty.id)
    }
  }

  const uiContent = (
    <>
      {/* 0. Subtle Exploration HUD Triggers */}
      {interactionStatus === 'exploring' && !isJournalOpen && !isReconstructionOpen && (
        <div
          style={{
            position: 'fixed',
            top: '28px',
            right: '28px',
            zIndex: 910,
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
          }}
        >
          <button
            id="game10-journal-hud-trigger"
            type="button"
            onClick={() => forgottenGameStore.openJournal()}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '8px 14px',
              backgroundColor: 'rgba(2, 6, 15, 0.88)',
              border: '1px solid rgba(56, 189, 248, 0.35)',
              borderRadius: '4px',
              color: '#e2e8f0',
              fontFamily: 'monospace',
              fontSize: '11px',
              fontWeight: 700,
              letterSpacing: '0.1em',
              cursor: 'pointer',
              backdropFilter: 'blur(8px)',
            }}
          >
            <span
              style={{
                padding: '2px 6px',
                backgroundColor: '#38bdf8',
                color: '#020617',
                borderRadius: '2px',
                fontWeight: 800,
              }}
            >
              J
            </span>
            <span>
              EVIDENCE ({collectedEvidenceCount}/{totalEvidenceCount})
            </span>
          </button>

          <button
            id="game10-reconstruction-hud-trigger"
            type="button"
            onClick={() => forgottenGameStore.openReconstruction()}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '8px 14px',
              backgroundColor: 'rgba(2, 6, 15, 0.88)',
              border:
                reconstructionStatus === 'validated'
                  ? '1px solid rgba(16, 185, 129, 0.5)'
                  : '1px solid rgba(245, 158, 11, 0.4)',
              borderRadius: '4px',
              color: '#e2e8f0',
              fontFamily: 'monospace',
              fontSize: '11px',
              fontWeight: 700,
              letterSpacing: '0.1em',
              cursor: 'pointer',
              backdropFilter: 'blur(8px)',
            }}
          >
            <span
              style={{
                padding: '2px 6px',
                backgroundColor: reconstructionStatus === 'validated' ? '#10b981' : '#f59e0b',
                color: '#020617',
                borderRadius: '2px',
                fontWeight: 800,
              }}
            >
              R
            </span>
            <span>
              {reconstructionStatus === 'validated' ? 'VALIDATED' : 'RECONSTRUCT'}
            </span>
          </button>
        </div>
      )}
      {/* 1. Sector Location Banner */}
      {visibleAreaId && areaDef && (
        <div
          id="game10-location-banner"
          style={{
            position: 'fixed',
            top: '32px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 900,
            pointerEvents: 'none',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            padding: '10px 24px',
            backgroundColor: 'rgba(2, 5, 11, 0.88)',
            border: '1px solid rgba(56, 189, 248, 0.3)',
            borderRadius: '4px',
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.8), 0 0 16px rgba(56, 189, 248, 0.15)',
            backdropFilter: 'blur(8px)',
            opacity: isFading ? 0 : 1,
            transition: 'opacity 0.6s ease-in-out',
            textAlign: 'center',
            fontFamily: 'monospace',
          }}
        >
          <div
            style={{
              fontSize: '11px',
              letterSpacing: '0.22em',
              color: '#38bdf8',
              textTransform: 'uppercase',
              marginBottom: '4px',
              fontWeight: 700,
            }}
          >
            {areaDef.title}
          </div>
          <div
            style={{
              fontSize: '12px',
              letterSpacing: '0.08em',
              color: '#94a3b8',
            }}
          >
            {areaDef.subtitle}
          </div>
        </div>
      )}

      {/* 2. Contextual Interaction Prompt (Driven by Store Single Source of Truth) */}
      {interactionStatus === 'exploring' &&
        !isJournalOpen &&
        !isReconstructionOpen &&
        proximity.promptText && (
        <div
          id="game10-interaction-prompt"
          style={{
            position: 'fixed',
            bottom: '72px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 920,
            pointerEvents: 'none',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '10px 20px',
            backgroundColor: 'rgba(2, 6, 15, 0.92)',
            border: '1px solid rgba(56, 189, 248, 0.4)',
            borderRadius: '4px',
            boxShadow: '0 8px 28px rgba(0, 0, 0, 0.85)',
            backdropFilter: 'blur(8px)',
            fontFamily: 'monospace',
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '3px 8px',
              backgroundColor: '#38bdf8',
              color: '#020617',
              fontSize: '11px',
              fontWeight: 800,
              borderRadius: '2px',
              letterSpacing: '0.05em',
            }}
          >
            E
          </span>
          <span
            style={{
              color: '#f1f5f9',
              fontSize: '13px',
              fontWeight: 600,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
            }}
          >
            {promptActionLabel}
          </span>
          <span
            style={{
              color: '#64748b',
              fontSize: '11px',
              letterSpacing: '0.06em',
            }}
          >
            [{proximity.distance.toFixed(1)}m]
          </span>
        </div>
      )}

      {/* 3. Artifact Examination Modal Dialog */}
      {interactionStatus === 'inspecting' && inspectingObject && (
        <div
          id="game10-inspection-overlay"
          onClick={handleClose}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1000,
            backgroundColor: 'rgba(2, 6, 15, 0.86)',
            backdropFilter: 'blur(10px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
        >
          <div
            id="game10-inspection-modal"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '620px',
              maxHeight: '85vh',
              overflowY: 'auto',
              backgroundColor: '#090d16',
              border: `1px solid ${accentColor}55`,
              borderRadius: '5px',
              boxShadow: '0 24px 64px rgba(0, 0, 0, 0.95)',
              padding: '24px 28px',
              fontFamily: 'monospace',
              color: '#e2e8f0',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            {/* Header / Sector & Discovery Status Badge */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px' }}>
                <span
                  style={{
                    fontSize: '10px',
                    letterSpacing: '0.18em',
                    color: accentColor,
                    textTransform: 'uppercase',
                    fontWeight: 700,
                  }}
                >
                  {inspectingObject.areaId.toUpperCase()}
                </span>
                <span
                  id="game10-discovery-badge"
                  style={{
                    fontSize: '10px',
                    letterSpacing: '0.12em',
                    padding: '2px 7px',
                    borderRadius: '2px',
                    backgroundColor: isNewlyDiscovered
                      ? 'rgba(16, 185, 129, 0.14)'
                      : 'rgba(148, 163, 184, 0.1)',
                    border: isNewlyDiscovered
                      ? '1px solid rgba(16, 185, 129, 0.4)'
                      : '1px solid rgba(148, 163, 184, 0.25)',
                    color: isNewlyDiscovered ? '#6ee7b7' : '#94a3b8',
                    fontWeight: 700,
                  }}
                >
                  {isNewlyDiscovered ? 'RECORDED TO ARCHIVE' : 'ARCHIVED RECORD'}
                </span>
                {justDiscoveredEvidenceId && (
                  <span
                    id="game10-evidence-logged-badge"
                    style={{
                      fontSize: '10px',
                      letterSpacing: '0.12em',
                      padding: '2px 7px',
                      borderRadius: '2px',
                      backgroundColor: 'rgba(56, 189, 248, 0.14)',
                      border: '1px solid rgba(56, 189, 248, 0.45)',
                      color: '#7dd3fc',
                      fontWeight: 700,
                    }}
                  >
                    + EVIDENCE LOGGED
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={handleClose}
                aria-label="Close"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#94a3b8',
                  fontSize: '16px',
                  cursor: 'pointer',
                  padding: '2px 6px',
                  fontFamily: 'monospace',
                }}
              >
                ✕
              </button>
            </div>

            {/* Artifact Title */}
            <div
              style={{
                fontSize: '17px',
                fontWeight: 700,
                color: '#f8fafc',
                letterSpacing: '0.06em',
                lineHeight: 1.3,
              }}
            >
              {inspectingObject.title}
            </div>

            {/* Brief physical summary */}
            <div style={{ fontSize: '12.5px', color: '#94a3b8', lineHeight: 1.5 }}>
              {inspectingObject.description}
            </div>

            {/* Accent divider */}
            <div
              style={{
                height: '1px',
                backgroundColor: `${accentColor}33`,
                margin: '2px 0',
              }}
            />

            {/* Artifact-Specific Content */}
            {artifactContent && renderArtifactBody(artifactContent)}

            {/* Optional Hint */}
            {inspectingObject.hint && (
              <div
                style={{
                  padding: '8px 12px',
                  backgroundColor: 'rgba(148, 163, 184, 0.06)',
                  borderLeft: `2px solid ${accentColor}88`,
                  fontSize: '11.5px',
                  color: '#94a3b8',
                  letterSpacing: '0.04em',
                }}
              >
                NOTE: {inspectingObject.hint}
              </div>
            )}

            {/* Action Bar */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                marginTop: '6px',
              }}
            >
              <button
                type="button"
                onClick={handleClose}
                style={{
                  padding: '9px 20px',
                  backgroundColor: '#1e293b',
                  color: accentColor,
                  border: `1px solid ${accentColor}66`,
                  borderRadius: '4px',
                  fontSize: '12px',
                  fontWeight: 700,
                  letterSpacing: '0.12em',
                  cursor: 'pointer',
                  fontFamily: 'monospace',
                  transition: 'background-color 0.15s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#334155'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#1e293b'
                }}
              >
                CLOSE [ESC]
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. Memory Evidence Journal Modal */}
      {isJournalOpen && (
        <div
          id="game10-journal-overlay"
          onClick={handleCloseJournal}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1010,
            backgroundColor: 'rgba(2, 6, 15, 0.86)',
            backdropFilter: 'blur(10px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
        >
          <div
            id="game10-journal-modal"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '640px',
              maxHeight: '85vh',
              overflowY: 'auto',
              backgroundColor: '#090d16',
              border: '1px solid rgba(56, 189, 248, 0.4)',
              borderRadius: '5px',
              boxShadow: '0 24px 64px rgba(0, 0, 0, 0.95)',
              padding: '24px 28px',
              fontFamily: 'monospace',
              color: '#e2e8f0',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
            }}
          >
            {/* Journal Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px' }}>
                <span
                  style={{
                    fontSize: '12px',
                    letterSpacing: '0.18em',
                    color: '#38bdf8',
                    fontWeight: 700,
                  }}
                >
                  MEMORY EVIDENCE JOURNAL
                </span>
                <span
                  id="game10-journal-count"
                  style={{
                    fontSize: '10px',
                    letterSpacing: '0.12em',
                    padding: '2px 8px',
                    borderRadius: '2px',
                    backgroundColor: 'rgba(56, 189, 248, 0.12)',
                    border: '1px solid rgba(56, 189, 248, 0.35)',
                    color: '#7dd3fc',
                    fontWeight: 700,
                  }}
                >
                  {collectedEvidenceCount} / {totalEvidenceCount} RECORDED
                </span>
              </div>

              <button
                type="button"
                onClick={handleCloseJournal}
                aria-label="Close Journal"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#94a3b8',
                  fontSize: '16px',
                  cursor: 'pointer',
                  padding: '2px 6px',
                  fontFamily: 'monospace',
                }}
              >
                ✕
              </button>
            </div>

            {/* Wing Progress Summary */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '8px',
                padding: '10px 12px',
                backgroundColor: '#050911',
                border: '1px solid rgba(148, 163, 184, 0.2)',
                borderRadius: '3px',
                fontSize: '10.5px',
              }}
            >
              {CANONICAL_JOURNAL_EVIDENCE.map((entry) => {
                const isCollected = collectedEvidenceIds.includes(entry.id)
                return (
                  <span
                    key={`summary-${entry.id}`}
                    style={{
                      color: isCollected ? '#6ee7b7' : '#64748b',
                      letterSpacing: '0.08em',
                    }}
                  >
                    [{isCollected ? '●' : '○'} {entry.wingLabel.split('—')[0].trim()}]
                  </span>
                )
              })}
            </div>

            {/* Evidence Entries (Collected vs Masked Undiscovered) */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {CANONICAL_JOURNAL_EVIDENCE.map((entry) => {
                const isCollected = collectedEvidenceIds.includes(entry.id)

                if (!isCollected) {
                  return (
                    <div
                      key={entry.id}
                      style={{
                        padding: '14px 16px',
                        backgroundColor: 'rgba(15, 23, 42, 0.45)',
                        border: '1px solid rgba(148, 163, 184, 0.16)',
                        borderRadius: '4px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px',
                      }}
                    >
                      <div style={{ fontSize: '10.5px', color: '#64748b', letterSpacing: '0.14em' }}>
                        {entry.wingLabel}
                      </div>
                      <div style={{ fontSize: '12px', color: '#475569', letterSpacing: '0.08em' }}>
                        [ UNCOLLECTED EVIDENCE — EXAMINE SECTOR ARTIFACT ]
                      </div>
                    </div>
                  )
                }

                return (
                  <div
                    key={entry.id}
                    style={{
                      padding: '14px 16px',
                      backgroundColor: '#050911',
                      border: '1px solid rgba(56, 189, 248, 0.3)',
                      borderLeft: '3px solid #38bdf8',
                      borderRadius: '4px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        gap: '8px',
                        fontSize: '10px',
                        letterSpacing: '0.14em',
                      }}
                    >
                      <span style={{ color: '#38bdf8', fontWeight: 700 }}>{entry.wingLabel}</span>
                      <span style={{ color: '#6ee7b7' }}>{entry.recordTag}</span>
                    </div>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: '#f8fafc' }}>
                      {entry.title}
                    </div>
                    <div style={{ fontSize: '12.5px', lineHeight: 1.6, color: '#cbd5e1' }}>
                      {entry.description}
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Footer */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginTop: '4px' }}>
              <button
                type="button"
                onClick={() => forgottenGameStore.openReconstruction()}
                style={{
                  padding: '9px 18px',
                  backgroundColor: 'rgba(245, 158, 11, 0.12)',
                  color: '#fbbf24',
                  border: '1px solid rgba(245, 158, 11, 0.45)',
                  borderRadius: '4px',
                  fontSize: '11.5px',
                  fontWeight: 700,
                  letterSpacing: '0.1em',
                  cursor: 'pointer',
                  fontFamily: 'monospace',
                }}
              >
                OPEN RECONSTRUCTION CONSOLE [R]
              </button>

              <button
                type="button"
                onClick={handleCloseJournal}
                style={{
                  padding: '9px 20px',
                  backgroundColor: '#1e293b',
                  color: '#38bdf8',
                  border: '1px solid rgba(56, 189, 248, 0.5)',
                  borderRadius: '4px',
                  fontSize: '12px',
                  fontWeight: 700,
                  letterSpacing: '0.12em',
                  cursor: 'pointer',
                  fontFamily: 'monospace',
                }}
              >
                CLOSE [ESC / J]
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. Forensic Reconstruction Console Modal (Step 2.6) */}
      {isReconstructionOpen && (
        <div
          id="game10-reconstruction-overlay"
          onClick={handleCloseReconstruction}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1020,
            backgroundColor: 'rgba(2, 6, 15, 0.88)',
            backdropFilter: 'blur(10px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
        >
          <div
            id="game10-reconstruction-modal"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '780px',
              maxHeight: '88vh',
              overflowY: 'auto',
              backgroundColor: '#090d16',
              border:
                reconstructionStatus === 'validated'
                  ? '1px solid rgba(16, 185, 129, 0.5)'
                  : '1px solid rgba(245, 158, 11, 0.4)',
              borderRadius: '5px',
              boxShadow: '0 24px 64px rgba(0, 0, 0, 0.95)',
              padding: '24px 28px',
              fontFamily: 'monospace',
              color: '#e2e8f0',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
            }}
          >
            {/* Console Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px' }}>
                <span
                  style={{
                    fontSize: '12px',
                    letterSpacing: '0.16em',
                    color: reconstructionStatus === 'validated' ? '#10b981' : '#f59e0b',
                    fontWeight: 700,
                  }}
                >
                  FORENSIC RECONSTRUCTION CONSOLE // NODE-10
                </span>
                <span
                  style={{
                    fontSize: '10px',
                    padding: '2px 7px',
                    borderRadius: '2px',
                    backgroundColor: 'rgba(148, 163, 184, 0.1)',
                    border: '1px solid rgba(148, 163, 184, 0.25)',
                    color: '#94a3b8',
                  }}
                >
                  ATTEMPTS: {reconstructionAttempts}
                </span>
              </div>
              <button
                type="button"
                onClick={handleCloseReconstruction}
                aria-label="Disengage Reconstruction Console"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#94a3b8',
                  fontSize: '16px',
                  cursor: 'pointer',
                  padding: '2px 6px',
                  fontFamily: 'monospace',
                }}
              >
                ✕
              </button>
            </div>

            <div style={{ fontSize: '12px', color: '#94a3b8', lineHeight: 1.5 }}>
              Establish the chronological sequence of recovered records, identify the primary causal pivot, and select the interpretation model that accounts for the archive.
            </div>

            {/* Section A: Evidence Buffer (No Wing Labels Shown) */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ fontSize: '10.5px', color: '#64748b', letterSpacing: '0.14em' }}>
                RECOVERED EVIDENCE BUFFER ({collectedEvidenceCount}/{totalEvidenceCount})
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '10px' }}>
                {CANONICAL_JOURNAL_EVIDENCE.map((entry) => {
                  const isCollected = collectedEvidenceIds.includes(entry.id)
                  if (!isCollected) {
                    return (
                      <div
                        key={`buf-${entry.id}`}
                        style={{
                          padding: '10px 12px',
                          backgroundColor: 'rgba(15, 23, 42, 0.4)',
                          border: '1px solid rgba(148, 163, 184, 0.16)',
                          borderRadius: '4px',
                          fontSize: '11px',
                          color: '#475569',
                        }}
                      >
                        [ BUFFER EMPTY — RECORD NOT YET RECOVERED ]
                      </div>
                    )
                  }

                  const assignedSlot = CANONICAL_TIMELINE_SLOTS.find(
                    (s) => timelinePlacements[s.id] === entry.id
                  )

                  return (
                    <button
                      key={`buf-${entry.id}`}
                      type="button"
                      onClick={() => handlePlaceEvidence(entry.id)}
                      style={{
                        textAlign: 'left',
                        padding: '10px 12px',
                        backgroundColor: assignedSlot ? 'rgba(56, 189, 248, 0.08)' : '#050911',
                        border: assignedSlot
                          ? '1px solid rgba(56, 189, 248, 0.45)'
                          : '1px solid rgba(148, 163, 184, 0.25)',
                        borderRadius: '4px',
                        color: '#e2e8f0',
                        cursor: 'pointer',
                        fontFamily: 'monospace',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '4px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '9.5px', color: '#38bdf8' }}>
                        <span>{entry.recordTag}</span>
                        {assignedSlot && <span>[{assignedSlot.label}]</span>}
                      </div>
                      <div style={{ fontSize: '12px', fontWeight: 700, color: '#f8fafc' }}>
                        {entry.title}
                      </div>
                      <div style={{ fontSize: '11px', color: '#94a3b8', lineHeight: 1.45 }}>
                        {entry.description}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Section B: Chronological Timeline Slots */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ fontSize: '10.5px', color: '#64748b', letterSpacing: '0.14em' }}>
                CHRONOLOGICAL SEQUENCE (SELECT SLOT, THEN PATCH RECORD)
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '10px' }}>
                {CANONICAL_TIMELINE_SLOTS.map((slot) => {
                  const placedId = timelinePlacements[slot.id]
                  const placedEntry = placedId ? getJournalEvidenceById(placedId) : undefined
                  const isActiveSlot = activeSlotId === slot.id

                  return (
                    <div
                      key={slot.id}
                      onClick={() => setActiveSlotId(slot.id)}
                      style={{
                        padding: '10px 12px',
                        backgroundColor: isActiveSlot ? 'rgba(245, 158, 11, 0.08)' : '#050911',
                        border: isActiveSlot
                          ? '1px solid rgba(245, 158, 11, 0.6)'
                          : '1px solid rgba(148, 163, 184, 0.25)',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '11px', fontWeight: 700, color: isActiveSlot ? '#fbbf24' : '#38bdf8' }}>
                          {slot.label}
                        </span>
                        {placedEntry && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              forgottenGameStore.clearTimelineSlot(slot.id)
                            }}
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: '#94a3b8',
                              fontSize: '10px',
                              cursor: 'pointer',
                              fontFamily: 'monospace',
                            }}
                          >
                            [CLEAR]
                          </button>
                        )}
                      </div>
                      <div style={{ fontSize: '9.5px', color: '#64748b', letterSpacing: '0.06em' }}>
                        {slot.sublabel}
                      </div>
                      <div style={{ fontSize: '11.5px', color: placedEntry ? '#f8fafc' : '#475569', fontWeight: placedEntry ? 700 : 400 }}>
                        {placedEntry ? placedEntry.title : '[ SELECT RECORD FROM BUFFER ]'}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Section C: Causal Pivot */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ fontSize: '10.5px', color: '#64748b', letterSpacing: '0.14em' }}>
                PRIMARY CAUSAL PIVOT
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {CANONICAL_CAUSAL_PIVOTS.map((pivot) => {
                  const isSelected = selectedCausalPivotId === pivot.id
                  return (
                    <button
                      key={pivot.id}
                      type="button"
                      onClick={() => forgottenGameStore.selectCausalPivot(pivot.id)}
                      style={{
                        textAlign: 'left',
                        padding: '9px 12px',
                        backgroundColor: isSelected ? 'rgba(56, 189, 248, 0.1)' : '#050911',
                        border: isSelected
                          ? '1px solid rgba(56, 189, 248, 0.55)'
                          : '1px solid rgba(148, 163, 184, 0.2)',
                        borderRadius: '4px',
                        color: '#e2e8f0',
                        cursor: 'pointer',
                        fontFamily: 'monospace',
                        fontSize: '11.5px',
                        lineHeight: 1.45,
                      }}
                    >
                      <span style={{ color: isSelected ? '#38bdf8' : '#64748b', fontWeight: 700, marginRight: '8px' }}>
                        [{isSelected ? '●' : '○'} {pivot.label}]
                      </span>
                      {pivot.description}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Section D: Interpretation Model */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ fontSize: '10.5px', color: '#64748b', letterSpacing: '0.14em' }}>
                INTERPRETATION MODEL
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {CANONICAL_RECONSTRUCTION_THEORIES.map((theory) => {
                  const isSelected = selectedTheoryId === theory.id
                  return (
                    <button
                      key={theory.id}
                      type="button"
                      onClick={() => forgottenGameStore.selectReconstructionTheory(theory.id)}
                      style={{
                        textAlign: 'left',
                        padding: '10px 12px',
                        backgroundColor: isSelected ? 'rgba(245, 158, 11, 0.1)' : '#050911',
                        border: isSelected
                          ? '1px solid rgba(245, 158, 11, 0.55)'
                          : '1px solid rgba(148, 163, 184, 0.2)',
                        borderRadius: '4px',
                        color: '#e2e8f0',
                        cursor: 'pointer',
                        fontFamily: 'monospace',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '4px',
                      }}
                    >
                      <div style={{ fontSize: '12px', fontWeight: 700, color: isSelected ? '#fbbf24' : '#f8fafc' }}>
                        [{isSelected ? '●' : '○'}] {theory.title}
                      </div>
                      <div style={{ fontSize: '11px', color: '#94a3b8', lineHeight: 1.45 }}>
                        {theory.summary}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Diagnostic Output */}
            {reconstructionFeedback && (
              <div
                id="game10-reconstruction-feedback"
                style={{
                  padding: '10px 14px',
                  backgroundColor: reconstructionFeedback.isValid
                    ? 'rgba(16, 185, 129, 0.1)'
                    : 'rgba(245, 158, 11, 0.08)',
                  borderLeft: reconstructionFeedback.isValid
                    ? '3px solid #10b981'
                    : '3px solid #f59e0b',
                  fontSize: '11.5px',
                  color: reconstructionFeedback.isValid ? '#6ee7b7' : '#fde68a',
                  lineHeight: 1.5,
                }}
              >
                <div style={{ fontWeight: 700, marginBottom: '2px' }}>
                  {reconstructionFeedback.headline}
                </div>
                {reconstructionFeedback.detail}
              </div>
            )}

            {/* Console Footer */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
              <button
                id="game10-reconstruction-submit"
                type="button"
                onClick={() => forgottenGameStore.submitReconstruction()}
                style={{
                  padding: '9px 20px',
                  backgroundColor: reconstructionStatus === 'validated' ? '#065f46' : '#1e293b',
                  color: reconstructionStatus === 'validated' ? '#6ee7b7' : '#fbbf24',
                  border:
                    reconstructionStatus === 'validated'
                      ? '1px solid rgba(16, 185, 129, 0.6)'
                      : '1px solid rgba(245, 158, 11, 0.55)',
                  borderRadius: '4px',
                  fontSize: '12px',
                  fontWeight: 700,
                  letterSpacing: '0.1em',
                  cursor: 'pointer',
                  fontFamily: 'monospace',
                }}
              >
                VALIDATE RECONSTRUCTION
              </button>

              <button
                type="button"
                onClick={handleCloseReconstruction}
                style={{
                  padding: '9px 20px',
                  backgroundColor: '#1e293b',
                  color: '#94a3b8',
                  border: '1px solid rgba(148, 163, 184, 0.35)',
                  borderRadius: '4px',
                  fontSize: '12px',
                  fontWeight: 700,
                  letterSpacing: '0.12em',
                  cursor: 'pointer',
                  fontFamily: 'monospace',
                }}
              >
                DISENGAGE [ESC / R]
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )

  return createPortal(uiContent, document.body)
}
