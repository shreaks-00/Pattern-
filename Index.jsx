import React, { useState, useRef, useEffect, useCallback } from 'react';
import { 
  Upload, RefreshCw, Download, Settings, Image as ImageIcon, 
  Trash2, Maximize, RotateCw, Play, Square, Video, 
  Activity, Wind, Sparkles, Eye, EyeOff, Palette, Layers
} from 'lucide-react';

const App = () => {
  const [image, setImage] = useState(null);
  const [imageObj, setImageObj] = useState(null);
  const [count, setCount] = useState(100);
  const [minScale, setMinScale] = useState(0.05);
  const [maxScale, setMaxScale] = useState(0.2);
  const [maxRotation, setMaxRotation] = useState(360);
  const [opacity, setOpacity] = useState(0.9);
  const [bgColor, setBgColor] = useState('#ffffff');
  const [isTransparent, setIsTransparent] = useState(false);
  const [showCheckerboard, setShowCheckerboard] = useState(true);
  const [seed, setSeed] = useState(Math.random());
  
  // Overlap prevention states
  const [avoidOverlap, setAvoidOverlap] = useState(false);
  const [padding, setPadding] = useState(2);

  // Animation & Recording States
  const [isAnimating, setIsAnimating] = useState(false);
  const [animSpeed, setAnimSpeed] = useState(0.5);
  const [movementRange, setMovementRange] = useState(10);
  const [isRecording, setIsRecording] = useState(false);
  
  const [canvasSize, setCanvasSize] = useState({ width: 800, height: 800 });
  
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const requestRef = useRef();
  const mediaRecorderRef = useRef(null);
  const recordedChunksRef = useRef([]);

  // Handle Image Upload
  const handleUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setImage(event.target.result);
        const img = new Image();
        img.onload = () => setImageObj(img);
        img.src = event.target.result;
      };
      reader.readAsDataURL(file);
    }
  };

  // Drawing Logic
  const draw = useCallback((time = 0) => {
    const canvas = canvasRef.current;
    if (!canvas || !imageObj) return;

    const ctx = canvas.getContext('2d');
    const { width, height } = canvas;

    ctx.clearRect(0, 0, width, height);

    if (!isTransparent) {
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, width, height);
    }

    let currentSeed = seed;
    const random = () => {
      const x = Math.sin(currentSeed++) * 10000;
      return x - Math.floor(x);
    };

    ctx.globalAlpha = opacity;
    const placedItems = [];

    const safeMin = Math.min(minScale, maxScale);
    const safeMax = Math.max(minScale, maxScale);

    for (let i = 0; i < count; i++) {
      let foundPosition = false;
      let x, y, scale, rotation, baseRndX, baseRndY, baseRndRot, baseRndScale;
      let radius;

      // Increased attempts for higher density with tiny scales
      const maxAttempts = avoidOverlap ? 100 : 1;

      for (let attempts = 0; attempts < maxAttempts; attempts++) {
        baseRndX = random();
        baseRndY = random();
        baseRndRot = random();
        baseRndScale = random();

        x = baseRndX * width;
        y = baseRndY * height;
        scale = safeMin + baseRndScale * (safeMax - safeMin);
        rotation = (baseRndRot * maxRotation * Math.PI) / 180;

        radius = (Math.max(imageObj.width, imageObj.height) * scale) / 2 + padding;

        if (!avoidOverlap) {
          foundPosition = true;
          break;
        }

        let collision = false;
        for (const item of placedItems) {
          const dx = x - item.x;
          const dy = y - item.y;
          const distance = Math.sqrt(dx * dx + dy * dy);
          if (distance < radius + item.radius) {
            collision = true;
            break;
          }
        }

        if (!collision) {
          foundPosition = true;
          break;
        }
      }

      if (foundPosition) {
        placedItems.push({ x, y, radius });

        const t = time * 0.002 * animSpeed;
        const offsetX = isAnimating ? Math.sin(t + baseRndX * 10) * movementRange : 0;
        const offsetY = isAnimating ? Math.cos(t + baseRndY * 10) * movementRange : 0;
        const rotationOffset = isAnimating ? Math.sin(t * 0.5 + baseRndRot) * 0.5 : 0;

        ctx.save();
        ctx.translate(x + offsetX, y + offsetY);
        ctx.rotate(rotation + rotationOffset);
        
        const drawW = imageObj.width * scale;
        const drawH = imageObj.height * scale;
        
        ctx.drawImage(imageObj, -drawW / 2, -drawH / 2, drawW, drawH);
        ctx.restore();
      }
    }
  }, [imageObj, count, minScale, maxScale, maxRotation, opacity, bgColor, isTransparent, seed, isAnimating, animSpeed, movementRange, avoidOverlap, padding]);

  const animate = (time) => {
    draw(time);
    requestRef.current = requestAnimationFrame(animate);
  };

  useEffect(() => {
    if (isAnimating) {
      requestRef.current = requestAnimationFrame(animate);
    } else {
      draw(0);
      cancelAnimationFrame(requestRef.current);
    }
    return () => cancelAnimationFrame(requestRef.current);
  }, [isAnimating, draw]);

  const startRecording = () => {
    const canvas = canvasRef.current;
    const stream = canvas.captureStream(30); 
    recordedChunksRef.current = [];
    const recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp9' });
    recorder.ondataavailable = (e) => { if (e.data.size > 0) recordedChunksRef.current.push(e.data); };
    recorder.onstop = () => {
      const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'pattern-micro.webm';
      a.click();
      URL.revokeObjectURL(url);
    };
    mediaRecorderRef.current = recorder;
    recorder.start();
    setIsRecording(true);
    setIsAnimating(true);
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  useEffect(() => {
    const updateSize = () => {
      if (containerRef.current) {
        const width = containerRef.current.clientWidth;
        const size = Math.min(width - 48, 700);
        setCanvasSize({ width: size, height: size });
      }
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 font-sans p-4 lg:p-8 flex items-center justify-center">
      <div className="max-w-7xl w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Left Side: Controls */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-slate-800 p-6 rounded-3xl shadow-2xl border border-slate-700 space-y-6 overflow-y-auto max-h-[calc(100vh-80px)] custom-scrollbar">
            <header className="flex items-center gap-3 border-b border-slate-700 pb-4">
              <div className="p-2 bg-indigo-500 rounded-lg shadow-lg">
                <Sparkles size={24} className="text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight">Pattern Studio Pro</h1>
                <p className="text-xs text-slate-400 font-medium">Micro-Scale Support Enabled</p>
              </div>
            </header>

            {/* Upload Area */}
            <section className="space-y-3">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Source Asset</label>
              {!image ? (
                <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-slate-600 rounded-2xl cursor-pointer hover:bg-slate-700/50 hover:border-indigo-500 transition-all group">
                  <Upload className="w-8 h-8 text-slate-500 group-hover:text-indigo-400 mb-2" />
                  <span className="text-xs font-medium text-slate-400">Upload Image</span>
                  <input type="file" className="hidden" onChange={handleUpload} accept="image/*" />
                </label>
              ) : (
                <div className="relative group rounded-2xl overflow-hidden border border-slate-700 h-32 bg-slate-900/50 flex items-center justify-center">
                  <img src={image} alt="Source" className="max-w-full max-h-full object-contain p-4" />
                  <button onClick={() => { setImage(null); setImageObj(null); }} className="absolute top-2 right-2 p-1.5 bg-red-500/80 hover:bg-red-500 text-white rounded-full transition-colors shadow-lg">
                    <Trash2 size={14} />
                  </button>
                </div>
              )}
            </section>

            {/* Placement Rules */}
            <div className="space-y-5 border-t border-slate-700 pt-5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-2">
                  <Layers size={14} /> Placement
                </label>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-slate-400 uppercase">Avoid Overlap</span>
                  <button onClick={() => setAvoidOverlap(!avoidOverlap)} className={`w-10 h-5 rounded-full relative transition-colors ${avoidOverlap ? 'bg-emerald-500' : 'bg-slate-600'}`}>
                    <div className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-transform ${avoidOverlap ? 'left-6' : 'left-1'}`} />
                  </button>
                </div>
              </div>

              {avoidOverlap && (
                <div className="space-y-2 animate-in fade-in slide-in-from-top-2 duration-300">
                  <div className="flex justify-between text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                    <label>Min Padding</label>
                    <span>{padding}px</span>
                  </div>
                  <input type="range" min="0" max="50" value={padding} onChange={(e) => setPadding(parseInt(e.target.value))} className="w-full accent-emerald-500 bg-slate-700 h-1 rounded-lg appearance-none cursor-pointer" />
                </div>
              )}

              <div className="space-y-2">
                <div className="flex justify-between text-xs font-bold uppercase tracking-wider text-slate-500">
                  <label>Quantity</label>
                  <span className="text-indigo-400">{count}</span>
                </div>
                <input type="range" min="1" max="500" value={count} onChange={(e) => setCount(parseInt(e.target.value))} className="w-full accent-indigo-500 bg-slate-700 h-1.5 rounded-lg appearance-none cursor-pointer" />
              </div>

              {/* Enhanced Scale Sliders with Micro Limits */}
              <div className="space-y-4 bg-slate-900/30 p-3 rounded-xl border border-slate-700/50">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                  <Maximize size={14} /> Micro-Scale Range
                </div>
                
                <div className="space-y-2">
                  <div className="flex justify-between text-[10px] text-slate-500 font-bold uppercase">
                    <label>Min Scale</label>
                    <span className="text-indigo-300">{(minScale * 100).toFixed(1)}%</span>
                  </div>
                  <input type="range" min="0.001" max="1" step="0.001" value={minScale} onChange={(e) => setMinScale(parseFloat(e.target.value))} className="w-full accent-indigo-500 bg-slate-700 h-1 rounded-lg appearance-none cursor-pointer" />
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between text-[10px] text-slate-500 font-bold uppercase">
                    <label>Max Scale</label>
                    <span className="text-indigo-300">{(maxScale * 100).toFixed(1)}%</span>
                  </div>
                  <input type="range" min="0.001" max="1" step="0.001" value={maxScale} onChange={(e) => setMaxScale(parseFloat(e.target.value))} className="w-full accent-indigo-500 bg-slate-700 h-1 rounded-lg appearance-none cursor-pointer" />
                </div>
                <p className="text-[9px] text-slate-500 leading-tight">Scale goes down to 0.1% for fine details.</p>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs font-bold uppercase tracking-wider text-slate-500">
                  <label>Rotation</label>
                  <span className="text-indigo-400">{maxRotation}°</span>
                </div>
                <input type="range" min="0" max="360" value={maxRotation} onChange={(e) => setMaxRotation(parseInt(e.target.value))} className="w-full accent-indigo-500 bg-slate-700 h-1.5 rounded-lg appearance-none cursor-pointer" />
              </div>
            </div>

            {/* Style & Export */}
            <div className="space-y-5 border-t border-slate-700 pt-5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-2">
                  <Palette size={14} /> Background
                </label>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-slate-400 uppercase">Transparent</span>
                  <button onClick={() => setIsTransparent(!isTransparent)} className={`w-10 h-5 rounded-full relative transition-colors ${isTransparent ? 'bg-indigo-600' : 'bg-slate-600'}`}>
                    <div className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-transform ${isTransparent ? 'left-6' : 'left-1'}`} />
                  </button>
                </div>
              </div>

              {!isTransparent && (
                <div className="flex gap-2">
                  <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} className="w-12 h-10 bg-slate-900 border border-slate-700 rounded-lg cursor-pointer p-1" />
                  <input type="text" value={bgColor} onChange={(e) => setBgColor(e.target.value)} className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 text-sm font-mono uppercase text-indigo-300" />
                </div>
              )}
              
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-slate-400 uppercase">Checkerboard</span>
                <button onClick={() => setShowCheckerboard(!showCheckerboard)} className="text-slate-400 hover:text-white">
                  {showCheckerboard ? <Eye size={18} /> : <EyeOff size={18} />}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-4 border-t border-slate-700">
              <button onClick={() => setIsAnimating(!isAnimating)} className={`flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-bold transition-all shadow-lg ${isAnimating ? 'bg-amber-500 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'}`}>
                {isAnimating ? <Square size={16} /> : <Play size={16} />}
                {isAnimating ? 'Stop' : 'Animate'}
              </button>
              
              <button onClick={isRecording ? stopRecording : startRecording} disabled={!imageObj} className={`flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-bold transition-all shadow-lg ${isRecording ? 'bg-red-500 text-white animate-pulse' : imageObj ? 'bg-indigo-600 text-white hover:bg-indigo-500' : 'bg-slate-700 text-slate-500 cursor-not-allowed'}`}>
                <Video size={16} />
                {isRecording ? 'Rec...' : 'Video'}
              </button>
            </div>

            <div className="flex gap-2">
              <button onClick={() => setSeed(Math.random())} className="flex-1 bg-slate-700 hover:bg-slate-600 py-3 rounded-xl flex items-center justify-center gap-2 font-bold transition-colors shadow-md">
                <RefreshCw size={16} /> Shuffle
              </button>
              <button onClick={() => { const link = document.createElement('a'); link.download = `pattern.png`; link.href = canvasRef.current.toDataURL('image/png'); link.click(); }} disabled={!imageObj} className="flex-1 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 py-3 rounded-xl flex items-center justify-center gap-2 font-bold transition-colors shadow-md">
                <Download size={16} /> PNG
              </button>
            </div>
          </div>
        </div>

        {/* Right Side: Preview */}
        <div className="lg:col-span-8 flex flex-col items-center justify-center relative bg-slate-950 rounded-[3rem] border border-slate-800 p-4 lg:p-10 shadow-3xl overflow-hidden min-h-[500px]" ref={containerRef}>
          {!imageObj ? (
            <div className="text-center space-y-6 max-w-md py-20">
              <div className="relative inline-block">
                <div className="w-24 h-24 bg-indigo-500/10 rounded-[2rem] flex items-center justify-center mx-auto border border-indigo-500/20">
                  <ImageIcon className="text-indigo-400" size={40} />
                </div>
                <div className="absolute -bottom-2 -right-2 w-10 h-10 bg-slate-800 rounded-full flex items-center justify-center border border-slate-700 shadow-xl">
                  <Settings className="text-slate-400 animate-spin-slow" size={20} />
                </div>
              </div>
              <h2 className="text-2xl font-bold">Studio Canvas</h2>
              <p className="text-slate-500 text-sm px-6">Upload an asset to create high-density patterns. Scale now supports micro-details down to 0.1%.</p>
            </div>
          ) : (
            <div className="group relative w-full flex flex-col items-center">
              <div className="absolute -top-10 left-4 right-4 flex justify-between items-center text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                <div className="flex gap-2">
                  {avoidOverlap && <span className="text-emerald-400 px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20">Clean Placement</span>}
                  {isTransparent && <span className="text-indigo-400 px-2 py-0.5 rounded bg-indigo-500/10 border border-indigo-500/20">Alpha</span>}
                </div>
                <span>{canvasSize.width} × {canvasSize.height}</span>
              </div>
              
              <div className={`relative shadow-2xl rounded-2xl overflow-hidden ring-1 ring-white/10 ${showCheckerboard ? 'checkerboard-bg' : 'bg-slate-900'}`}>
                <canvas ref={canvasRef} width={canvasSize.width} height={canvasSize.height} className="max-w-full h-auto block" />
              </div>

              {isRecording && (
                <div className="mt-8 flex items-center gap-3 bg-red-500/10 border border-red-500/20 px-4 py-2 rounded-full text-red-500 text-xs font-bold animate-pulse">
                  <div className="w-2 h-2 bg-red-500 rounded-full" />
                  Capturing Animation...
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      
      <style>{`
        @keyframes spin-slow { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        .animate-spin-slow { animation: spin-slow 15s linear infinite; }
        .custom-scrollbar::-webkit-scrollbar { width: 6px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #334155; border-radius: 10px; }
        .checkerboard-bg {
          background-image: 
            linear-gradient(45deg, #e2e8f0 25%, transparent 25%), 
            linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), 
            linear-gradient(45deg, transparent 75%, #e2e8f0 75%), 
            linear-gradient(-45deg, transparent 75%, #e2e8f0 75%);
          background-size: 20px 20px;
          background-position: 0 0, 0 10px, 10px -10px, -10px 0px;
          background-color: #f8fafc;
        }
      `}</style>
    </div>
  );
};

export default App;

