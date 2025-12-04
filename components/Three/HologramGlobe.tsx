import React, { useRef, useMemo, useEffect } from 'react';
import { useFrame, useThree, useLoader } from '@react-three/fiber';
import * as THREE from 'three';
import { GestureState } from '../../types';

interface HologramGlobeProps {
  gestureStateRef: React.MutableRefObject<GestureState>;
}

export const HologramGlobe: React.FC<HologramGlobeProps> = ({ gestureStateRef }) => {
  const meshRef = useRef<THREE.Group>(null);
  const earthRef = useRef<THREE.Mesh>(null);
  const cityGridRef = useRef<THREE.Mesh>(null);
  const cloudsRef = useRef<THREE.Mesh>(null);
  const cursorRef = useRef<THREE.Mesh>(null);
  const beaconRef = useRef<THREE.Mesh>(null);
  const { viewport } = useThree();

  const [colorMap, specularMap, normalMap, cloudsMap, cityGridMap] = useLoader(THREE.TextureLoader, [
    'https://upload.wikimedia.org/wikipedia/commons/8/83/Equirectangular_projection_SW.jpg',
    'https://raw.githubusercontent.com/mrdoob/three.js/master/examples/textures/planets/earth_specular_2048.jpg',
    'https://raw.githubusercontent.com/mrdoob/three.js/master/examples/textures/planets/earth_normal_2048.jpg',
    'https://raw.githubusercontent.com/mrdoob/three.js/master/examples/textures/planets/earth_clouds_1024.png',
    'https://raw.githubusercontent.com/mrdoob/three.js/master/examples/textures/uv_grid_opengl.jpg'
  ]);

  useEffect(() => {
      colorMap.anisotropy = 16; 
      cityGridMap.wrapS = THREE.RepeatWrapping;
      cityGridMap.wrapT = THREE.RepeatWrapping;
      cityGridMap.repeat.set(100, 100); 
      cityGridMap.anisotropy = 16;
      cityGridMap.magFilter = THREE.LinearFilter;
      cityGridMap.minFilter = THREE.LinearMipMapLinearFilter;
  }, [colorMap, cityGridMap]);

  const prevHandPos = useRef<{ x: number, y: number } | null>(null);
  const prevPinchDist = useRef<number | null>(null); // For single hand L-shape fallback
  const prevZoomDist = useRef<number | null>(null); // For dual hand zoom
  
  const targetRotation = useRef(new THREE.Euler(0, 0, 0));
  const targetScale = useRef(1.3);

  const particleCount = 400;
  const particlesPosition = useMemo(() => {
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos((Math.random() * 2) - 1);
      const r = 3.5 + Math.random() * 4.0;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);
    }
    return positions;
  }, []);

  useFrame(() => {
     if (!beaconRef.current || !gestureStateRef.current.targetLocation) {
         if (beaconRef.current) beaconRef.current.visible = false;
         return;
     }

     const { lat, lon } = gestureStateRef.current.targetLocation;
     const phi = (90 - lat) * (Math.PI / 180);
     const theta = (lon + 180) * (Math.PI / 180);
     const r = 1.505; 

     const x = -(r * Math.sin(phi) * Math.cos(theta));
     const z = (r * Math.sin(phi) * Math.sin(theta));
     const y = (r * Math.cos(phi));

     beaconRef.current.position.set(x, y, z);
     beaconRef.current.lookAt(new THREE.Vector3(0,0,0)); 
     beaconRef.current.visible = true;
     
     const time = Date.now() * 0.005;
     const scale = 1 + Math.sin(time) * 0.3;
     beaconRef.current.scale.set(scale, 1, scale);
  });

  useFrame((state, delta) => {
    if (!meshRef.current) return;
    
    const gesture = gestureStateRef.current;
    
    // --- PHYSICS ---
    meshRef.current.rotation.x = THREE.MathUtils.lerp(meshRef.current.rotation.x, targetRotation.current.x, 0.1);
    meshRef.current.rotation.y = THREE.MathUtils.lerp(meshRef.current.rotation.y, targetRotation.current.y, 0.1);
    meshRef.current.scale.setScalar(THREE.MathUtils.lerp(meshRef.current.scale.x, targetScale.current, 0.1));

    if (cloudsRef.current) cloudsRef.current.rotation.y += 0.0001;

    // --- LOD System ---
    const currentScale = meshRef.current.scale.x;
    if (cityGridRef.current) {
        let opacity = 0;
        if (currentScale > 2.0) {
            opacity = Math.min(0.8, (currentScale - 2.0) / 2.5);
        }
        const material = cityGridRef.current.material as THREE.MeshBasicMaterial;
        material.opacity = THREE.MathUtils.lerp(material.opacity, opacity, 0.1);
        material.visible = material.opacity > 0.01;
        cityGridRef.current.rotation.y -= 0.0002; 
    }

    // --- Region ---
    const rot = meshRef.current.rotation.y % (Math.PI * 2);
    const normRot = rot < 0 ? rot + Math.PI * 2 : rot;
    let detectedRegion: GestureState['currentRegion'] = 'GLOBAL';
    if (meshRef.current.scale.x > 2.0) {
        if (normRot > 0.5 && normRot < 2.5) detectedRegion = 'AMERICAS';
        else if (normRot > 2.5 && normRot < 4.5) detectedRegion = 'APAC';
        else detectedRegion = 'EMEA';
    }
    gesture.currentRegion = detectedRegion;

    if (gesture.interactionMode === 'RESET_VIEW') {
        targetRotation.current.set(0, 0, 0);
        targetScale.current = 1.3;
    }

    // --- INTERACTION LOGIC ---

    // 1. ZOOM (Dual Hand Standard)
    if (gesture.interactionMode === 'ZOOM' && gesture.zoomDistance !== undefined) {
        prevHandPos.current = null; // Clear rotate history
        
        if (prevZoomDist.current !== null) {
            // Calculate relative scale factor
            // E.g., if distance doubles, scale should increase significantly
            const delta = gesture.zoomDistance - prevZoomDist.current;
            
            // Sensitivity
            const ZOOM_SPEED = 5.0; 
            targetScale.current = Math.max(0.8, Math.min(8.0, targetScale.current + delta * ZOOM_SPEED));
        }
        prevZoomDist.current = gesture.zoomDistance;
    } 
    else {
        prevZoomDist.current = null;
    }

    // 2. ROTATE (Single Hand Standard)
    if (gesture.interactionMode === 'ROTATE' && gesture.hands.length > 0) {
      // Find the pinching hand (could be either)
      const hand = gesture.hands.find(h => h.isPinching) || gesture.hands[0];
      const currentPos = hand.handCenter;
      
      if (prevHandPos.current) {
        const deltaX = (currentPos.x - prevHandPos.current.x) * 6.0; 
        const deltaY = (currentPos.y - prevHandPos.current.y) * 6.0;
        targetRotation.current.y -= deltaX;
        targetRotation.current.x -= deltaY;
        targetRotation.current.x = Math.max(-1.2, Math.min(1.2, targetRotation.current.x));
      }
      prevHandPos.current = currentPos;
    } 
    else {
        // Only clear if not in ZOOM (handled above)
        if (gesture.interactionMode !== 'ZOOM') prevHandPos.current = null;
    }

    // Cursor
    if (cursorRef.current && gesture.hands.length > 0) {
        // Use primary hand for cursor
        const hand = gesture.hands[0].handCenter;
        const x = (0.5 - hand.x) * viewport.width;
        const y = (0.5 - hand.y) * viewport.height;
        cursorRef.current.position.lerp(new THREE.Vector3(x, y, 4.0), 0.3);
        cursorRef.current.visible = true;
        
        let color = new THREE.Color('#00f0ff');
        let scale = 1.0;
        if (gesture.interactionMode === 'ROTATE') { color = new THREE.Color('#00ff00'); scale = 0.5; }
        if (gesture.interactionMode === 'ZOOM') { color = new THREE.Color('#ffff00'); scale = 1.5; } // Yellow for dual pinch
        if (gesture.interactionMode.includes('SWIPE')) { color = new THREE.Color('#ff0066'); }
        
        (cursorRef.current.material as THREE.MeshBasicMaterial).color.lerp(color, 0.2);
        cursorRef.current.scale.setScalar(THREE.MathUtils.lerp(cursorRef.current.scale.x, scale, 0.1));
    } else if (cursorRef.current) {
        cursorRef.current.visible = false;
    }
  });

  return (
    <>
        <group ref={meshRef} position={[-1.5, 0, 0]}>
            <mesh ref={earthRef}>
                <sphereGeometry args={[1.5, 128, 128]} /> 
                <meshPhongMaterial 
                    map={colorMap} 
                    normalMap={normalMap} 
                    normalScale={new THREE.Vector2(3.0, 3.0)}
                    specularMap={specularMap} 
                    specular={new THREE.Color(0x222222)} 
                    shininess={15}
                />
            </mesh>

            <mesh ref={cityGridRef} scale={[1.001, 1.001, 1.001]}>
                <sphereGeometry args={[1.5, 128, 128]} />
                <meshBasicMaterial 
                    map={cityGridMap} 
                    color="#00ffff"
                    transparent 
                    opacity={0} 
                    blending={THREE.AdditiveBlending}
                    side={THREE.DoubleSide}
                    depthWrite={false} 
                />
            </mesh>
            
            <mesh ref={beaconRef} visible={false}>
                <cylinderGeometry args={[0.005, 0.005, 1.0, 8]} />
                <meshBasicMaterial color="#ff0000" transparent opacity={0.8} />
            </mesh>

            <mesh ref={cloudsRef} scale={[1.015, 1.015, 1.015]}>
                <sphereGeometry args={[1.5, 128, 128]} />
                <meshPhongMaterial 
                    map={cloudsMap} 
                    transparent 
                    opacity={0.6} 
                    blending={THREE.AdditiveBlending} 
                    side={THREE.DoubleSide} 
                    depthWrite={false}
                />
            </mesh>

             <mesh scale={[1.15, 1.15, 1.15]}>
                <sphereGeometry args={[1.5, 64, 64]} />
                <meshBasicMaterial 
                    color="#0066ff" 
                    transparent 
                    opacity={0.08} 
                    side={THREE.BackSide}
                    blending={THREE.AdditiveBlending}
                />
            </mesh>

            <points>
                <bufferGeometry>
                <bufferAttribute attach="attributes-position" count={particlesPosition.length / 3} array={particlesPosition} itemSize={3} />
                </bufferGeometry>
                <pointsMaterial size={0.02} color="#ffffff" transparent opacity={0.5} />
            </points>
        </group>
        
        <mesh ref={cursorRef} visible={false}>
            <ringGeometry args={[0.08, 0.1, 32]} />
            <meshBasicMaterial color="#00f0ff" transparent opacity={0.8} side={THREE.DoubleSide} />
        </mesh>
    </>
  );
};