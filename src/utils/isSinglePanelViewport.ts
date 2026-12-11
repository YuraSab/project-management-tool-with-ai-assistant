const MAX_SINGLE_PANEL_WIDTH = 1400;
const MIN_SINGLE_PANEL_WIDTH = 1024;

export const isSinglePanelViewport = (): boolean => (
    typeof window !== "undefined" && 
    window.innerWidth <= MAX_SINGLE_PANEL_WIDTH &&
    window.innerWidth >= MIN_SINGLE_PANEL_WIDTH
);