import { useState, useCallback, useEffect } from 'react'
import { Canvas } from '@react-three/fiber'
import { Scene, type GameStage } from './scenes/Scene'
import { TheWatcherUI } from './components/games/game04'
import { TheDrowningHallUI } from './components/games/game05'
import { TheEndlessMazeUI } from './components/games/game06'
import { TheMirrorTrialUI } from './components/games/game07'
import { TheWard13UI } from './components/games/game08'
import { TheControlRoomUI } from './components/games/game09'
import { TheForgottenGameUI } from './components/games/game10'
import './App.css'

function Game11Placeholder() {
  useEffect(() => {
    if (typeof document !== 'undefined' && document.pointerLockElement) {
      document.exitPointerLock?.()
    }
  }, [])

  return (
    <div
      id="game11-placeholder-dom"
      role="region"
      aria-label="Game 11 Transition"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1100,
        backgroundColor: '#02050b',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
        fontFamily: 'monospace',
        color: '#e2e8f0',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '580px',
          backgroundColor: '#090d16',
          border: '1px solid rgba(56, 189, 248, 0.45)',
          borderRadius: '5px',
          padding: '28px 32px',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
        }}
      >
        <div style={{ fontSize: '11px', letterSpacing: '0.2em', color: '#38bdf8', fontWeight: 700 }}>
          GAME 11 // THRESHOLD UNSEALED
        </div>
        <div style={{ fontSize: '20px', fontWeight: 700, color: '#f8fafc' }}>
          THE LAST DOOR — AWAITING IMPLEMENTATION
        </div>
        <div style={{ fontSize: '13px', lineHeight: 1.6, color: '#cbd5e1' }}>
          You rejected the facility’s fabricated history and collapsed the memory manipulation matrix. Game 11 begins beyond this threshold.
        </div>
      </div>
    </div>
  )
}

function App() {
  const [currentStage, setCurrentStage] = useState<GameStage>('hallway')

  const handleStageChange = useCallback((nextStage: GameStage) => {
    setCurrentStage(nextStage)
  }, [])

  return (
    <div className="game-container">
      <div className="canvas-wrapper">
        <Canvas
          shadows
          camera={{
            fov: 70,
            position: [0, 1.65, 5.2],
            near: 0.1,
            far: 40,
          }}
          gl={{
            antialias: true,
            powerPreference: 'high-performance',
          }}
        >
          <Scene onStageChange={handleStageChange} />
        </Canvas>
      </div>

      {/* Game 04 DOM UI Layer (Outside Canvas) */}
      <TheWatcherUI />

      {/* Game 05 DOM UI Layer (Outside Canvas) */}
      <TheDrowningHallUI />

      {/* Game 06 DOM UI Layer (Outside Canvas) */}
      <TheEndlessMazeUI />

      {/* Game 07 DOM UI Layer (Outside Canvas) */}
      <TheMirrorTrialUI />

      {/* Game 08 DOM UI Layer (Outside Canvas) */}
      <TheWard13UI />

      {/* Game 09 DOM UI Layer (Outside Canvas) */}
      <TheControlRoomUI />

      {/* Game 10 DOM UI Layer (Outside Canvas) */}
      <TheForgottenGameUI />

      {/* Game 11 Placeholder DOM Layer (Outside Canvas) */}
      {currentStage === 'game11' && <Game11Placeholder />}

      {/* Atmospheric UI Overlay */}
      <div className="hud-overlay">
        <header className="game-title">The Last Door</header>
        <div className="crosshair" />
        <footer className="instructions">
          Click to look • WASD to move • SHIFT to sprint • ESC to release
        </footer>
      </div>
    </div>
  )
}

export default App
