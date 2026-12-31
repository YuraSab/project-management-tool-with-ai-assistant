import { useEffect, useState } from "react";
import {
    Bar, BarChart, CartesianGrid, Cell, Line, LineChart,
    Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { ChartDataPoint, DiagramChartType } from "../../types/projectAnalytics";
import { useProfileStore } from "../../store/profileStore";
import styles from "./DiagramChartRenderer.module.css";

interface DiagramChartRendererProps {
    chartType: DiagramChartType;
    data: ChartDataPoint[];
    expanded?: boolean;
    // smaller fixed height for embedded (non-card) usage
    compact?: boolean;
    hideLegend?: boolean;
    // donut-only: clean percentage/metric rendered in the ring center
    centerLabel?: string;
}

interface TooltipPayloadItem {
    dataKey?: string | number;
    name?: string | number;
    value?: number | string;
    color?: string;
    payload?: ChartDataPoint;
}

interface ChartTooltipProps {
    active?: boolean;
    payload?: TooltipPayloadItem[];
    label?: string | number;
}

const cssVar = (name: string, fallback: string): string => {
    if (typeof document === "undefined") return fallback;
    return getComputedStyle(document.body).getPropertyValue(name).trim() || fallback;
};

const useMediaQuery = (query: string): boolean => {
    const [matches, setMatches] = useState(() =>
        typeof window !== "undefined" && window.matchMedia(query).matches
    );
    useEffect(() => {
        const media = window.matchMedia(query);
        const onChange = () => setMatches(media.matches);
        onChange();
        media.addEventListener("change", onChange);
        return () => media.removeEventListener("change", onChange);
    }, [query]);
    return matches;
};

const ChartLegend = ({ data, className = "" }: { data: ChartDataPoint[]; className?: string }) => (
    <ul className={`${styles.legend} ${className}`.trim()}>
        {data.map(point => (
            <li key={point.key} className={styles.legendItem}>
                <span
                    className={styles.legendDot}
                    style={{ backgroundColor: point.color ?? cssVar("--color-blue", "#3b82f6") }}
                />
                <span className={styles.legendLabel}>{point.label}</span>
                <span className={styles.legendValue}>{point.value}</span>
            </li>
        ))}
    </ul>
);

const ChartTooltip = ({ active, payload, label }: ChartTooltipProps) => {
    if (!active || !payload) return null;
    const visiblePayload = payload.filter(entry => Number(entry.value ?? 0) !== 0);
    if (visiblePayload.length === 0) return null;
    return (
        <div className={styles.tooltip}>
            <p className={styles.tooltipTitle}>{label}</p>
            {visiblePayload.map((entry, index) => (
                <div key={`${entry.dataKey ?? index}`} className={styles.tooltipRow}>
                    <span className={styles.tooltipDot} style={{ backgroundColor: entry.color }} />
                    <span className={styles.tooltipName}>{entry.name}</span>
                    <span className={styles.tooltipValue}>{entry.value}</span>
                </div>
            ))}
        </div>
    );
};

const DiagramChartRenderer = ({ chartType, data, expanded = false, compact = false, hideLegend = false, centerLabel }: DiagramChartRendererProps) => {
    const isNarrowViewport = useMediaQuery("(max-width: 768px)");
    const hideXTicks = isNarrowViewport;
    const highlightColor = useProfileStore((state) => state.profile?.highlightColor);

    if (!data || data.length === 0) {
        return <div className={styles.empty}>No data available for this diagram.</div>;
    }

    const textColor = cssVar("--color-text-primary", "#000000");
    const gridColor = cssVar("--color-border", "#e5e7eb");
    const accentColor = cssVar(highlightColor ? `--color-${highlightColor}` : "--color-blue", "#3b82f6");
    const axisTick = { fontSize: expanded ? 16 : 13, fill: textColor, fontWeight: 600 };

    const cartesianGrid = (
        <CartesianGrid strokeDasharray="3 3" stroke={gridColor} strokeOpacity={0.5} vertical={false} />
    );
    const xAxis = (
        <XAxis
            dataKey="label"
            tick={hideXTicks ? false : axisTick}
            tickLine={false}
            axisLine={false}
            interval="preserveStartEnd"
            height={hideXTicks ? 8 : expanded ? 64 : 52}
        />
    );
    const yAxis = (
        <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} width={expanded ? 56 : 48} />
    );
    const tooltip = (
        <Tooltip
            content={<ChartTooltip />}
            isAnimationActive={false}
            wrapperStyle={{ transition: "none" }}
            position={{ y: 8 }}
            cursor={{ fill: gridColor, opacity: 0.15 }}
        />
    );

    if (chartType === "pie" || chartType === "donut") {
        return (
            <div className={`${styles.pieLayout} ${expanded ? styles.expanded : ""} ${compact ? styles.compact : ""}`.trim()}>
                <div className={`${styles.pieChart} ${centerLabel ? styles.pieChartLabeled : ""}`.trim()}>
                    <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                            <Pie
                                data={data}
                                dataKey="value"
                                nameKey="label"
                                innerRadius={chartType === "donut" ? "55%" : 0}
                                outerRadius={isNarrowViewport ? "78%" : "85%"}
                                paddingAngle={0}
                                stroke="none"
                                isAnimationActive={false}
                            >
                                {data.map(point => (
                                    <Cell key={point.key} fill={point.color ?? accentColor} />
                                ))}
                            </Pie>
                            <Tooltip content={<ChartTooltip />} isAnimationActive={false} wrapperStyle={{ transition: "none" }} position={{ y: 8 }} />
                        </PieChart>
                    </ResponsiveContainer>
                    {centerLabel && <div className={styles.centerLabel}>{centerLabel}</div>}
                </div>
                {!hideLegend && <ChartLegend data={data} className={styles.pieLegend} />}
            </div>
        );
    }

    if (chartType === "line") {
        return (
            <div className={`${styles.chart} ${expanded ? styles.expanded : ""} ${compact ? styles.compact : ""}`.trim()}>
                <div className={styles.chartPlot}>
                    <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
                            {cartesianGrid}
                            {xAxis}
                            {yAxis}
                            {tooltip}
                            <Line
                                type="monotone"
                                dataKey="value"
                                name="Tasks"
                                stroke={accentColor}
                                strokeWidth={2}
                                dot={{ r: 4, fill: accentColor }}
                                activeDot={{ r: 6 }}
                                isAnimationActive={false}
                            />
                        </LineChart>
                    </ResponsiveContainer>
                </div>
                {!hideLegend && <ChartLegend data={data} />}
            </div>
        );
    }

    return (
        <div className={`${styles.chart} ${expanded ? styles.expanded : ""} ${compact ? styles.compact : ""}`.trim()}>
            <div className={styles.chartPlot}>
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
                        {cartesianGrid}
                        {xAxis}
                        {yAxis}
                        {tooltip}
                        <Bar dataKey="value" name="Tasks" radius={[4, 4, 0, 0]} minPointSize={6} isAnimationActive={false}>
                            {data.map(point => (
                                <Cell key={point.key} fill={point.color ?? accentColor} />
                            ))}
                        </Bar>
                    </BarChart>
                </ResponsiveContainer>
            </div>
            {!hideLegend && <ChartLegend data={data} />}
        </div>
    );
};

export default DiagramChartRenderer;
