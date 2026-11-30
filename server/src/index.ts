import 'dotenv/config';
import express from 'express';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { Server } from 'socket.io';
import type { ClientEvents, ServerEvents } from '../../shared/protocol.js';
import { registerRooms } from './rooms.js';

export function createTrucoServer(origins: string[], handDelay?: number) {
  const app = express();
  app.disable('x-powered-by');
  app.get('/health', (_request, response) => response.json({ ok: true }));
  const http = createServer(app);
  const io = new Server<ClientEvents, ServerEvents>(http, {
    cors: { origin: origins },
    allowRequest: (request, done) => done(null, !request.headers.origin || origins.includes(request.headers.origin)),
    maxHttpBufferSize: 4096,
  });
  registerRooms(io, handDelay);
  return { http, io };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const origins = (process.env.CLIENT_ORIGINS ?? 'http://localhost:5173').split(',').map(value => value.trim());
  const port = Number(process.env.PORT ?? 3001);
  createTrucoServer(origins).http.listen(port, '0.0.0.0', () => {
    console.log(`Truco Besties 3.0 Pro Max na porta ${port}`);
  });
}
