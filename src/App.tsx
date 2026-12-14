import { Canvas } from '@react-three/fiber'
import { Scene } from './scenes/Scene'
import { TheWatcherUI } from './components/games/game04'
import { TheDrowningHallUI } from './components/games/game05'
import { TheEndlessMazeUI } from './components/games/game06'
import { TheMirrorTrialUI } from './components/games/game07'
import { TheWard13UI } from './components/games/game08'
import { TheControlRoomUI } from './components/games/game09'
import { TheForgottenGameUI } from './components/games/game10'
import { TheLastDoorUI } from './components/games/game11/TheLastDoorUI'
import './App.css'

function App() {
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
          <Scene />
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

      {/* Game 11 DOM UI Layer (Outside Canvas) */}
      <TheLastDoorUI />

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
