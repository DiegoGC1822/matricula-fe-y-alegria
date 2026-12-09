import { CheckCircle2, CircleAlert, Info, Trash2, X } from 'lucide-react';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type PropsWithChildren } from 'react';

export type NotificationTone = 'success' | 'info' | 'warning' | 'destructive';
type Notify = (message: string, tone?: NotificationTone) => void;

interface Notification {
  id: number;
  message: string;
  tone: NotificationTone;
}

const appearance = {
  success: { icon: CheckCircle2, colors: 'border-emerald-200 bg-emerald-50 text-emerald-950' },
  info: { icon: Info, colors: 'border-sky-200 bg-sky-50 text-sky-950' },
  warning: { icon: CircleAlert, colors: 'border-amber-200 bg-amber-50 text-amber-950' },
  destructive: { icon: Trash2, colors: 'border-red-200 bg-red-50 text-red-950' },
} satisfies Record<NotificationTone, { icon: typeof Info; colors: string }>;

const NotificationContext = createContext<Notify | null>(null);

function Toast({ notification, dismiss }: { notification: Notification; dismiss: (id: number) => void }) {
  const { id, message, tone } = notification;
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const { icon: Icon, colors } = appearance[tone];

  useEffect(() => {
    if (hovered || focused) return;
    const timer = window.setTimeout(() => dismiss(id), 5000);
    return () => window.clearTimeout(timer);
  }, [dismiss, focused, hovered, id]);

  return <div className={'pointer-events-auto flex items-center gap-3 rounded-xl border py-2 pr-2 pl-4 shadow-lg ' + colors}
    onPointerEnter={() => setHovered(true)} onPointerLeave={() => setHovered(false)}
    onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}>
    <Icon size={19} className="shrink-0" aria-hidden="true" />
    <p className="min-w-0 flex-1 text-sm font-medium break-words">{message}</p>
    <button type="button" className="grid size-9 shrink-0 place-items-center rounded-md hover:bg-black/5"
      aria-label="Cerrar notificación" onClick={() => dismiss(id)}><X size={17} aria-hidden="true" /></button>
  </div>;
}

export function Notifications({ children }: PropsWithChildren) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const nextId = useRef(0);
  const notify: Notify = useCallback((message, tone = 'success') => {
    const id = nextId.current++;
    setNotifications((current) => [...current.slice(-2), { id, message, tone }]);
  }, []);
  const dismiss = useCallback((id: number) => {
    setNotifications((current) => current.filter((notification) => notification.id !== id));
  }, []);

  return <NotificationContext.Provider value={notify}>
    {children}
    <div aria-live="polite" className="pointer-events-none fixed right-4 bottom-4 left-4 z-50 ml-auto grid max-w-sm gap-2 print:hidden">
      {notifications.map((notification) => <Toast key={notification.id} notification={notification} dismiss={dismiss} />)}
    </div>
  </NotificationContext.Provider>;
}

export function useNotify() {
  const notify = useContext(NotificationContext);
  if (!notify) throw new Error('El componente de notificaciones no está disponible.');
  return notify;
}
