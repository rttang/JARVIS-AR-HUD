import React from 'react';
import { Canvas } from '@react-three/fiber';
import { HologramGlobe } from './HologramGlobe';
import { GestureState } from '../../types';

interface SceneContainerProps {
  gestureStateRef: React.MutableRefObject<GestureState>;
}

export const SceneContainer: React.FC<SceneContainerProps> = ({ gestureStateRef }) => {
  return (
    <Canvas
      camera={{ position: [0, 0, 5], fov: 45 }}
      gl={{ alpha: true, antialias: true, toneMappingExposure: 1.0 }}
      className="w-full h-full"
    >
      {/* Cinematic Lighting Setup */}
      <ambientLight intensity={0.4} color="#ffffff" /> {/* Reduced ambient for contrast */}
      <directionalLight position={[5, 3, 5]} intensity={3.5} color="#ffffff" castShadow /> {/* Main Sun Light */}
      <pointLight position={[-10, -5, -10]} intensity={1.0} color="#0044ff" /> {/* Rim Light (Blue) */}
      <HologramGlobe gestureStateRef={gestureStateRef} />
    </Canvas>
  );
};