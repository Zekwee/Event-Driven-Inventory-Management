// Express 4 does not forward rejected promises from async handlers.
export function forwardAsyncErrors(router) {
  for (const layer of router.stack) {
    for (const handler of layer.route ? layer.route.stack : [layer]) {
      const fn = handler.handle;
      if (fn.length === 4) continue;
      handler.handle = (req, res, next) => Promise.resolve().then(() => fn(req, res, next)).catch(next);
    }
  }
  return router;
}
