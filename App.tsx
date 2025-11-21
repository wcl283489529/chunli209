import React, { useState } from 'react';
import FluidSimulation from './components/FluidSimulation';
import { Github, Info, MousePointer2, Camera, Hand } from 'lucide-react';

const App: React.FC = () => {
  const [webcamEnabled, setWebcamEnabled] = useState(false);

  return (
    <div className="relative w-full h-screen overflow-hidden bg-black text-white">
      {/* Background Simulation */}
      <FluidSimulation enableWebcam={webcamEnabled} />

      {/* Overlay UI */}
      <div className="absolute inset-0 pointer-events-none flex flex-col justify-between p-6 z-10">
        
        {/* Header */}
        <header className="flex justify-between items-start">
          <div>
            <h1 className="text-4xl font-bold tracking-tighter bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-blue-600 filter drop-shadow-lg">
              Neon Flow
            </h1>
            <p className="text-blue-200/60 text-sm mt-1 max-w-xs">
              Interactive particle fluid dynamics simulation using Simplex noise physics.
            </p>
          </div>
          
          {/* Status/Info Chip */}
          <div className="hidden md:flex items-center gap-2 bg-white/5 backdrop-blur-md border border-white/10 px-3 py-1.5 rounded-full text-xs font-medium text-blue-100/80">
            <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse"></span>
            Running at 60 FPS
          </div>
        </header>

        {/* Center Action Prompt (Fades out or stays subtle) */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center opacity-40 pointer-events-none transition-all duration-500">
          <div className="flex flex-col items-center gap-3 animate-pulse">
            {webcamEnabled ? (
               <Hand className="w-8 h-8 text-cyan-400" />
            ) : (
               <MousePointer2 className="w-8 h-8 text-cyan-400" />
            )}
            <span className="text-lg font-light tracking-widest uppercase whitespace-nowrap">
              {webcamEnabled 
                ? "Move Hand to Push • Pinch to Attract" 
                : "Hover to Push • Click & Hold to Attract"}
            </span>
          </div>
        </div>

        {/* Footer */}
        <footer className="flex justify-between items-end">
          <div className="flex flex-col gap-2">
             <div className="flex items-center gap-2 text-xs text-white/40">
               <Info className="w-3 h-3" />
               <span>Particle Count: 24,000</span>
             </div>
             <div className="flex items-center gap-2 text-xs text-white/40">
               <div className="w-3 h-3 border border-white/20 rounded-full"></div>
               <span>Physics: Gravity + Friction</span>
             </div>
          </div>

          <div className="pointer-events-auto flex gap-3">
            <button 
              onClick={() => setWebcamEnabled(!webcamEnabled)}
              className={`group flex items-center gap-2 px-4 py-2 backdrop-blur-md border rounded-lg transition-all duration-300 ${
                webcamEnabled 
                  ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-200' 
                  : 'bg-white/5 hover:bg-white/10 border-white/10 text-white/70 hover:text-white'
              }`}
            >
              <Camera className="w-4 h-4" />
              <span className="text-sm font-medium">
                {webcamEnabled ? 'Disable Camera' : 'Enable Webcam'}
              </span>
            </button>

            <button className="group flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 backdrop-blur-md border border-white/10 rounded-lg transition-all duration-300">
              <Github className="w-4 h-4 text-white/70 group-hover:text-white" />
              <span className="text-sm font-medium text-white/70 group-hover:text-white">View Source</span>
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
};

export default App;