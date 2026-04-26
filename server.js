import { WebSocketServer } from 'ws';
const wss = new WebSocketServer({ port: 8080 });

wss.on('connection', (ws) => {
  console.log('ESP32 connected!');
  ws.on('message', (data) => {
    // broadcast to all clients (React dashboard)
    wss.clients.forEach(client => {
      client.send(data);
    });
  });
});

console.log('WebSocket server running on port 8080');
