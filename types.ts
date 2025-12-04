
// Data structure for a single tracked hand
export interface HandData {
    landmarks: Array<{ x: number; y: number; z: number }>;
    isPinching: boolean;
    pinchDistance: number;
    handCenter: { x: number; y: number };
    // New: helpers for gesture detection
    extendedFingers: boolean[]; // [thumb, index, middle, ring, pinky]
}

// The shared state object that the Vision system writes to and the 3D system reads from
export interface GestureState {
    hands: HandData[]; 
    interactionMode: 'IDLE' | 'ROTATE' | 'ZOOM' | 'NEXT_WIDGET' | 'TOGGLE_HUD' | 'RESET_VIEW' | 'SWIPE_LEFT' | 'SWIPE_RIGHT';
    lastUpdate: number;
    
    // Metric for Two-Hand Zoom (distance between two pinching hands)
    zoomDistance?: number; 

    // HUD State managed by gestures
    activeWidgetIndex: number;
    newsIndex: number; // For news paging
    isHudVisible: boolean;
    lastActionTime: number; // For debouncing toggle actions
    
    // New: Region tracking from Globe
    currentRegion: 'GLOBAL' | 'AMERICAS' | 'EMEA' | 'APAC';
    
    // New: Specific lat/lon target for the active news item
    targetLocation?: { lat: number; lon: number };
}

// Configuration for visual customization
export const THEME = {
    primary: '#00f0ff',
    secondary: '#0099ff',
    alert: '#ff3366',
    grid: 'rgba(0, 240, 255, 0.1)',
};

export enum SystemStatus {
    INITIALIZING = 'INITIALIZING',
    SCANNING = 'SCANNING',
    LOCKED = 'LOCKED',
    ERROR = 'ERROR'
}