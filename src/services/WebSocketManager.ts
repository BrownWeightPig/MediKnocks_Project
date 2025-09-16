/**
 * Global WebSocket Manager for real-time status updates
 * Maintains a single WebSocket connection across all screens
 */

import { APP_IP, APP_PORT } from '../../App';

type MessageHandler = (data: any) => void;
type ConnectionHandler = () => void;

class WebSocketManager {
  private static instance: WebSocketManager;
  private ws: WebSocket | null = null;
  private messageHandlers: Set<MessageHandler> = new Set();
  private connectionHandlers: Set<ConnectionHandler> = new Set();
  private disconnectionHandlers: Set<ConnectionHandler> = new Set();
  private reconnectTimeout: NodeJS.Timeout | null = null;
  private isConnecting: boolean = false;
  private userEmail: string | null = null;

  private constructor() {}

  static getInstance(): WebSocketManager {
    if (!WebSocketManager.instance) {
      WebSocketManager.instance = new WebSocketManager();
    }
    return WebSocketManager.instance;
  }

  connect(userEmail: string) {
    // Don't reconnect if already connected with same email
    if (this.ws && this.ws.readyState === WebSocket.OPEN && this.userEmail === userEmail) {
      console.log('WebSocket already connected for:', userEmail);
      return;
    }

    // Don't create multiple connections
    if (this.isConnecting) {
      console.log('WebSocket connection already in progress');
      return;
    }

    this.isConnecting = true;
    this.userEmail = userEmail;

    // Close existing connection if any
    if (this.ws) {
      this.ws.close();
    }

    const wsUrl = `ws://${APP_IP}:${APP_PORT}/ws/userPreStatus`;
    console.log('Connecting to WebSocket:', wsUrl);

    this.ws = new WebSocket(wsUrl);

    this.ws.onopen = () => {
      console.log('WebSocket connected');
      this.isConnecting = false;

      // Send INIT message with userEmail
      if (this.ws) {
        const initMessage = {
          type: 'INIT',
          userEmail: userEmail
        };
        console.log('Sending INIT message:', initMessage);
        this.ws.send(JSON.stringify(initMessage));
        console.log('Sent INIT message with email:', userEmail);

        // Also request initial status
        setTimeout(() => {
          if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            const statusMessage = {
              type: 'GET_STATUS',
              userEmail: userEmail
            };
            console.log('Sending initial GET_STATUS message:', statusMessage);
            this.ws.send(JSON.stringify(statusMessage));
          }
        }, 100);
      }

      // Notify connection handlers
      this.connectionHandlers.forEach(handler => handler());
    };

    this.ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        console.log('WebSocketManager - message received:', message);
        console.log('WebSocketManager - number of handlers:', this.messageHandlers.size);

        // Notify all message handlers
        this.messageHandlers.forEach(handler => {
          console.log('WebSocketManager - calling handler');
          handler(message);
        });
      } catch (error) {
        console.error('Error processing WebSocket message:', error);
      }
    };

    this.ws.onerror = (error) => {
      console.error('WebSocket error:', error);
      this.isConnecting = false;
    };

    this.ws.onclose = () => {
      console.log('WebSocket disconnected');
      this.isConnecting = false;

      // Notify disconnection handlers
      this.disconnectionHandlers.forEach(handler => handler());

      // Attempt to reconnect after 3 seconds
      if (this.reconnectTimeout) {
        clearTimeout(this.reconnectTimeout);
      }

      this.reconnectTimeout = setTimeout(() => {
        if (this.userEmail) {
          console.log('Attempting to reconnect WebSocket...');
          this.connect(this.userEmail);
        }
      }, 3000);
    };
  }

  disconnect() {
    console.log('Disconnecting WebSocket...');

    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }

    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }

    this.userEmail = null;
    this.isConnecting = false;
  }

  // Add a message handler
  addMessageHandler(handler: MessageHandler) {
    this.messageHandlers.add(handler);
  }

  // Remove a message handler
  removeMessageHandler(handler: MessageHandler) {
    this.messageHandlers.delete(handler);
  }

  // Add a connection handler
  addConnectionHandler(handler: ConnectionHandler) {
    this.connectionHandlers.add(handler);
  }

  // Remove a connection handler
  removeConnectionHandler(handler: ConnectionHandler) {
    this.connectionHandlers.delete(handler);
  }

  // Add a disconnection handler
  addDisconnectionHandler(handler: ConnectionHandler) {
    this.disconnectionHandlers.add(handler);
  }

  // Remove a disconnection handler
  removeDisconnectionHandler(handler: ConnectionHandler) {
    this.disconnectionHandlers.delete(handler);
  }

  // Check if connected
  isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  // Send a message
  send(message: any) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      console.log('WebSocketManager - sending message:', message);
      this.ws.send(JSON.stringify(message));
    } else {
      console.warn('WebSocket is not connected. Connection state:', this.ws?.readyState, 'Message:', message);
      // Try to reconnect if not connected
      if (this.userEmail && !this.isConnecting) {
        console.log('Attempting to reconnect before sending message');
        this.connect(this.userEmail);
        // Retry sending after a delay
        setTimeout(() => {
          if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            console.log('WebSocketManager - sending message after reconnect:', message);
            this.ws.send(JSON.stringify(message));
          }
        }, 1000);
      }
    }
  }
}

export default WebSocketManager.getInstance();