import React, { useEffect, useRef } from 'react';
import { SimplexNoise } from '../utils/simplex';

// Declare MediaPipe globals on window
declare global {
  interface Window {
    Hands: any;
    Camera: any;
  }
}

interface FluidSimulationProps {
    enableWebcam: boolean;
}

// A rock is now a cluster of spheres to form an irregular shape
interface RockSegment {
  dx: number; 
  dy: number; 
  dz: number; 
  r: number;  
}

interface Rock {
  x: number;
  y: number;
  z: number;
  segments: RockSegment[];
  boundsRadius: number; 
}

interface GridSphere {
  x: number;
  y: number;
  z: number;
  r: number;
  rSq: number; 
}

// Shared state for interaction to bridge React effects
interface InteractionState {
  mouseX: number;
  mouseY: number;
  lastMouseX: number;
  lastMouseY: number;
  mouseVx: number;
  mouseVy: number;
  isMouseDown: number; // 0 or 1 (using number for easier math, boolean logic applies)
  isHandActive: boolean;
}

const FluidSimulation: React.FC<FluidSimulationProps> = ({ enableWebcam }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  
  // Refs for cleanup and state sharing
  const animationRef = useRef<number>(0);
  const cameraRef = useRef<any>(null);
  const handsRef = useRef<any>(null);
  
  // Interaction state shared between event handlers, webcam, and animation loop
  const interactionRef = useRef<InteractionState>({
    mouseX: -1000,
    mouseY: -1000,
    lastMouseX: -1000,
    lastMouseY: -1000,
    mouseVx: 0,
    mouseVy: 0,
    isMouseDown: 0,
    isHandActive: false,
  });

  // ----------------------------------------------------------------
  // 1. Event Listeners (Mouse/Touch)
  // ----------------------------------------------------------------
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const state = interactionRef.current;
      state.isHandActive = false; // Mouse overrides hand
      const x = e.clientX;
      const y = e.clientY;

      if (state.lastMouseX === -1000) {
        state.lastMouseX = x;
        state.lastMouseY = y;
      }
      state.mouseVx = x - state.lastMouseX;
      state.mouseVy = y - state.lastMouseY;
      state.lastMouseX = x;
      state.lastMouseY = y;
      state.mouseX = x;
      state.mouseY = y;
    };

    const handleMouseDown = () => {
      const state = interactionRef.current;
      state.isHandActive = false;
      state.isMouseDown = 1;
    };

    const handleMouseUp = () => {
      interactionRef.current.isMouseDown = 0;
    };

    const handleTouchMove = (e: TouchEvent) => {
      const state = interactionRef.current;
      if (e.touches.length > 0) {
        state.isHandActive = false;
        const x = e.touches[0].clientX;
        const y = e.touches[0].clientY;

        if (state.lastMouseX === -1000) {
          state.lastMouseX = x;
          state.lastMouseY = y;
        }
        state.mouseVx = x - state.lastMouseX;
        state.mouseVy = y - state.lastMouseY;
        state.lastMouseX = x;
        state.lastMouseY = y;
        state.mouseX = x;
        state.mouseY = y;
      }
    };

    const handleTouchStart = (e: TouchEvent) => {
      const state = interactionRef.current;
      state.isHandActive = false;
      if (e.touches.length > 0) {
        const x = e.touches[0].clientX;
        const y = e.touches[0].clientY;
        state.mouseX = x;
        state.mouseY = y;
        state.lastMouseX = x;
        state.lastMouseY = y;
        state.isMouseDown = 1;
      }
    };

    const handleTouchEnd = () => {
      interactionRef.current.isMouseDown = 0;
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mouseup', handleMouseUp);
    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('touchstart', handleTouchStart, { passive: false });
    window.addEventListener('touchend', handleTouchEnd);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchend', handleTouchEnd);
    };
  }, []);

  // ----------------------------------------------------------------
  // 2. Webcam / MediaPipe Setup
  // ----------------------------------------------------------------
  useEffect(() => {
    if (!enableWebcam) {
      if (cameraRef.current) {
        cameraRef.current.stop();
        cameraRef.current = null;
      }
      return;
    }

    // Helper to update state from hand data
    const updateFromHand = (x: number, y: number, isPinching: boolean) => {
      const state = interactionRef.current;
      state.isHandActive = true;

      if (state.lastMouseX === -1000 || !state.isHandActive) {
        state.lastMouseX = x;
        state.lastMouseY = y;
      }

      // Hand moves smoother/slower than mouse, boost velocity
      state.mouseVx = (x - state.lastMouseX) * 1.5;
      state.mouseVy = (y - state.lastMouseY) * 1.5;
      
      state.lastMouseX = x;
      state.lastMouseY = y;
      state.mouseX = x;
      state.mouseY = y;
      state.isMouseDown = isPinching ? 1 : 0;
    };

    const startCamera = async () => {
      if (window.Hands && window.Camera && videoRef.current) {
        const hands = new window.Hands({
          locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
        });

        hands.setOptions({
          maxNumHands: 1,
          modelComplexity: 1,
          minDetectionConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });

        hands.onResults((results: any) => {
          if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
            const landmarks = results.multiHandLandmarks[0];
            const indexTip = landmarks[8];
            const thumbTip = landmarks[4];
            
            if (canvasRef.current) {
               const w = canvasRef.current.width;
               const h = canvasRef.current.height;
               // Mirror X
               const x = (1 - indexTip.x) * w;
               const y = indexTip.y * h;

               const dx = indexTip.x - thumbTip.x;
               const dy = indexTip.y - thumbTip.y;
               const dist = Math.sqrt(dx * dx + dy * dy);
               const isPinching = dist < 0.05;

               updateFromHand(x, y, isPinching);
            }
          }
        });
        handsRef.current = hands;

        const camera = new window.Camera(videoRef.current, {
          onFrame: async () => {
            if (handsRef.current) {
              await handsRef.current.send({ image: videoRef.current });
            }
          },
          width: 640,
          height: 480,
        });
        cameraRef.current = camera;
        camera.start();
      }
    };

    startCamera();

    return () => {
      if (cameraRef.current) {
        cameraRef.current.stop();
      }
    };
  }, [enableWebcam]);

  // ----------------------------------------------------------------
  // 3. Fluid Simulation Loop
  // ----------------------------------------------------------------
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const simplex = new SimplexNoise();
    
    // Config
    const particleCount = 24000; 
    const gravity = 0.3;        
    const friction = 0.96;      
    const noiseScale = 0.001;   
    const timeScale = 0.001;    
    const focalLength = 600; 
    const zDepth = 400; 
    
    let w = 0;
    let h = 0;
    let cx = 0;
    let cy = 0;
    let time = 0;
    let rocks: Rock[] = [];

    const CELL_SIZE = 50; 
    let gridCols = 0;
    let gridRows = 0;
    let collisionGrid: GridSphere[][] = []; 

    const STRIDE = 8;
    const particles = new Float32Array(particleCount * STRIDE);

    // Helper Functions for Physics Setup
    const createIrregularRock = (x: number, y: number, z: number, scaleMult: number = 1.0): Rock => {
        const segments: RockSegment[] = [];
        const baseSize = (50 + Math.random() * 40) * scaleMult;
        const numSegments = 4 + Math.floor(Math.random() * 5);
        segments.push({ dx: 0, dy: 0, dz: 0, r: baseSize });
        let maxDist = baseSize;
        for (let i = 0; i < numSegments; i++) {
            const angle = Math.random() * Math.PI * 2;
            const dist = Math.random() * baseSize * 0.6;
            const r = baseSize * (0.4 + Math.random() * 0.5);
            const dz = (Math.random() - 0.5) * baseSize * 1.0;
            segments.push({
                dx: Math.cos(angle) * dist,
                dy: Math.sin(angle) * dist * 0.5,
                dz: dz,
                r: r
            });
            const totalDist = dist + r;
            if (totalDist > maxDist) maxDist = totalDist;
        }
        return { x, y, z, segments, boundsRadius: maxDist };
    };

    const buildSpatialGrid = () => {
        gridCols = Math.ceil(w / CELL_SIZE);
        gridRows = Math.ceil(h / CELL_SIZE);
        collisionGrid = new Array(gridCols * gridRows).fill(null).map(() => []);
        rocks.forEach(rock => {
            rock.segments.forEach(seg => {
                const ax = rock.x + seg.dx;
                const ay = rock.y + seg.dy;
                const az = rock.z + seg.dz;
                const r = seg.r;
                const minCol = Math.floor((ax - r) / CELL_SIZE);
                const maxCol = Math.floor((ax + r) / CELL_SIZE);
                const minRow = Math.floor((ay - r) / CELL_SIZE);
                const maxRow = Math.floor((ay + r) / CELL_SIZE);
                const sphere: GridSphere = { x: ax, y: ay, z: az, r, rSq: r * r };
                for (let c = Math.max(0, minCol); c <= Math.min(gridCols - 1, maxCol); c++) {
                    for (let row = Math.max(0, minRow); row <= Math.min(gridRows - 1, maxRow); row++) {
                        collisionGrid[row * gridCols + c].push(sphere);
                    }
                }
            });
        });
    };

    const initRocks = () => {
        rocks = [];
        const zoneWidth = w * 0.30; 
        const verticalShift = h * 0.2; 
        const numberOfRocks = 20 + Math.floor(zoneWidth / 30); 
        for (let i = 0; i < numberOfRocks; i++) {
            const t = (i / (numberOfRocks - 1)) * 2 - 1; 
            const shapeHeight = (1 - Math.pow(Math.abs(t), 1.8)) * 300; 
            const xPos = cx + (t * (zoneWidth * 0.5)) + (Math.random() - 0.5) * 30;
            const yPos = h - 40 - shapeHeight - (Math.random() * 60) + verticalShift;
            const zPos = (Math.random() - 0.5) * 150; 
            rocks.push(createIrregularRock(xPos, yPos, zPos));
        }
        const fillerCount = numberOfRocks * 0.8;
        for (let i = 0; i < fillerCount; i++) {
             const t = (Math.random() * 2 - 1);
             const shapeHeight = (1 - Math.pow(Math.abs(t), 1.8)) * 250; 
             const xPos = cx + (t * (zoneWidth * 0.5)) + (Math.random() - 0.5) * 50;
             const yPos = h - 20 - shapeHeight - (Math.random() * 100) + verticalShift;
             const zPos = (Math.random() - 0.5) * 100; 
             rocks.push(createIrregularRock(xPos, yPos, zPos, 0.7));
        }
        buildSpatialGrid();
    };

    const resetParticle = (i: number, fullReset: boolean = false) => {
        const idx = i * STRIDE;
        if (fullReset) {
            const spread = w * 0.12; 
            particles[idx] = cx + (Math.random() - 0.5) * spread;
            particles[idx + 1] = Math.random() * h; 
            particles[idx + 2] = (Math.random() - 0.5) * zDepth * 0.5; 
        } else {
            const rand = (Math.random() + Math.random() + Math.random() - 1.5) / 1.5; 
            const spread = w * 0.10; 
            particles[idx] = cx + rand * spread; 
            particles[idx + 1] = -10 - Math.random() * 50; 
            particles[idx + 2] = (Math.random() - 0.5) * 100; 
        }
        particles[idx + 3] = 0; 
        particles[idx + 4] = 8 + Math.random() * 4; 
        particles[idx + 5] = 0; 
        particles[idx + 6] = 1.0; 
        particles[idx + 7] = Math.random(); 
    };

    const initParticles = () => {
        for (let i = 0; i < particleCount; i++) {
            resetParticle(i, true);
        }
    };

    const resolveSphereCollision = (idx: number, sx: number, sy: number, sz: number, radius: number, rSq: number, flowOver: boolean) => {
        const x = particles[idx];
        const y = particles[idx + 1];
        const z = particles[idx + 2];
        const dx = x - sx;
        const dy = y - sy;
        const dz = z - sz;
        const distSq = dx*dx + dy*dy + dz*dz;
        const minDist = radius + 1;
        const minDistSq = minDist * minDist;
        if (distSq < minDistSq) {
            const dist = Math.sqrt(distSq);
            const nx = dx / dist;
            const ny = dy / dist;
            const nz = dz / dist;
            const penetration = minDist - dist;
            particles[idx] += nx * penetration;
            particles[idx + 1] += ny * penetration;
            particles[idx + 2] += nz * penetration;
            particles[idx + 3] *= 0.3; 
            particles[idx + 4] *= 0.3;
            particles[idx + 5] *= 0.3;
            particles[idx + 3] += nx * 0.5; 
            particles[idx + 4] += ny * 0.5;
            particles[idx + 5] += nz * 0.5;
            if (flowOver && ny < -0.1) {
                particles[idx + 3] += nx * 0.5; 
                particles[idx + 5] -= 0.8; 
            }
            return true;
        }
        return false;
    };

    const resize = () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
      cx = w / 2;
      cy = h / 2;
      initRocks();
    };
    window.addEventListener('resize', resize);
    resize();
    initParticles();

    // Animation Loop
    const draw = () => {
        const state = interactionRef.current;
        
        // Clear with transparency
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)'; 
        ctx.fillRect(0, 0, w, h);

        time += timeScale;
        
        // Decay mouse velocity
        state.mouseVx *= 0.9;
        state.mouseVy *= 0.9;

        // Draw Obstacles
        ctx.fillStyle = '#050505';
        for (const rock of rocks) {
             const scale = focalLength / (focalLength + rock.z);
             for (const seg of rock.segments) {
                 const rX = (rock.x + seg.dx - cx) * scale + cx;
                 const rY = (rock.y + seg.dy - cy) * scale + cy;
                 const rR = seg.r * scale;
                 ctx.beginPath();
                 ctx.arc(rX, rY, rR, 0, Math.PI * 2);
                 ctx.fill();
             }
        }
        
        ctx.globalCompositeOperation = 'lighter';

        for (let i = 0; i < particleCount; i++) {
            const idx = i * STRIDE;
            
            particles[idx + 4] += gravity; 

            const n = simplex.noise3D(particles[idx] * noiseScale, particles[idx + 1] * noiseScale, time);
            particles[idx + 3] += n * 0.02; 
            particles[idx + 5] += n * 0.02;

            // Interaction
            if (state.mouseX > -500) {
                const mx = state.mouseX;
                const my = state.mouseY;
                const dx = particles[idx] - mx;
                const dy = particles[idx + 1] - my;
                const distSq = dx*dx + dy*dy;

                if (state.isMouseDown) {
                    // ATTRACTION
                    const pullRadius = 350; 
                    const pullRSq = pullRadius * pullRadius;
                    if (distSq < pullRSq) {
                         const dist = Math.sqrt(distSq);
                         const nx = dx / dist;
                         const ny = dy / dist;
                         const strength = 1.5;
                         particles[idx + 3] -= nx * strength; 
                         particles[idx + 4] -= ny * strength; 
                         particles[idx + 3] *= 0.90;
                         particles[idx + 4] *= 0.90;
                    }
                } else {
                    // REPULSION
                    const interactionRadius = 60; 
                    const interactionRSq = interactionRadius * interactionRadius;
                    if (distSq < interactionRSq) { 
                         const dist = Math.sqrt(distSq);
                         const nx = dx / dist;
                         const ny = dy / dist;
                         const pen = interactionRadius - dist;
                         particles[idx] += nx * pen;
                         particles[idx + 1] += ny * pen;
                         const mouseSpeed = Math.sqrt(state.mouseVx * state.mouseVx + state.mouseVy * state.mouseVy);
                         const forceMultiplier = Math.min(mouseSpeed * 0.3, 20);
                         particles[idx + 3] += nx * forceMultiplier;
                         particles[idx + 4] += ny * forceMultiplier;
                         particles[idx + 3] += state.mouseVx * 0.2;
                         particles[idx + 4] += state.mouseVy * 0.2;
                         particles[idx + 5] += (Math.random() - 0.5) * forceMultiplier;
                    }
                }
            }

            // Collisions
            let hitRock = false;
            const col = (particles[idx] / CELL_SIZE) | 0;
            const row = (particles[idx + 1] / CELL_SIZE) | 0;
            if (col >= 0 && col < gridCols && row >= 0 && row < gridRows) {
                const spheres = collisionGrid[row * gridCols + col];
                if (spheres) {
                    for (let j = 0; j < spheres.length; j++) {
                        const s = spheres[j];
                         if (resolveSphereCollision(idx, s.x, s.y, s.z, s.r, s.rSq, true)) {
                            hitRock = true;
                        }
                    }
                }
            }

            particles[idx + 3] *= friction;
            particles[idx + 4] *= friction;
            particles[idx + 5] *= friction;
            particles[idx] += particles[idx + 3];
            particles[idx + 1] += particles[idx + 4];
            particles[idx + 2] += particles[idx + 5];

            if (particles[idx + 1] > h + 50) resetParticle(i);
            if (Math.abs(particles[idx] - cx) > w * 0.35) {
                 if (Math.random() > 0.98) resetParticle(i);
            }

            // Render Particle
            const z = particles[idx + 2];
            let scaleFactor = focalLength / (focalLength + z);
            if (scaleFactor < 0) scaleFactor = 0;
            const px = (particles[idx] - cx) * scaleFactor + cx;
            const py = (particles[idx + 1] - cy) * scaleFactor + cy;
            const speed = Math.abs(particles[idx + 4]); 
            let alpha = 0.6; 
            if (speed > 10) alpha = 0.3; 
            else if (speed < 3 || hitRock) alpha = 0.9; 
            alpha *= Math.max(0.05, 1 - (z / zDepth) * 0.6);
            const size = Math.max(0.5, 2.0 * scaleFactor);
            const r = 60;
            const g = 200;
            const b = 255;
            ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(2)})`;
            ctx.fillRect(px, py, size, size);
        }

        // Draw Hand Overlay
        if (enableWebcam && state.isHandActive && state.mouseX > -500) {
             ctx.globalCompositeOperation = 'source-over';
             ctx.strokeStyle = state.isMouseDown ? '#ff0055' : '#00ffcc';
             ctx.lineWidth = 3;
             ctx.beginPath();
             ctx.arc(state.mouseX, state.mouseY, 20, 0, Math.PI * 2);
             ctx.stroke();
             // Crosshair
             ctx.beginPath();
             ctx.moveTo(state.mouseX - 10, state.mouseY);
             ctx.lineTo(state.mouseX + 10, state.mouseY);
             ctx.moveTo(state.mouseX, state.mouseY - 10);
             ctx.lineTo(state.mouseX, state.mouseY + 10);
             ctx.stroke();
        }

        animationRef.current = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(animationRef.current);
    };
  }, []); // Run once on mount

  return (
    <>
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full z-0 touch-none" />
      <video ref={videoRef} className="hidden" playsInline />
    </>
  );
};

export default FluidSimulation;