import { useEffect } from "react";
import { X } from "lucide-react";
import { ChartDataPoint, DiagramConfig } from "../../types/projectAnalytics";
import DiagramBadges from "./DiagramBadges";
import DiagramChartRenderer from "./DiagramChartRenderer";
import styles from "./DiagramCard.module.css";

interface DiagramZoomModalProps {
    diagram: DiagramConfig;
    data: ChartDataPoint[];
    ranges: string[];
    extraCount: number;
    totalTasks: number;
    onClose: () => void;
}

const DiagramZoomModal = ({ diagram, data, ranges, extraCount, totalTasks, onClose }: DiagramZoomModalProps) => {
    // ======== ESC TO CLOSE + SCROLL LOCK ========
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose();
        };
        document.addEventListener("keydown", onKeyDown);
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            document.removeEventListener("keydown", onKeyDown);
            document.body.style.overflow = previousOverflow;
        };
    }, [onClose]);

    return (
        <div className={styles.overlayBackdrop} onClick={onClose}>
            <div
                className={styles.overlay}
                role="dialog"
                aria-modal="true"
                aria-label={`Expanded view of ${diagram.name}`}
                onClick={(e) => e.stopPropagation()}
            >
                <header className={styles.overlayHeader}>
                    <div className={styles.overlayHeaderText}>
                        <h3 className={styles.overlayTitle}>{diagram.name}</h3>
                        <DiagramBadges
                            chartType={diagram.chartType}
                            metric={diagram.metric}
                            ranges={ranges}
                            extraCount={extraCount}
                            totalTasks={totalTasks}
                        />
                    </div>
                    <button
                        type="button"
                        className={styles.closeButton}
                        onClick={onClose}
                        aria-label="Close expanded view"
                        title="Close"
                    >
                        <X size={22} />
                    </button>
                </header>
                <div className={styles.overlayBody}>
                    <DiagramChartRenderer
                        chartType={diagram.chartType}
                        data={data}
                        expanded
                    />
                </div>
            </div>
        </div>
    );
};

export default DiagramZoomModal;
