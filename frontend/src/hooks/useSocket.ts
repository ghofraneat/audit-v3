// src/hooks/useSocket.ts
// Hook pour gérer la connexion Socket.io et les événements temps-réel
import { useEffect, useRef, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_API_URL?.replace('/api', '') || 'http://localhost:4000';

let globalSocket: Socket | null = null;

export function useSocket(userId: number | null) {
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    if (!userId) return;

    // Réutiliser la connexion si déjà ouverte
    if (!globalSocket || !globalSocket.connected) {
      globalSocket = io(SOCKET_URL, {
        transports: ['websocket'],
        autoConnect: true,
      });
    }

    socketRef.current = globalSocket;

    globalSocket.on('connect', () => {
      console.log('🔌 Socket connecté:', globalSocket?.id);
      // S'identifier auprès du serveur
      globalSocket?.emit('register', userId);
    });

    // Si déjà connecté, s'enregistrer immédiatement
    if (globalSocket.connected) {
      globalSocket.emit('register', userId);
    }

    return () => {
      // Ne pas déconnecter globalement, juste nettoyer les listeners du composant
    };
  }, [userId]);

  const on = useCallback((event: string, handler: (data: any) => void) => {
    if (!socketRef.current) return;
    socketRef.current.on(event, handler);
    return () => socketRef.current?.off(event, handler);
  }, []);

  const off = useCallback((event: string, handler?: (data: any) => void) => {
    socketRef.current?.off(event, handler);
  }, []);

  const emit = useCallback((event: string, data?: any) => {
    socketRef.current?.emit(event, data);
  }, []);

  return { socket: socketRef.current, on, off, emit };
}

