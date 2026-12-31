import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'
import { zipSync } from 'fflate'

export default defineConfig({
  base: './',
  optimizeDeps: { include: ['qrcode-generator'] },
  // Publish the installable bundles for the contribution guide.
  plugins: [{
    name: 'paper-fleet-skills',
    apply: 'build',
    generateBundle() {
      for (const name of ['paper-fleet-review','paper-fleet-intake']) {
        const files = Object.fromEntries(['SKILL.md','agents/openai.yaml'].map(file => [
          name+'/'+file, readFileSync('skills/'+name+'/'+file),
        ]))
        this.emitFile({ type:'asset', fileName:'skills/'+name+'.zip', source:zipSync(files,{mtime:new Date(2020,0,1)}) })
      }
    },
  }],
  build: { target: 'es2022' },
})
