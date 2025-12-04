import React, { useRef, useState } from 'react';
import { VisionController } from './components/VisionController';
import { SceneContainer } from './components/Three/SceneContainer';
import { HUDOverlay } from './components/HUD/HUDOverlay';
import { GestureState, SystemStatus } from './types';

const App: React.FC = () => {
  const [status, setStatus] = useState<SystemStatus>(SystemStatus.INITIALIZING);
  
  // This ref acts as the bridge between the MediaPipe loop (VisionController)
  // and the Three.js loop (SceneContainer). Doing this avoids React state 
  // re-renders for every frame of hand movement.
  const gestureStateRef = useRef<GestureState>({
    hands: [],
    interactionMode: 'IDLE',
    lastUpdate: 0,
    activeWidgetIndex: 0,
    newsIndex: 0, // Initial News Index
    isHudVisible: true,
    lastActionTime: 0,
    currentRegion: 'GLOBAL'
  });

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-black text-cyan-400 select-none">
      {/* Background Camera & Vision Processing */}
      <VisionController 
        gestureStateRef={gestureStateRef} 
        onStatusChange={setStatus} 
      />

      {/* 3D Holographic Layer */}
      <div className="absolute inset-0 z-10 pointer-events-none">
        <SceneContainer gestureStateRef={gestureStateRef} />
      </div>

      {/* 2D HUD UI Layer */}
      <div className="absolute inset-0 z-20 pointer-events-none">
        <HUDOverlay status={status} gestureStateRef={gestureStateRef} />
      </div>
      
      {/* Vignette & CRT Scanline Effects */}
      <div className="absolute inset-0 z-30 pointer-events-none bg-[radial-gradient(circle_at_center,transparent_50%,rgba(0,0,0,0.6)_100%)]" />
      <div className="absolute inset-0 z-30 pointer-events-none opacity-10 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%),linear-gradient(90deg,rgba(255,0,0,0.06),rgba(0,255,0,0.02),rgba(0,0,255,0.06))] bg-[length:100%_2px,3px_100%]" />
    </div>
  );
};

export default App;