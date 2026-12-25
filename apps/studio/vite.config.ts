import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { formatData } from './format-data';
import { saveLesson } from './save-lesson';
import { saveStick } from './save-stick';
import { saveStop } from './save-stop';

const dataDir = resolve(__dirname, '../../assets/data');

/**
 * Dev-only: POST /__studio/save/<kind> writes a validated document back into the repo. It only
 * ever overwrites the file that already holds that id, so a bad id can't create or reach other files. A new pair of sticks is added to the end of its one file.
 */
function saveData(): Plugin {
  return {
    name: 'bb-save-data',
    configureServer(server) {
      server.middlewares.use('/__studio/save', (req, res) => {
        if (req.method !== 'POST') return void res.writeHead(405).end();
        let body = '';
        req.on('data', (c) => (body += c));
        req.on('end', async () => {
          try {
            // Load the schema through Vite: the config itself runs in plain Node, which can't import TS packages.
            const { CharacterDef, EnvironmentDef, LessonDef, StickDef, StopDef, WorldDef } = (await server.ssrLoadModule('@bb/schema')) as typeof import('@bb/schema');
            const kind = req.url!.slice(1);
            const schema = { characters: CharacterDef, environments: EnvironmentDef, worlds: WorldDef, lessons: LessonDef, sticks: StickDef, stops: StopDef }[kind];
            if (!schema) return void res.writeHead(404).end(`unknown kind "${kind}"`);
            const parsed = schema.safeParse(JSON.parse(body));
            if (!parsed.success) return void res.writeHead(400).end(parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
            if (kind === 'lessons') return void res.writeHead(200).end(saveLesson(`${dataDir}/rudiments`, parsed.data as import('@bb/schema').LessonDef));
            if (kind === 'sticks') return void res.writeHead(200).end(saveStick(`${dataDir}/sticks.json`, parsed.data as import('@bb/schema').StickDef));
            if (kind === 'stops') return void res.writeHead(200).end(saveStop(`${dataDir}/stops.json`, parsed.data as import('@bb/schema').StopDef));
            const dir = `${dataDir}/${kind}`;
            const file = readdirSync(dir).find((f) => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')).id === parsed.data.id);
            if (!file) return void res.writeHead(404).end(`no file holds "${parsed.data.id}"`);
            writeFileSync(`${dir}/${file}`, formatData(parsed.data));
            res.writeHead(200).end(`assets/data/${kind}/${file}`);
          } catch (e) {
            res.writeHead(400).end((e as Error).message);
          }
        });
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), saveData()],
  server: { host: true, port: 5174 },
  // Loaded on demand; found late, it would make the dev server reload the page on the first export.
  optimizeDeps: { include: ['@bb/characters > three/examples/jsm/exporters/GLTFExporter.js'] },
  build: { chunkSizeWarningLimit: 2000 },
});
