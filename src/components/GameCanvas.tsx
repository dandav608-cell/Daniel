/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Trophy, RefreshCw, Play, ArrowUp, ArrowDown } from 'lucide-react';

interface GameState {
  score: number;
  highScore: number;
  status: 'START' | 'PLAYING' | 'GAMEOVER';
}

interface Obstacle {
  x: number;
  y: number;
  width: number;
  height: number;
  speed: number;
  type: 'cloud' | 'bird' | 'mountain';
}

const COLORS = {
  sky: '#002B5B',
  mountainFar: '#2B4865',
  mountainNear: '#256D85',
  trees: '#064663',
  ground: '#041C32',
  plane: '#DFF6FF',
  enemy: '#FF4C29',
};

export const GameCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [gameState, setGameState] = useState<GameState>({
    score: 0,
    highScore: parseInt(localStorage.getItem('skyace-highscore') || '0'),
    status: 'START',
  });

  const requestRef = useRef<number>(null);
  const planePos = useRef({ y: 0, velocity: 0 });
  const obstacles = useRef<Obstacle[]>([]);
  const frameCount = useRef(0);
  const speed = useRef(6);
  const keys = useRef<Set<string>>(new Set());
  const scoreRef = useRef(0);

  // Cache for parallax layers and obstacle textures
  const layerCaches = useRef<HTMLCanvasElement[]>([]);
  const rockPatternRef = useRef<CanvasPattern | null>(null);

  // Background positions for parallax
  const bgLayers = useRef([
    { x: 0, speed: 0.1, color: '#002B5B' }, // Sky
    { x: 0, speed: 0.5, color: '#2B4865' }, // Far Mountains
    { x: 0, speed: 1.0, color: '#256D85' }, // Near Mountains
    { x: 0, speed: 2.0, color: '#064663' }, // Trees
    { x: 0, speed: 4.0, color: '#041C32' }, // River/Ground
  ]);

  const initGame = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    planePos.current = { y: canvas.height / 2, velocity: 0 };
    obstacles.current = [];
    frameCount.current = 0;
    speed.current = 6;
    scoreRef.current = 0;
    setGameState(prev => ({ ...prev, score: 0, status: 'PLAYING' }));
  };

  const spawnObstacle = (width: number, height: number) => {
    const types: Obstacle['type'][] = ['cloud', 'bird', 'mountain'];
    const type = types[Math.floor(Math.random() * types.length)];
    obstacles.current.push({
      x: width,
      y: Math.random() * (height - 100) + 50,
      width: 40 + Math.random() * 40,
      height: 30 + Math.random() * 30,
      speed: speed.current + Math.random() * 2,
      type,
    });
  };

  const update = () => {
    const canvas = canvasRef.current;
    if (!canvas || gameState.status !== 'PLAYING') return;

    // Plane logic
    const moveSpeed = 8;
    if (keys.current.has('ArrowUp')) planePos.current.y -= moveSpeed;
    if (keys.current.has('ArrowDown')) planePos.current.y += moveSpeed;

    // Keep plane in bounds
    if (planePos.current.y < 20) planePos.current.y = 20;
    if (planePos.current.y > canvas.height - 50) planePos.current.y = canvas.height - 50;

    // Obstacle logic
    if (frameCount.current % Math.max(20, 100 - Math.floor(speed.current * 5)) === 0) {
      spawnObstacle(canvas.width, canvas.height);
    }

    obstacles.current.forEach((obs) => {
      obs.x -= obs.speed;

      // Collision check
      // Plane is roughly at x=100
      const planeX = 100;
      const planeW = 50;
      const planeH = 30;

      if (
        planeX < obs.x + obs.width &&
        planeX + planeW > obs.x &&
        planePos.current.y < obs.y + obs.height &&
        planePos.current.y + planeH > obs.y
      ) {
        setGameState(prev => {
          const newHighScore = Math.max(prev.highScore, Math.floor(scoreRef.current));
          localStorage.setItem('skyace-highscore', newHighScore.toString());
          return { ...prev, status: 'GAMEOVER', highScore: newHighScore, score: scoreRef.current };
        });
      }
    });

    obstacles.current = obstacles.current.filter(obs => obs.x > -100);

    // Update background layers
    bgLayers.current.forEach(layer => {
      layer.x = (layer.x - layer.speed) % canvas.width;
    });

    frameCount.current++;
    speed.current += 0.002;
    scoreRef.current += (speed.current / 10);
  };

  const draw = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    // 1. Sky (Layer 0) - Static fill
    ctx.fillStyle = '#001C30';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw cached layers (Parallax)
    bgLayers.current.forEach((layer, i) => {
      if (i === 0) return; // Skip sky fill
      const cache = layerCaches.current[i];
      if (cache) {
        ctx.drawImage(cache, layer.x, 0);
        ctx.drawImage(cache, layer.x + canvas.width, 0);
      }
    });

    // 5. River/Ground (Layer 4 - already cached but let's ensure it's there)
    // Cached ground is in layerCaches[4]

    // Draw Plane (Detailed Passenger Jet Style)
    const px = 100;
    const py = planePos.current.y;
    const scale = 2; // Pixel scale for the 8-bit look

    // 1. Shadow/Outline (Subtle)
    ctx.fillStyle = '#00000044';
    ctx.fillRect(px + 2, py + 12, 48, 12);

    // 2. Wings (Grey)
    ctx.fillStyle = '#9BA4B5';
    ctx.fillRect(px + 18, py + 0, 10, 8); // Top wing
    ctx.fillRect(px + 14, py + 20, 16, 12); // Bottom/Main wing

    // 3. Engine (Dark Grey)
    ctx.fillStyle = '#394867';
    ctx.fillRect(px + 28, py + 26, 10, 6);

    // 4. Fuselage (White/Grey gradient look)
    ctx.fillStyle = '#F1F6F9'; // White top
    ctx.fillRect(px + 4, py + 8, 42, 8);
    ctx.fillStyle = '#D1D1D1'; // Grey bottom body
    ctx.fillRect(px + 4, py + 16, 44, 6);
    
    // Nose curve
    ctx.fillStyle = '#F1F6F9';
    ctx.fillRect(px + 46, py + 10, 4, 8);
    ctx.fillStyle = '#D1D1D1';
    ctx.fillRect(px + 46, py + 18, 2, 4);

    // 5. Red Tail
    ctx.fillStyle = '#C21010'; // Bright Red
    ctx.fillRect(px + 2, py + 0, 12, 10);
    ctx.fillStyle = '#D1D1D1';
    ctx.fillRect(px + 0, py + 8, 6, 4); // Rear connect

    // 6. Windows & Cockpit
    ctx.fillStyle = '#212A3E'; // Dark Blue/Black
    ctx.fillRect(px + 40, py + 10, 6, 4); // Cockpit
    
    // Passenger windows
    for (let i = 0; i < 5; i++) {
      ctx.fillRect(px + 18 + (i * 4), py + 12, 2, 2);
    }

    // Draw Obstacles (All obstacles now use the stone block texture)
    obstacles.current.forEach(obs => {
      if (rockPatternRef.current) {
        ctx.fillStyle = rockPatternRef.current;
      } else {
        ctx.fillStyle = '#2C3333';
      }
      
      // Draw the block
      ctx.fillRect(obs.x, obs.y, obs.width, obs.height);
      
      // Add a pixel-art border to all blocks
      ctx.strokeStyle = '#1A1A2E';
      ctx.lineWidth = 2;
      ctx.strokeRect(obs.x, obs.y, obs.width, obs.height);
    });

    // Score UI (Canvas overlay)
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '12px "Press Start 2P"';
    ctx.fillText(`SCORE: ${Math.floor(gameState.status === 'PLAYING' ? scoreRef.current : gameState.score)}`, 20, 40);
    ctx.fillText(`BEST : ${gameState.highScore}`, 20, 70);
  };

  const createLayerCaches = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    // Create Rock Pattern
    const rockSize = 64;
    const rockCanvas = document.createElement('canvas');
    rockCanvas.width = rockSize;
    rockCanvas.height = rockSize;
    const rCtx = rockCanvas.getContext('2d');
    if (rCtx) {
      // 1. Base dark background
      rCtx.fillStyle = '#1A1A2E'; // Very dark indigo/black
      rCtx.fillRect(0, 0, rockSize, rockSize);
      
      // 2. Draw random stones
      const drawStone = (x: number, y: number, w: number, h: number) => {
        // Shadow
        rCtx.fillStyle = '#16213E';
        rCtx.fillRect(x + 2, y + 2, w, h);
        // Body
        rCtx.fillStyle = '#393E46'; // Dark grayish blue
        rCtx.fillRect(x, y, w, h);
        // Highlight
        rCtx.fillStyle = '#526D82'; // Lighter grey
        rCtx.fillRect(x, y, w - 2, 2);
        rCtx.fillRect(x, y, 2, h - 2);
      };

      // Tiled hand-drawn stones
      drawStone(0, 0, 30, 28);
      drawStone(34, 4, 26, 24);
      drawStone(4, 34, 28, 26);
      drawStone(36, 36, 24, 26);
      
      const mainCtx = canvas.getContext('2d');
      if (mainCtx) {
        rockPatternRef.current = mainCtx.createPattern(rockCanvas, 'repeat');
      }
    }

    const caches: HTMLCanvasElement[] = [];
    bgLayers.current.forEach((layer, i) => {
      const offscreen = document.createElement('canvas');
      offscreen.width = canvas.width;
      offscreen.height = canvas.height;
      const offCtx = offscreen.getContext('2d');
      if (offCtx) {
        if (i === 1) drawLayer(offCtx, layer, canvas.height * 0.4, 150, false, true);
        if (i === 2) drawLayer(offCtx, layer, canvas.height * 0.6, 200, false, true);
        if (i === 3) drawLayer(offCtx, layer, canvas.height - 120, 60, true, true);
        if (i === 4) {
          offCtx.fillStyle = layer.color;
          offCtx.fillRect(0, canvas.height - 60, canvas.width, 60);
        }
      }
      caches[i] = offscreen;
    });
    layerCaches.current = caches;
  };

  const drawLayer = (ctx: CanvasRenderingContext2D, layer: any, y: number, height: number, isTrees = false, isCache = false) => {
    const canvas = canvasRef.current!;
    ctx.fillStyle = layer.color;

    const drawChunk = (offsetX: number) => {
      ctx.beginPath();
      ctx.moveTo(offsetX, canvas.height);
      if (isTrees) {
        // Jagged tree line
        for (let i = 0; i <= canvas.width; i += 20) {
          ctx.lineTo(offsetX + i, y - (i % 40 === 0 ? 30 : 15));
        }
      } else {
        // Mountain peaks
        ctx.lineTo(offsetX, y);
        ctx.lineTo(offsetX + canvas.width * 0.3, y - 80);
        ctx.lineTo(offsetX + canvas.width * 0.6, y + 20);
        ctx.lineTo(offsetX + canvas.width * 0.8, y - 100);
        ctx.lineTo(offsetX + canvas.width, y);
      }
      ctx.lineTo(offsetX + canvas.width, canvas.height);
      ctx.closePath();
      ctx.fill();
    };

    if (isCache) {
      drawChunk(0);
    } else {
      drawChunk(layer.x);
      drawChunk(layer.x + canvas.width);
    }
  };

  const loop = () => {
    update();
    draw();
    requestRef.current = requestAnimationFrame(loop);
  };

  useEffect(() => {
    const handleResize = () => {
      if (containerRef.current && canvasRef.current) {
        const { width, height } = containerRef.current.getBoundingClientRect();
        canvasRef.current.width = width;
        canvasRef.current.height = height;
        createLayerCaches();
      }
    };

    window.addEventListener('resize', handleResize);
    handleResize();

    const handleKeyDown = (e: KeyboardEvent) => keys.current.add(e.code);
    const handleKeyUp = (e: KeyboardEvent) => keys.current.delete(e.code);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    requestRef.current = requestAnimationFrame(loop);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [gameState.status]);

  return (
    <div ref={containerRef} className="relative w-full h-full bg-[#001C30] overflow-hidden font-press-start">
      <canvas
        ref={canvasRef}
        className="w-full h-full block"
        style={{ imageRendering: 'pixelated' }}
      />

      <AnimatePresence>
        {gameState.status === 'START' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 backdrop-blur-sm z-10"
          >
            <motion.h1 
              initial={{ y: -20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="text-4xl font-black text-white mb-8 tracking-tighter text-center uppercase"
            >
              SKY ACE<br/>
              <span className="text-sm text-blue-400 font-normal tracking-widest mt-2 block">8-BIT PATROL</span>
            </motion.h1>
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={initGame}
              className="px-8 py-4 bg-white text-black font-bold text-xs rounded-none border-b-8 border-r-8 border-gray-400 flex items-center gap-3 active:border-0 active:translate-x-2 active:translate-y-2 uppercase"
            >
              <Play fill="currentColor" /> START MISSION
            </motion.button>
            <div className="mt-8 text-gray-400 text-sm flex gap-4">
              <span className="flex items-center gap-1"><ArrowUp size={16}/> UP</span>
              <span className="flex items-center gap-1"><ArrowDown size={16}/> DOWN</span>
            </div>
          </motion.div>
        )}

        {gameState.status === 'GAMEOVER' && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="absolute inset-0 flex flex-col items-center justify-center bg-red-950/80 backdrop-blur-md z-10"
          >
            <h2 className="text-3xl font-black text-white mb-2 uppercase">MISSION FAILED</h2>
            <p className="text-red-300 mb-8 uppercase tracking-widest text-[10px] font-bold">You hit an obstacle!</p>
            
            <div className="bg-black/40 p-6 mb-8 min-w-[240px] border-4 border-red-900/50">
              <div className="flex justify-between items-center mb-4 text-gray-400">
                <span className="text-[10px] uppercase">Score</span>
                <span className="text-xl font-bold text-white leading-none">{Math.floor(gameState.score)}</span>
              </div>
              <div className="flex justify-between items-center text-yellow-400">
                <span className="text-[10px] uppercase flex items-center gap-1"><Trophy size={10}/> Best</span>
                <div className="flex flex-col items-end">
                  <span className="text-xl font-bold leading-none">{gameState.highScore}</span>
                  <span className="text-[8px] uppercase mt-1 opacity-70">Saved Automatically</span>
                </div>
              </div>
            </div>

            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={initGame}
              className="px-8 py-4 bg-red-600 text-white font-bold text-xs rounded-none border-b-8 border-r-8 border-red-950 flex items-center gap-3 transition-colors hover:bg-red-500 uppercase"
            >
              <RefreshCw /> RETRY
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Controls Overlay */}
      {gameState.status === 'PLAYING' && (
        <div className="absolute bottom-8 right-8 flex flex-col gap-4 md:hidden">
          <button 
            onPointerDown={() => keys.current.add('ArrowUp')}
            onPointerUp={() => keys.current.delete('ArrowUp')}
            className="w-16 h-16 bg-white/20 backdrop-blur-sm rounded-full flex items-center justify-center text-white border-2 border-white/40"
          >
            <ArrowUp size={32} />
          </button>
          <button 
            onPointerDown={() => keys.current.add('ArrowDown')}
            onPointerUp={() => keys.current.delete('ArrowDown')}
            className="w-16 h-16 bg-white/20 backdrop-blur-sm rounded-full flex items-center justify-center text-white border-2 border-white/40"
          >
            <ArrowDown size={32} />
          </button>
        </div>
      )}
    </div>
  );
};
