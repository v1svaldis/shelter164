// Only navigation gets a fallback. Private API responses and rooms are never cached.
self.addEventListener('fetch', event => {
 if (event.request.mode !== 'navigate' || new URL(event.request.url).origin !== self.location.origin) return
 event.respondWith(fetch(event.request).catch(() => new Response(
  '<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Убежище №164</title><body style="background:#070f1c;color:white;font:18px system-ui;margin:12vh 8vw"><h1>Убежище №164</h1><p>Нет связи с сервером. Проверьте сеть и вернитесь в комнату.</p><a style="color:#84c4ff" href="">Попробовать снова</a></body></html>',
  {headers:{'Content-Type':'text/html; charset=utf-8'}}
 )))
})
