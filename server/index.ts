import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { app } from './app.js';

const PORT = Number(process.env.PORT ?? 3001);

// Serve frontend in production (local self-hosted mode)
const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(path.join(distDir, 'index.html'))) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Servidor de Registro de Ocorrências rodando em http://localhost:${PORT}`);
});
