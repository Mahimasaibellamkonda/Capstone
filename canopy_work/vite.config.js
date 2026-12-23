import {defineConfig} from 'vite'
import tailwindcss from '@tailwindcss/vite'
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
const hasThree = (()=>{try {createRequire(import.meta.url).resolve('three');return true} catch{return false}})()
export default defineConfig({
  plugins:[tailwindcss()],
  resolve:{alias:hasThree?{}:{'./three-view':resolve('client/no-three.ts')}},
  build:{target:'es2022'}
})
