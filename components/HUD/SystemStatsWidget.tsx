import React, { useEffect, useState, useRef } from 'react';
import { GestureState } from '../../types';

interface SystemStatsWidgetProps {
    modeIndex: number; 
    region: GestureState['currentRegion'];
    gestureStateRef?: React.MutableRefObject<GestureState>; // Added to pass loc data
}

// Added lat/lon coordinates
const NEWS_DATA = [
    { id: 1, lat: 40.7128, lon: -74.0060, region: "AMERICAS", source: "GLOBAL NET", time: "10:42 AM", category: "TECH", headline: "量子计算突破：新型处理器在室温下实现超导稳定性", summary: "科学家在碳纳米管结构中发现了能在25°C保持量子态的新机制，这一发现可能让量子个人电脑提前十年面世。" },
    { id: 2, lat: 28.5383, lon: -81.3792, region: "AMERICAS", source: "NASA FEED", time: "09:15 AM", category: "SPACE", headline: "北美发射基地：火星殖民船'Ares-1'核心舱准备升空", summary: "SpaceX与NASA联合任务报告显示，发射窗口已锁定，佛罗里达州天气状况良好。" },
    { id: 3, lat: 35.6762, lon: 139.6503, region: "APAC", source: "TOKYO NEWS", time: "08:30 AM", category: "ECO", headline: "太平洋垃圾带清理项目宣告完成", summary: "由亚洲联盟发起的海洋自动清理无人机群已回收超过90%的漂浮塑料。" },
    { id: 4, lat: 52.5200, lon: 13.4050, region: "EMEA", source: "BERLIN MED", time: "07:45 AM", category: "HEALTH", headline: "欧洲纳米机器人完成首例无创心脏修复手术", summary: "德国心脏中心宣布手术成功，患者术后1小时即可下床行走。" },
    { id: 5, lat: 51.5074, lon: -0.1278, region: "GLOBAL", source: "FINANCE AI", time: "06:00 AM", category: "ECONOMY", headline: "全球数字货币统一协议今日生效", summary: "为了消除汇率波动带来的贸易壁垒，150个国家央行今日正式接入统一数字分类账本系统。" },
    { id: 6, lat: 40.7580, lon: -73.9855, region: "AMERICAS", source: "NY TIMES", time: "11:00 AM", category: "POLITICS", headline: "联合国新总部在纽约落成", summary: "新的全息会议大厅将允许各国代表通过AR远程实时参与会议。" },
    { id: 7, lat: 31.2304, lon: 121.4737, region: "APAC", source: "SHANGHAI", time: "02:15 PM", category: "TRANS", headline: "上海-东京超高速磁悬浮列车通车", summary: "全程仅需2小时，构筑亚洲一小时经济圈。" },
    { id: 8, lat: 48.8566, lon: 2.3522, region: "EMEA", source: "LONDON", time: "04:30 PM", category: "CULTURE", headline: "卢浮宫开放VR虚拟游览", summary: "全球用户可免费通过脑机接口身临其境参观所有藏品。" }
];

export const SystemStatsWidget: React.FC<SystemStatsWidgetProps> = ({ modeIndex, region, gestureStateRef }) => {
    // Filter news based on region if not global, otherwise show all/mixed
    const filteredNews = region === 'GLOBAL' 
        ? NEWS_DATA 
        : NEWS_DATA.filter(n => n.region === region || n.region === 'GLOBAL');

    // Safe index wrap
    const safeIndex = ((modeIndex % filteredNews.length) + filteredNews.length) % filteredNews.length;
    const currentNews = filteredNews[safeIndex];

    const [animClass, setAnimClass] = useState("opacity-100 translate-x-0");
    const lastIndex = useRef(safeIndex);
    const lastRegion = useRef(region);

    // Sync active location to global state for the 3D beacon
    useEffect(() => {
        if (gestureStateRef && currentNews) {
            gestureStateRef.current.targetLocation = {
                lat: currentNews.lat,
                lon: currentNews.lon
            };
        }
    }, [currentNews, gestureStateRef]);

    useEffect(() => {
        if (safeIndex !== lastIndex.current || region !== lastRegion.current) {
            setAnimClass("opacity-0 translate-x-10");
            setTimeout(() => {
                setAnimClass("opacity-100 translate-x-0");
            }, 300);
            lastIndex.current = safeIndex;
            lastRegion.current = region;
        }
    }, [safeIndex, region]);

    const getRegionColor = (r: string) => {
        if (r === 'AMERICAS') return 'text-blue-400';
        if (r === 'APAC') return 'text-red-400';
        if (r === 'EMEA') return 'text-yellow-400';
        return 'text-cyan-400';
    }

    return (
        <div className="w-full flex flex-col gap-4">
            
            <div className="flex justify-between items-center border-b border-cyan-900 pb-1 mb-2">
                 <div className="flex gap-2 items-center">
                    <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></span>
                    <span className="text-xs text-red-400 font-bold tracking-widest">LIVE FEED</span>
                    {region !== 'GLOBAL' && (
                        <span className={`text-xs font-bold border px-1 rounded ${getRegionColor(region)} border-current`}>
                            FILTER: {region}
                        </span>
                    )}
                 </div>
                 <div className="text-xs text-cyan-600">
                    {safeIndex + 1} / {filteredNews.length}
                 </div>
            </div>

            {/* News Card */}
            <div className={`bg-black/60 backdrop-blur-md border-l-4 border-cyan-500 p-5 transition-all duration-300 ${animClass}`}>
                <div className="flex justify-between text-[10px] text-cyan-500 mb-2 font-mono">
                    <span>{currentNews.source} // {currentNews.category}</span>
                    <span>{currentNews.time}</span>
                </div>
                
                <h2 className="text-lg md:text-xl font-bold text-white mb-3 leading-tight drop-shadow-md">
                    {currentNews.headline}
                </h2>
                
                <p className="text-sm text-cyan-100/80 leading-relaxed">
                    {currentNews.summary}
                </p>

                <div className="mt-4 pt-3 border-t border-cyan-900/30 flex justify-between items-center">
                    <div className="text-[10px] text-cyan-600">LOC: {currentNews.lat.toFixed(2)}, {currentNews.lon.toFixed(2)}</div>
                    <div className="flex gap-1">
                        {filteredNews.map((_, i) => (
                            <div key={i} className={`h-1 w-4 rounded-full ${i === safeIndex ? 'bg-cyan-400' : 'bg-cyan-900'}`}></div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Simulated Live Ticker */}
            <div className="overflow-hidden relative h-6 w-full bg-cyan-900/20 border-t border-b border-cyan-900/50 flex items-center">
                 <div className="whitespace-nowrap animate-[marquee_10s_linear_infinite] text-xs text-cyan-400">
                    SYSTEM: BEACON ACTIVE ... REGION LOCKED: {region} ... CONNECTION STABLE ...
                 </div>
            </div>

            <style>{`
                @keyframes marquee {
                    0% { transform: translateX(100%); }
                    100% { transform: translateX(-100%); }
                }
            `}</style>
        </div>
    );
};