import { AlertCircle, Ban, CheckCircle2, Clock, LucideIcon } from "lucide-react";
import { CSSProperties } from "react";
import styles from "./AIChat.module.css";

export type ChatActionStatus = 'pending' | 'applied' | 'failed' | 'cancelled';

const STATUS_META: Record<ChatActionStatus, { label: string; color: string; icon: LucideIcon }> = {
    pending: { label: 'Pending', color: 'var(--color-text-secondary)', icon: Clock },
    applied: { label: 'Applied', color: 'var(--color-green)', icon: CheckCircle2 },
    failed: { label: 'Failed', color: 'var(--color-red)', icon: AlertCircle },
    cancelled: { label: 'Cancelled', color: 'var(--color-text-secondary)', icon: Ban },
};

interface ActionStatusBadgeProps {
    status: ChatActionStatus;
    /** 'banner' = full-width tinted bar for resolved cards; default compact pill. */
    variant?: 'pill' | 'banner';
}

const tint = (color: string, percent: number): string =>
    `color-mix(in srgb, ${color} ${percent}%, transparent)`;

const ActionStatusBadge = ({ status, variant = 'pill' }: ActionStatusBadgeProps) => {
    const meta = STATUS_META[status];
    const Icon = meta.icon;
    const style: CSSProperties = {
        color: meta.color,
        background: tint(meta.color, 14),
        ...(variant === 'banner' ? { borderColor: tint(meta.color, 30) } : {}),
    };

    return variant === 'banner' ? (
        <div className={styles.statusBanner} style={style}>
            <Icon size={14} />
            <span>{meta.label}</span>
        </div>
    ) : (
        <span className={styles.statusBadge} style={style}>
            {meta.label}
        </span>
    );
};

export default ActionStatusBadge;
