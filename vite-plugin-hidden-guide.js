// Skrytý daňový průvodce: samostatná stránka, na kterou hlavní web nikde neodkazuje.
// Adresu určuje proměnná GUIDE_SLUG (v .env.local nebo v nastavení Vercelu),
// aby nebyla zapsaná v repozitáři. Bez ní se průvodce do buildu vůbec nezahrne.
import path from "path";
import { pathToFileURL } from "url";
import { loadEnv } from "vite";

const SOURCE = "guide/index.html";

export function hiddenGuide() {
  let slug = "";
  let env = {};
  let root = process.cwd();

  return {
    name: "hidden-guide",
    enforce: "post",

    config(userConfig, { mode }) {
      root = path.resolve(userConfig.root || process.cwd());
      env = loadEnv(mode, root, "");
      slug = (env.GUIDE_SLUG || "").trim();
      if (slug && !/^[a-z0-9-]{8,80}$/.test(slug)) {
        throw new Error("GUIDE_SLUG: použijte 8–80 znaků a–z, 0–9 a pomlčky.");
      }
      if (!slug) return;
      return {
        build: {
          rollupOptions: {
            input: { main: path.resolve(root, "index.html"), guide: path.resolve(root, SOURCE) },
          },
        },
      };
    },

    buildStart() {
      if (!slug) this.warn("GUIDE_SLUG není nastavené – daňový průvodce se nezveřejní.");
    },

    generateBundle(_options, bundle) {
      const page = bundle[SOURCE];
      if (slug && page) page.fileName = `${slug}/index.html`;
    },

    // Vývojový server: skrytá adresa i /api/send-plan fungují stejně jako na Vercelu.
    configureServer(server) {
      for (const key of ["RESEND_API_KEY", "MAIL_FROM", "MAIL_REPLY_TO"]) {
        if (env[key]) process.env[key] = env[key];
      }
      server.middlewares.use((req, _res, next) => {
        const [pathname, query] = (req.url || "").split("?");
        if (slug && (pathname === `/${slug}` || pathname === `/${slug}/`)) {
          req.url = `/${SOURCE}${query ? "?" + query : ""}`;
        }
        next();
      });
      server.middlewares.use("/api/send-plan", async (req, res) => {
        let raw = "";
        for await (const chunk of req) {
          raw += chunk;
          if (raw.length > 20_000) break;
        }
        req.body = raw;
        res.status = (code) => {
          res.statusCode = code;
          return res;
        };
        res.json = (data) => {
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify(data));
        };
        try {
          const mod = await import(pathToFileURL(path.resolve(root, "api/send-plan.js")).href);
          await mod.default(req, res);
        } catch (e) {
          server.config.logger.error(String(e));
          res.status(500).json({ error: "server" });
        }
      });
    },
  };
}
