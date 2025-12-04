import React, { useEffect, useRef } from 'react';
import mpHands from '@mediapipe/hands';
import { GestureState, HandData, SystemStatus, THEME } from '../types';

interface VisionControllerProps {
  gestureStateRef: React.MutableRefObject<GestureState>;
  onStatusChange: (status: SystemStatus) => void;
}

interface Results {
  image: CanvasImageSource;
  multiHandLandmarks: Array<Array<{ x: number; y: number; z: number }>>;
}

const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],         // Thumb
  [0, 5], [5, 6], [6, 7], [7, 8],         // Index
  [5, 9], [9, 10], [10, 11], [11, 12],    // Middle
  [9, 13], [13, 14], [14, 15], [15, 16],  // Ring
  [13, 17], [17, 18], [18, 19], [19, 20], // Pinky
  [0, 17]                                 // Wrist to Pinky Base
];

// --- Local Drawing Utils ---
const drawLandmarksLocal = (
    ctx: CanvasRenderingContext2D, 
    landmarks: any[], 
    style: { color: string, lineWidth: number, radius: number }
) => {
    ctx.fillStyle = style.color;
    for(const lm of landmarks) {
        const x = lm.x * ctx.canvas.width;
        const y = lm.y * ctx.canvas.height;
        ctx.beginPath();
        ctx.arc(x, y, style.radius, 0, 2 * Math.PI);
        ctx.fill();
    }
};

const drawConnectorsLocal = (
    ctx: CanvasRenderingContext2D, 
    landmarks: any[], 
    connections: any[], 
    style: { color: string, lineWidth: number }
) => {
    ctx.strokeStyle = style.color;
    ctx.lineWidth = style.lineWidth;
    ctx.lineCap = 'round';
    
    for(const connection of connections) {
        const startIdx = connection[0];
        const endIdx = connection[1];
        const start = landmarks[startIdx];
        const end = landmarks[endIdx];
        if(start && end) {
            ctx.beginPath();
            ctx.moveTo(start.x * ctx.canvas.width, start.y * ctx.canvas.height);
            ctx.lineTo(end.x * ctx.canvas.width, end.y * ctx.canvas.height);
            ctx.stroke();
        }
    }
};

const ctx_drawLine = (ctx: CanvasRenderingContext2D, p1: any, p2: any, color: string) => {
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2; // Thinner line for connectors
    ctx.setLineDash([5, 5]); // Dashed line for effect
    ctx.moveTo(p1.x * ctx.canvas.width, p1.y * ctx.canvas.height);
    ctx.lineTo(p2.x * ctx.canvas.width, p2.y * ctx.canvas.height);
    ctx.stroke();
    ctx.setLineDash([]);
};

export const VisionController: React.FC<VisionControllerProps> = ({ 
  gestureStateRef, 
  onStatusChange 
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number>(0);
  const streamRef = useRef<MediaStream | null>(null);

  // Tracking history
  const prevHandPos = useRef<{x: number, y: number, time: number} | null>(null);
  
  // Track last known mode to prevent jittery switching
  const lastStableMode = useRef<GestureState['interactionMode']>('IDLE');

  useEffect(() => {
    if (!videoRef.current || !canvasRef.current) return;

    const videoElement = videoRef.current;
    const canvasElement = canvasRef.current;
    const canvasCtx = canvasElement.getContext('2d');

    if (!canvasCtx) return;

    // Helper: Determine if a finger is extended based on joint positions
    const isFingerExtended = (landmarks: any[], tipIdx: number, pipIdx: number, wristIdx: number = 0) => {
        const tip = landmarks[tipIdx];
        const pip = landmarks[pipIdx];
        const wrist = landmarks[wristIdx];
        // Calculate distances
        const dTip = Math.hypot(tip.x - wrist.x, tip.y - wrist.y);
        const dPip = Math.hypot(pip.x - wrist.x, pip.y - wrist.y);
        return dTip > dPip * 1.1; 
    };

    // --- MediaPipe Results Handler ---
    const onResults = (results: Results) => {
      // 1. Draw Camera Feed
      canvasCtx.save();
      canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);
      canvasCtx.drawImage(
        results.image, 0, 0, canvasElement.width, canvasElement.height
      );

      const currentHands: HandData[] = [];
      const PINCH_THRESHOLD = 0.05; // Standardized pinch threshold

      if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
        onStatusChange(SystemStatus.LOCKED);

        for (const landmarks of results.multiHandLandmarks) {
          // --- Feature Extraction ---
          const thumbTip = landmarks[4];
          const indexTip = landmarks[8];
          const pinchDist = Math.sqrt(Math.pow(thumbTip.x - indexTip.x, 2) + Math.pow(thumbTip.y - indexTip.y, 2));
          const isPinching = pinchDist < PINCH_THRESHOLD;

          const extended = [
             isFingerExtended(landmarks, 4, 3),   // Thumb
             isFingerExtended(landmarks, 8, 6),   // Index
             isFingerExtended(landmarks, 12, 10), // Middle
             isFingerExtended(landmarks, 16, 14), // Ring
             isFingerExtended(landmarks, 20, 18)  // Pinky
          ];

          const handCenter = { x: landmarks[9].x, y: landmarks[9].y };

          currentHands.push({
            landmarks,
            isPinching,
            pinchDistance: pinchDist,
            handCenter,
            extendedFingers: extended
          });
        }
      } else {
        onStatusChange(SystemStatus.SCANNING);
        prevHandPos.current = null; 
      }

      // --- ADVANCED GESTURE RECOGNITION (Standardized) ---
      const now = Date.now();
      let mode: GestureState['interactionMode'] = 'IDLE';
      let zoomDist = 0;
      const ACTION_COOLDOWN = 600;

      // Logic Prioritization:
      // 1. Two Hands Pinching -> ZOOM (Highest Priority)
      // 2. One Hand Pinching -> ROTATE
      // 3. One Hand Open -> HOVER/SWIPE
      
      if (currentHands.length === 2) {
          const h1 = currentHands[0];
          const h2 = currentHands[1];

          // Check for Dual Pinch (Standard Zoom Gesture)
          if (h1.isPinching && h2.isPinching) {
              mode = 'ZOOM';
              // Calculate distance between the two hands (centroids)
              const dx = h1.handCenter.x - h2.handCenter.x;
              const dy = h1.handCenter.y - h2.handCenter.y;
              zoomDist = Math.sqrt(dx*dx + dy*dy);
              
              // Visualize the "Elastic Band"
              ctx_drawLine(canvasCtx, h1.handCenter, h2.handCenter, '#ffff00');
          } else {
              // If two hands but not both pinching, fallback to IDLE or potentially single hand rotate if one is pinching
              // For stability, let's allow single hand rotate even if another hand is visible but idle
              if (h1.isPinching) mode = 'ROTATE';
              else if (h2.isPinching) mode = 'ROTATE';
          }
      } 
      else if (currentHands.length === 1) {
          const h = currentHands[0];
          const f = h.extendedFingers;
          const extendedCount = f.filter(Boolean).length;

          if (h.isPinching) {
              mode = 'ROTATE';
          } 
          // Single Hand Zoom Fallback (L-Shape) - keeping as advanced shortcut
          else if (f[1] && !f[3] && !f[4]) {
             // mode = 'ZOOM'; // Disabled in favor of standard gestures to avoid confusion, or can enable if desired.
             // Let's stick to standard. If not pinching, checking swipe.
          }
          
          // Swipe Logic (Open Palm)
          if (extendedCount >= 4 && mode === 'IDLE') {
              if (now - gestureStateRef.current.lastActionTime > ACTION_COOLDOWN) {
                  if (prevHandPos.current) {
                      const dt = now - prevHandPos.current.time;
                      const dx = h.handCenter.x - prevHandPos.current.x;
                      const velocityX = dx / dt; 
                      
                      if (Math.abs(velocityX) > 0.0015) {
                          mode = velocityX < 0 ? 'SWIPE_RIGHT' : 'SWIPE_LEFT';
                          gestureStateRef.current.newsIndex += (velocityX < 0 ? 1 : -1);
                          gestureStateRef.current.lastActionTime = now;
                      }
                  }
                  
                  // Thumb Up Logic
                  if (f[0] && !f[1] && !f[2] && !f[3] && !f[4]) {
                      mode = 'TOGGLE_HUD';
                      gestureStateRef.current.isHudVisible = !gestureStateRef.current.isHudVisible;
                      gestureStateRef.current.lastActionTime = now;
                  }
              }
          }
      }

      // --- VISUAL FEEDBACK DRAWING ---
      currentHands.forEach(h => {
          let color = THEME.primary;
          if (mode === 'ZOOM') color = '#ffff00';
          else if (mode === 'ROTATE' && h.isPinching) color = '#00ff00';
          else if (mode.includes('SWIPE')) color = '#ff3366';
          
          drawConnectorsLocal(canvasCtx, h.landmarks, HAND_CONNECTIONS, { color: color, lineWidth: 2 });
          drawLandmarksLocal(canvasCtx, h.landmarks, { color: '#ffffff', lineWidth: 1, radius: 4 });
      });

      canvasCtx.restore();

      // --- STATE UPDATES ---
      
      // Reset tracking refs if mode changes drastically
      if (mode !== lastStableMode.current) {
          prevHandPos.current = null;
      }

      // Update Ref for next frame calculation
      if (currentHands.length > 0) {
          prevHandPos.current = {
             x: currentHands[0].handCenter.x,
             y: currentHands[0].handCenter.y,
             time: now
          };
      }

      lastStableMode.current = mode;
      
      // Update Shared State
      gestureStateRef.current.hands = currentHands;
      gestureStateRef.current.interactionMode = mode;
      gestureStateRef.current.zoomDistance = zoomDist; // Pass the 2-hand distance
      gestureStateRef.current.lastUpdate = now;
    };

    // --- Initialize Hands ---
    const HandsClass = (mpHands as any).Hands || mpHands;
    
    if (!HandsClass) {
        onStatusChange(SystemStatus.ERROR);
        return;
    }

    const hands = new HandsClass({
      locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
    });

    hands.setOptions({
      maxNumHands: 2, // ENABLE DUAL HANDS
      modelComplexity: 1,
      minDetectionConfidence: 0.5, // Slightly lower for faster tracking
      minTrackingConfidence: 0.5
    });

    hands.onResults(onResults);

    // --- Start Camera ---
    const startCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' }
        });
        streamRef.current = stream;
        videoElement.srcObject = stream;
        await new Promise<void>((resolve) => {
           videoElement.onloadedmetadata = () => videoElement.play().then(() => resolve());
        });
        onStatusChange(SystemStatus.SCANNING);
        const sendFrame = async () => {
           if (videoElement.paused || videoElement.ended) return;
           try { await hands.send({ image: videoElement }); } catch (e) {}
           requestRef.current = requestAnimationFrame(sendFrame);
        };
        sendFrame();
      } catch (err) {
        console.error("Camera error:", err);
        onStatusChange(SystemStatus.ERROR);
      }
    };

    startCamera();

    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
      if (streamRef.current) streamRef.current.getTracks().forEach(track => track.stop());
      hands.close();
    };
  }, [gestureStateRef, onStatusChange]);

  return (
    <>
      <video ref={videoRef} className="hidden" playsInline muted />
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full object-cover transform -scale-x-100" width={1280} height={720} />
    </>
  );
};