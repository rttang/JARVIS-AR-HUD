import React, { useEffect, useState } from 'react';
import { GestureState, SystemStatus } from '../../types';
import { SystemStatsWidget } from './SystemStatsWidget';

interface HUDOverlayProps {
  status: SystemStatus;
  gestureStateRef: React.MutableRefObject<GestureState>;
}

export const HUDOverlay: React.FC<HUDOverlayProps> = ({ status, gestureStateRef }) => {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [activeGesture, setActiveGesture] = useState<string>('IDLE');
  const [newsIndex, setNewsIndex] = useState(0);
  const [isVisible, setIsVisible] = useState(true);
  const [currentRegion, setCurrentRegion] = useState<GestureState['currentRegion']>('GLOBAL');
  
  useEffect(() => {
    let frameId: number;
    const update = () => {
      setActiveGesture(gestureStateRef.current.interactionMode);
      setNewsIndex(gestureStateRef.current.newsIndex || 0);
      setIsVisible(gestureStateRef.current.isHudVisible);
      setCurrentRegion(gestureStateRef.current.currentRegion);
      frameId = requestAnimationFrame(update);
    };
    update();
    return () => cancelAnimationFrame(frameId);
  }, [gestureStateRef]);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const getStatusColor = (s: SystemStatus) => {
    switch (s) {
        case SystemStatus.ERROR: return 'text-red-500 border-red-500 bg-red-900/20';
        case SystemStatus.LOCKED: return 'text-green-400 border-green-400 bg-green-900/20';
        case SystemStatus.SCANNING: return 'text-yellow-400 border-yellow-400';
        default: return 'text-cyan-400 border-cyan-400';
    }
  };

  return (
    <div className="w-full h-full flex flex-col justify-between p-6 md:p-10 font-tech uppercase tracking-widest text-sm md:text-base transition-opacity duration-500" style={{ opacity: isVisible ? 1 : 0.2 }}>
      
      {/* Top Header */}
      <div className="flex justify-between items-start">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl md:text-4xl font-bold text-cyan-400 drop-shadow-[0_0_10px_rgba(0,240,255,0.8)]">
            JARVIS <span className="text-xs font-normal align-top opacity-70">MK.85</span>
          </h1>
          <div className="flex items-center gap-2 text-xs text-cyan-600">
             <span className={`w-2 h-2 rounded-full ${status === SystemStatus.LOCKED ? 'bg-green-400' : 'bg-cyan-400 animate-pulse'}`}></span>
             {status === SystemStatus.LOCKED ? '目标已锁定 (双线程)' : '系统在线'}
          </div>
        </div>

        <div className="text-right">
             <div className="text-3xl font-bold text-cyan-100">
                {currentTime.toLocaleTimeString([], { hour12: false })}
             </div>
             <div className="text-cyan-600 text-xs">{currentTime.toLocaleDateString()}</div>
        </div>
      </div>

      {/* Main Content Areas */}
      <div className="flex-1 flex mt-10">
        
        {/* Left Side: Interaction Hints */}
        <div className="w-1/4 hidden md:flex flex-col gap-4 opacity-80">
            <div className={`border-l-2 pl-4 transition-all duration-300 ${activeGesture === 'ROTATE' ? 'border-green-400 text-green-100 scale-105' : 'border-cyan-900 text-cyan-800'}`}>
                <h3 className="font-bold mb-1">单手捏合</h3>
                <p className="text-xs">平移 / 旋转地球</p>
            </div>
            <div className={`border-l-2 pl-4 transition-all duration-300 ${activeGesture === 'ZOOM' ? 'border-green-400 text-green-100 scale-105' : 'border-cyan-900 text-cyan-800'}`}>
                <h3 className="font-bold mb-1">双手捏合 (橡皮筋)</h3>
                <p className="text-xs">拉开放大 / 靠拢缩小</p>
            </div>
            
            <div className="h-px bg-cyan-900/50 my-2"></div>
            
            <div className={`border-l-2 pl-4 transition-all duration-300 ${activeGesture.includes('SWIPE') ? 'border-yellow-400 text-yellow-100 scale-105' : 'border-cyan-900 text-cyan-800'}`}>
                <h3 className="font-bold mb-1">左右挥手</h3>
                <p className="text-xs">切换新闻</p>
            </div>
             <div className={`border-l-2 pl-4 transition-all duration-300 ${activeGesture === 'TOGGLE_HUD' ? 'border-yellow-400 text-yellow-100 scale-105' : 'border-cyan-900 text-cyan-800'}`}>
                <h3 className="font-bold mb-1">竖大拇指 (Thumb Up)</h3>
                <p className="text-xs">显示 / 隐藏 HUD</p>
            </div>
        </div>

        {/* Center: Empty for Object */}
        <div className="flex-1"></div>

        {/* Right Side: System Stats Widget */}
        <div className={`w-full md:w-96 flex flex-col items-end gap-6 transition-all duration-500 transform ${isVisible ? 'translate-x-0 opacity-100' : 'translate-x-20 opacity-0'}`}>
            
            {/* Status Box */}
            <div className={`border px-4 py-2 backdrop-blur-sm transition-colors duration-500 ${getStatusColor(status)}`}>
                <span className="font-bold">状态:</span> {status}
            </div>

            {/* Gesture Feedback */}
            <div className="w-full">
                <div className="flex justify-between text-xs text-cyan-600 mb-1">
                    <span>手势指令</span>
                    <span>{activeGesture}</span>
                </div>
                <div className="w-full h-1 bg-cyan-900/50">
                    <div 
                        className={`h-full transition-all duration-200 ${activeGesture !== 'IDLE' ? 'bg-green-400' : 'bg-cyan-400'}`}
                        style={{ width: activeGesture !== 'IDLE' ? '100%' : '5%' }}
                    ></div>
                </div>
            </div>

            <SystemStatsWidget modeIndex={newsIndex} region={currentRegion} gestureStateRef={gestureStateRef} />

        </div>
      </div>

      {/* Bottom Footer */}
      <div className="flex justify-between items-end border-t border-cyan-900/50 pt-4">
          <div className="flex gap-4 text-xs text-cyan-700">
             <div>卫星连接: 稳定</div>
             <div>目标区域: {currentRegion}</div>
          </div>
          <div className="text-4xl opacity-20 font-bold text-cyan-800">
              HUD V.3.3.0
          </div>
      </div>

    </div>
  );
};