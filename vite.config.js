import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// En GitHub Pages el sitio vive en /deptos/. En local y en otros hosts, en /.
const base = process.env.BASE_PATH ?? '/';
/**
 * Los datos reales de la planilla (`src/data/seed.json`) no se versionan y
 * tampoco se empaquetan en el build público: solo se cargan en `npm run dev`
 * (o con SEED=1) para poder probar en modo local.
 */
function seedPlugin(enabled) {
    const virtualId = 'virtual:seed';
    const resolvedId = '\0' + virtualId;
    return {
        name: 'local-seed',
        resolveId(id) {
            if (id === virtualId)
                return resolvedId;
        },
        load(id) {
            if (id !== resolvedId)
                return;
            const file = path.resolve(process.cwd(), 'src/data/seed.json');
            if (!enabled || !fs.existsSync(file))
                return 'export default null';
            return `export default ${fs.readFileSync(file, 'utf8')}`;
        },
    };
}
export default defineConfig(({ command }) => {
    const includeSeed = process.env.SEED === '1' || (command === 'serve' && process.env.SEED !== '0');
    return {
        base,
        plugins: [react(), seedPlugin(includeSeed)],
        server: {
            host: '0.0.0.0',
            port: 5173,
        },
    };
});
