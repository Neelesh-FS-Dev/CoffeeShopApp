import { useEffect, useRef } from 'react';
import { getSocket, onSocketEvent } from '../services/socket';

/* Subscribe to a socket event for the lifetime of a component. The handler is
 * kept in a ref so re-renders don't churn the subscription. */
export function useSocketEvent<T>(event: string, handler: (payload: T) => void, deps: unknown[] = []) {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    const unsub = onSocketEvent<T>(event, (payload) => handlerRef.current(payload));
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event, ...deps]);
}
