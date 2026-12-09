import {useCallback, useEffect, useState} from "react";
import { createPortal } from "react-dom";
import { nanoid } from "nanoid";
import { X } from "lucide-react";
import { _subscribeToast, ToastType } from "../../utils/toaster";
import styles from './ToastContainer.module.css';
import { useProfileStore } from "../../store/profileStore";

interface ToastItem {
    id: string,
    message: string,
    type: ToastType,
    isExiting?: boolean,
}

const TOAST_CONFIG: Record<ToastType, { backgroundColor: string; icon: string }> = {
    success: { backgroundColor: '#10B981', icon: '✓' },
    error: { backgroundColor: '#EF4444', icon: '✕' },
    info: { backgroundColor: '#3B82F6', icon: '🛈' },
    warning: { backgroundColor: '#F59E0B', icon: '⚠' }
};

export const ToastContainer = () => {
    const [toasts, setToasts] = useState<ToastItem[]>([]);

    const theme = useProfileStore((state) => state.profile?.theme);
    console.log("theme", theme);
    // const currentTheme = theme;

    const dismissToast = useCallback((id: string) => {
        // 1. First, set the exit status for disappear animation (style).
        setToasts((prev) =>
            prev.map((t) => (t.id === id ? { ...t, isExiting: true } : t))
        );
        // 2. After timing delete element from array.
        setTimeout(() =>
            setToasts((prev) => prev.filter((t) => t.id !== id))
        , 300);
    }, []);

    useEffect(() => {
        // 1. SUBSCRIPTION: Pass the manager a function capable of updating the React state.
        const unsubscribe = _subscribeToast((message, type) => {
            const id = nanoid();
            // Add a new toast to the array
            setToasts((prev) => [...prev, {id, message, type}]);
            // After timing delete toast by function
            setTimeout(() =>
                dismissToast(id)
            , 3500);
        });
        return () => {
            unsubscribe();
        };
    }, [dismissToast]);

    return createPortal (
        <div className={styles.toastContainer} data-theme={theme}>
            {toasts.map((toast) => {
                const config = TOAST_CONFIG[toast.type];
                const cardClassName = `${styles.toastCard} ${toast.isExiting ? styles.slideOut : ''}`;
                return (
                    <div
                        key={toast.id}
                        className={cardClassName}
                        style={{backgroundColor: config.backgroundColor}}
                        onClick={() => dismissToast(toast.id)} // also smooth on click
                    >
                        <span className={styles.toastIcon}>{config.icon}</span>
                        <span className={styles.toastMessage}>{toast.message}</span>
                        <button
                            type="button"
                            aria-label="Close toast"
                            onClick={(e) => {
                                e.stopPropagation();
                                dismissToast(toast.id);
                            }}
                            className={styles.toastCloseButton}
                        >
                            <X size={16} strokeWidth={2.5} />
                        </button>
                    </div>
                );
            })}
        </div>,
        document.body
    );
};

export default ToastContainer;