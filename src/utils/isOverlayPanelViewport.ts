const MAX_SINGLE_PANEL_WIDTH = 1024;

export const isOverlayPanelViewport = (): boolean => (
    typeof window !== "undefined" && 
    window.innerWidth <= MAX_SINGLE_PANEL_WIDTH
);