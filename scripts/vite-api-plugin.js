// Plugin Vite de développement : exécute les fonctions api/*.js (format Vercel)
// avec les variables du .env, sans la CLI Vercel.
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

// Reproduit les helpers req.query / res.status / res.json de Vercel.
function vercelify(req, res, url) {
  req.query = Object.fromEntries(url.searchParams);
  // Pas de cache navigateur en local.
  const setHeader = res.setHeader.bind(res);
  res.setHeader = (name, value) =>
    setHeader(name, name.toLowerCase() === "cache-control" ? "no-store" : value);
  res.status = (code) => { res.statusCode = code; return res; };
  res.json = (body) => {
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify(body));
  };
}

export default function apiDev() {
  // Même middleware pour `vite` (dev) et `vite preview` (build local).
  function useApi(server) {
    // En local, on veut voir tout de suite les modifications faites dans
    // Nextcloud : cache serveur réduit à 1 s (prioritaire sur le .env).
    process.env.CACHE_TTL_SECONDS = "1";
    process.loadEnvFile(path.join(root, ".env"));

    server.middlewares.use(async (req, res, next) => {
      const url = new URL(req.url, "http://localhost");
      const api = url.pathname.match(/^\/api\/([a-z0-9-]+)$/);
      if (!api) return next();
      try {
        const { default: handler } = await import(path.join(root, "api", `${api[1]}.js`));
        vercelify(req, res, url);
        await handler(req, res);
      } catch (err) {
        if (err.code === "ERR_MODULE_NOT_FOUND") return res.writeHead(404).end("Introuvable");
        console.error(err);
        res.writeHead(500).end("Erreur serveur");
      }
    });
  }

  return {
    name: "api-dev",
    configureServer: useApi,
    configurePreviewServer: useApi,
  };
}
