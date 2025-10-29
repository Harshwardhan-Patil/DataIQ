import { useWebSocketStore } from '../../store';
import { useAuthStore } from '../../store';

export const WebSocketStatus = () => {
  const isConnected = useWebSocketStore(state => state.isConnected);
  const isConnecting = useWebSocketStore(state => state.isConnecting);
  const error = useWebSocketStore(state => state.error);
  const reconnectAttempts = useWebSocketStore(state => state.reconnectAttempts);
  const isAuthenticated = useAuthStore(state => state.isAuthenticated);
  const user = useAuthStore(state => state.user);

  return (
    <div className="fixed bottom-4 right-4 bg-white rounded-lg shadow-lg p-4 border-2 max-w-sm z-50">
      <h3 className="font-bold text-sm mb-2">🔌 WebSocket Status</h3>
      
      <div className="space-y-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="font-semibold">Auth:</span>
          <span className={isAuthenticated ? 'text-green-600' : 'text-red-600'}>
            {isAuthenticated ? '✅ Logged in' : '❌ Not logged in'}
          </span>
        </div>

        {user && (
          <div className="flex items-center gap-2">
            <span className="font-semibold">User:</span>
            <span className="text-gray-700">{user.email}</span>
          </div>
        )}

        <div className="flex items-center gap-2">
          <span className="font-semibold">Connection:</span>
          {isConnecting ? (
            <span className="text-yellow-600">🔄 Connecting...</span>
          ) : isConnected ? (
            <span className="text-green-600">✅ Connected</span>
          ) : (
            <span className="text-red-600">❌ Disconnected</span>
          )}
        </div>

        {reconnectAttempts > 0 && (
          <div className="flex items-center gap-2">
            <span className="font-semibold">Reconnect attempts:</span>
            <span className="text-orange-600">{reconnectAttempts}</span>
          </div>
        )}

        {error && (
          <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded">
            <span className="font-semibold text-red-800">Error:</span>
            <p className="text-red-700 mt-1">{error}</p>
          </div>
        )}

        <div className="mt-3 pt-3 border-t border-gray-200">
          <p className="text-gray-500 italic text-xs">
            Check browser console (F12) for WebSocket logs
          </p>
        </div>
      </div>
    </div>
  );
};
