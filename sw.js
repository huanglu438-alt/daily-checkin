const CACHE='daily-checkin-v1400';
const awaitCacheMatch=request=>caches.open(CACHE).then(cache=>cache.match(request));
const ASSETS=['./','./index.html','./manifest.webmanifest','./icon.svg','./studio.js'];

self.addEventListener('install',event=>{
  event.waitUntil(
    caches.open(CACHE)
      .then(cache=>cache.addAll(ASSETS))
      .then(()=>self.skipWaiting())
  );
});

self.addEventListener('activate',event=>{
  event.waitUntil(
    caches.keys()
      .then(keys=>Promise.all(keys.filter(key=>/^daily-checkin-v\d+$/.test(key)&&key!==CACHE).map(key=>caches.delete(key))))
      .then(()=>self.clients.claim())
  );
});

self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET') return;
  const url=new URL(event.request.url);
  if(!url.href.startsWith(self.registration.scope)) return;

  const isPage=url.pathname.endsWith('/studio.js') || event.request.mode==='navigate' || url.pathname.endsWith('/index.html') || url.pathname.endsWith('/');
  if(isPage){
    event.respondWith(
      fetch(event.request)
        .then(response=>{
          if(!response.ok||response.redirected)return response;
          const copy=response.clone();
          caches.open(CACHE).then(cache=>cache.put(event.request,copy));
          return response;
        })
        .catch(()=>awaitCacheMatch(event.request).then(cached=>cached||(event.request.mode==='navigate'?awaitCacheMatch('./index.html'):Response.error())))
    );
    return;
  }

  event.respondWith(
    awaitCacheMatch(event.request).then(cached=>{
      const fresh=fetch(event.request).then(response=>{
        if(response&&response.ok){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(event.request,copy));}
        return response;
      }).catch(()=>cached);
      return cached||fresh;
    })
  );
});
