const MAX_OVERLAY_VIEWPORT_WIDTH = 1200;

export const isOverlayPanelViewport = (): boolean => (
    typeof window !== "undefined" && 
    window.innerWidth <= MAX_OVERLAY_VIEWPORT_WIDTH
);