// Lets the hologram scene draw a ship alone on a clear background: with globalThis.__bareHull set,
// draw() skips the nebula, the hologram outline and the grid, and lays the lit hull over transparent pixels.
import { readFileSync, writeFileSync } from 'node:fs';
const file = process.argv[2];
const src = readFileSync(file, 'utf8');
const anchor = `        light.bind();
        gl.enable(gl.BLEND);
        gl.enable(gl.DEPTH_TEST);
        gl.depthMask(false);
        select(programs.nebula);`;
if (src.split(anchor).length !== 2) throw new Error('scene.js changed: the draw() start was not found once');
const bare = `        if (globalThis.__bareHull) {
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT);
            drawSkin(select);
            return;
        }
`;
writeFileSync(file, src.replace(anchor, bare + anchor));
console.log('scene.js: bare draw added');
