import React, { useState, useCallback, useRef } from 'react';
import { CheckCircle2, XCircle, AlertCircle, Info } from 'lucide-react';

const TOAST_STYLES = {
    success: {
        icon: CheckCircle2,
        color: 'text-emerald-500',
        bg: 'bg-emerald-50 dark:bg-emerald-500/10',
        border: 'border-emerald-200 dark:border-emerald-500/20',
    },
    error: {
        icon: XCircle,
        color: 'text-red-500',
        bg: 'bg-red-50 dark:bg-red-500/10',
        border: 'border-red-200 dark:border-red-500/20',
    },
    warning: {
        icon: AlertCircle,
        color: 'text-amber-500',
        bg: 'bg-amber-50 dark:bg-amber-500/10',
        border: 'border-amber-200 dark:border-amber-500/20',
    },
    info: {
        icon: Info,
        color: 'text-primary',
        bg: 'bg-primary/5 dark:bg-primary/10',
        border: 'border-primary/20 dark:border-primary/20',
    },
};

export function ToastContainer({ toasts }) {
    return (
        <div className="fixed bottom-8 flex flex-col items-center gap-3 z-[100] pointer-events-none w-full px-4">
            {toasts.map(toast => {
                const style = TOAST_STYLES[toast.type] || TOAST_STYLES.info;
                const Icon = style.icon;
                return (
                    <div
                        key={toast.id}
                        className={`flex items-center gap-3 px-4 py-3 rounded-2xl border backdrop-blur-xl shadow-xl pointer-events-auto min-w-[280px] max-w-sm animate-fade-in-up ${style.bg} ${style.border}`}
                    >
                        <Icon size={18} className={`${style.color} shrink-0`} strokeWidth={2.5} />
                        <span className="text-sm font-semibold text-slate-800 dark:text-slate-100 font-sans tracking-tight">
                            {toast.message}
                        </span>
                    </div>
                );
            })}
        </div>
    );
}

export function useToast() {
    const [toasts, setToasts] = useState([]);
    const timers = useRef({});

    const showToast = useCallback((message, type = 'success', duration = 3000) => {
        const id = Date.now();
        setToasts(prev => [...prev, { id, message, type }]);
        timers.current[id] = setTimeout(() => {
            setToasts(prev => prev.filter(t => t.id !== id));
            delete timers.current[id];
        }, duration);
    }, []);

    return { toasts, showToast };
}
