import {defineConfig} from 'vite'
export default defineConfig({
  base:'./',
  plugins:[{
    name:'offline-demo',
    generateBundle(_,bundle){
      const assets=Object.keys(bundle).map(name=>'./'+name)
      const fingerprint=assets.filter(name=>name.endsWith('.js')||name.endsWith('.css')).join('|')
      this.emitFile({type:'asset',fileName:'sw.js',source:`
        const cacheName = ${JSON.stringify('enso-shield:'+fingerprint)}
        const urls = ${JSON.stringify(['./','./index.html','./mark.svg','./district.svg',...assets])}
        self.addEventListener('install', event => {
          event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(urls)).then(() => self.skipWaiting()))
        })
        self.addEventListener('activate', event => {
          event.waitUntil(caches.keys().then(names => Promise.all(names.filter(name => (name.startsWith('enso-shield:') || name.startsWith('aqua-sentinel:')) && name !== cacheName).map(name => caches.delete(name)))).then(() => self.clients.claim()))
        })
        self.addEventListener('fetch', event => {
          if(event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return
          event.respondWith(caches.open(cacheName).then(async cache => (await cache.match(event.request, {ignoreVary:true})) || (event.request.mode === 'navigate' ? (await cache.match('./index.html', {ignoreVary:true})) : undefined) || fetch(event.request)))
        })
      `})
    },
  }],
})
