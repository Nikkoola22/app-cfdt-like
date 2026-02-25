import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import rateLimit from 'express-rate-limit';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

dotenv.config();
dotenv.config({ path: '.env.local', override: true });

const app = express();
const PORT = process.env.PORT || 3001;

// ── Fichiers statiques ──────────────────────────────────────────────
app.use(express.static(path.join(__dirname, 'public')));

// ── Middleware ──────────────────────────────────────────────────────
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// ── Rate limiting: 150 req / min ────────────────────────────────────
const limiter = rateLimit({
  windowMs: 60 * 1000,
  max: 150,
  message: { error: 'Trop de requêtes, réessayez dans une minute.' },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', limiter);

// ── Cache RSS ───────────────────────────────────────────────────────
let rssCache = { data: null, timestamp: 0 };
const RSS_TTL = 5 * 60 * 1000; // 5 minutes

// ── Cache Articles (À la une) ────────────────────────────────────────
let articlesCache = { data: null, timestamp: 0 };
const ARTICLES_TTL = 10 * 60 * 1000; // 10 minutes

// ── Cache naudrh.com ─────────────────────────────────────────────────
let naudrhCache = { data: null, timestamp: 0 };
const NAUDRH_TTL = 10 * 60 * 1000; // 10 minutes

// Articles de secours si le site est inaccessible
const FALLBACK_ARTICLES = [
  {
    title: 'NAO 2025 : les revendications de la CFDT Interco',
    link: 'https://interco.cfdt.fr/actualites/',
    pubDate: new Date().toISOString(),
    image: null,
    category: 'Négociations',
    categoryColor: 'bg-primary',
    excerpt: 'Retrouvez les positions de la CFDT Interco pour les prochaines négociations annuelles.'
  },
  {
    title: 'Droit syndical : vos garanties dans la Fonction Publique Territoriale',
    link: 'https://interco.cfdt.fr/actualites/',
    pubDate: new Date().toISOString(),
    image: null,
    category: 'Droits',
    categoryColor: 'bg-blue-600',
    excerpt: 'Tout ce que vous devez savoir sur l\'exercice du droit syndical dans la FPT.'
  },
  {
    title: 'Télétravail : les nouvelles règles applicables aux agents territoriaux',
    link: 'https://interco.cfdt.fr/actualites/',
    pubDate: new Date().toISOString(),
    image: null,
    category: 'Accord',
    categoryColor: 'bg-green-600',
    excerpt: 'Trois jours de télétravail par semaine : modalités et conditions pour les agents de la FPT.'
  },
];

// ── POST /api/completions  (Perplexity AI) ──────────────────────────
app.post('/api/completions', async (req, res) => {
  console.log('📝 Requête IA reçue');

  if (!process.env.PERPLEXITY_API_KEY) {
    return res.status(500).json({
      error: 'Configuration manquante',
      details: "PERPLEXITY_API_KEY absent. Ajoutez-la dans .env.local"
    });
  }

  try {
    const fetch = (await import('node-fetch')).default;

    const body = {
      ...req.body,
      return_images: false,
      return_related_questions: false,
      max_tokens: 2000,
      temperature: 0.0,
      search_recency_filter: 'month',
      return_citations: true,
      search_domain_filter: ['ville-gennevilliers.fr', 'cfdt.fr'],
    };

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);

    const response = await fetch('https://api.perplexity.ai/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.PERPLEXITY_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!response.ok) {
      const text = await response.text();
      console.error('❌ Erreur Perplexity:', text);
      if (response.status === 401) {
        return res.status(401).json({ error: "Clé API invalide ou expirée." });
      }
      try {
        return res.status(response.status).json(JSON.parse(text));
      } catch {
        return res.status(response.status).json({ error: `Erreur API (${response.status})`, details: text.substring(0, 500) });
      }
    }

    const data = await response.json();
    console.log('✅ Réponse Perplexity OK');
    res.status(200).json(data);

  } catch (error) {
    if (error.name === 'AbortError') {
      return res.status(504).json({ error: 'Timeout', details: 'Délai dépassé (30 s)' });
    }
    console.error('💥 Erreur serveur:', error);
    res.status(500).json({ error: 'Erreur serveur', details: error.message });
  }
});

// ── GET /api/rss  (flux France Info Politique) ──────────────────────
app.get('/api/rss', async (req, res) => {
  try {
    const now = Date.now();
    if (rssCache.data && now - rssCache.timestamp < RSS_TTL) {
      return res.status(200).json({ items: rssCache.data });
    }

    const fetch = (await import('node-fetch')).default;
    const { default: xml2js } = await import('xml2js');
    const parser = new xml2js.Parser();

    const response = await fetch('https://www.franceinfo.fr/politique.rss', {
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });

    if (!response.ok) {
      return res.status(response.status).json({ error: 'Erreur flux RSS' });
    }

    const xml = await response.text();
    const json = await parser.parseStringPromise(xml);

    const articles = (json.rss?.channel?.[0]?.item || []).slice(0, 12).map(item => ({
      title: item.title?.[0] || 'Sans titre',
      link: item.link?.[0] || '#',
      pubDate: item.pubDate?.[0] || new Date().toISOString(),
    }));

    rssCache = { data: articles, timestamp: now };
    console.log(`✅ ${articles.length} articles RSS`);
    res.status(200).json({ items: articles });

  } catch (error) {
    console.error('💥 Erreur RSS:', error);
    res.status(500).json({ error: 'Erreur RSS', details: error.message });
  }
});

// ── GET /api/articles  (interco.cfdt.fr scraping) ──────────────────
app.get('/api/articles', async (req, res) => {
  try {
    const now = Date.now();
    if (articlesCache.data && now - articlesCache.timestamp < ARTICLES_TTL) {
      return res.status(200).json({ items: articlesCache.data, source: 'cache' });
    }

    const fetch = (await import('node-fetch')).default;
    const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36';
    const TIMEOUT = 12000;

    // ── Stratégie 1 : WordPress REST API ──────────────────────────────
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), TIMEOUT);
      const wpRes = await fetch(
        'https://interco.cfdt.fr/wp-json/wp/v2/posts?per_page=6&_fields=id,title,link,date,excerpt,_embedded&_embed=wp:featuredmedia,wp:term',
        { headers: { 'User-Agent': UA }, signal: ctrl.signal }
      );
      clearTimeout(timer);

      if (wpRes.ok) {
        const posts = await wpRes.json();
        const items = posts.map(p => {
          const categories = p._embedded?.['wp:term']?.[0] || [];
          const cat = categories[0]?.name || 'Actualité';
          const img = p._embedded?.['wp:featuredmedia']?.[0]?.source_url || null;
          return {
            title: p.title?.rendered?.replace(/&amp;/g, '&').replace(/&#[0-9]+;/g, '') || 'Sans titre',
            link: p.link || 'https://interco.cfdt.fr/actualites/',
            pubDate: p.date || new Date().toISOString(),
            image: img,
            category: cat,
            categoryColor: 'bg-primary',
            excerpt: p.excerpt?.rendered?.replace(/<[^>]*>/g, '').trim().substring(0, 120) || ''
          };
        });
        articlesCache = { data: items, timestamp: now };
        console.log(`✅ ${items.length} articles WP REST API`);
        return res.status(200).json({ items, source: 'wp-api' });
      }
    } catch (e) {
      console.warn('⚠️  WP REST API indisponible:', e.message);
    }

    // ── Stratégie 2 : Scraping HTML ────────────────────────────────────
    try {
      const { load } = await import('cheerio');
      const ctrl2 = new AbortController();
      const timer2 = setTimeout(() => ctrl2.abort(), TIMEOUT);
      const htmlRes = await fetch('https://interco.cfdt.fr/actualites/', {
        headers: { 'User-Agent': UA },
        signal: ctrl2.signal
      });
      clearTimeout(timer2);

      if (htmlRes.ok) {
        const html = await htmlRes.text();
        const $ = load(html);
        const items = [];

        // Sélecteurs courants sur les thèmes WordPress CFDT
        const selectors = [
          'article.post',
          '.post-item',
          '.card-article',
          '.entry-summary',
          'article',
        ];
        const sel = selectors.find(s => $(s).length > 0) || 'article';

        $(sel).slice(0, 6).each((_, el) => {
          const title = $(el).find('h2, h3, .entry-title, .post-title').first().text().trim();
          const link = $(el).find('a').first().attr('href') || 'https://interco.cfdt.fr/actualites/';
          const img = $(el).find('img').first().attr('src') || null;
          const excerpt = $(el).find('p, .excerpt, .entry-summary').first().text().trim().substring(0, 120);
          const cat = $(el).find('.cat, .category, .tag').first().text().trim() || 'Actualité';
          if (title) {
            items.push({ title, link, pubDate: new Date().toISOString(), image: img, category: cat, categoryColor: 'bg-primary', excerpt });
          }
        });

        if (items.length > 0) {
          articlesCache = { data: items, timestamp: now };
          console.log(`✅ ${items.length} articles scraping HTML`);
          return res.status(200).json({ items, source: 'scraping' });
        }
      }
    } catch (e) {
      console.warn('⚠️  Scraping HTML échoué:', e.message);
    }

    // ── Fallback : articles statiques ─────────────────────────────────
    console.log('⚠️  Utilisation des articles de secours');
    res.status(200).json({ items: FALLBACK_ARTICLES, source: 'fallback' });

  } catch (error) {
    console.error('💥 Erreur articles:', error);
    res.status(200).json({ items: FALLBACK_ARTICLES, source: 'fallback' });
  }
});

// ── GET /api/naudrh  (flux RSS naudrh.com) ──────────────────────────
app.get('/api/naudrh', async (req, res) => {
  try {
    const now = Date.now();
    if (naudrhCache.data && now - naudrhCache.timestamp < NAUDRH_TTL) {
      return res.status(200).json({ items: naudrhCache.data, source: 'cache' });
    }

    const fetch = (await import('node-fetch')).default;
    const { default: xml2js } = await import('xml2js');
    const parser = new xml2js.Parser();

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 12000);
    const response = await fetch('https://www.naudrh.com/rss', {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: ctrl.signal,
    });
    clearTimeout(timer);

    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const xml = await response.text();
    const json = await parser.parseStringPromise(xml);

    const PLACEHOLDER_IMAGES = [
      'https://images.unsplash.com/photo-1554774853-6a56f62c6451?w=400&auto=format&fit=crop&q=60',
      'https://images.unsplash.com/photo-1521791136064-7986c2920216?w=400&auto=format&fit=crop&q=60',
      'https://images.unsplash.com/photo-1497366216548-37526070297c?w=400&auto=format&fit=crop&q=60',
      'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?w=400&auto=format&fit=crop&q=60',
      'https://images.unsplash.com/photo-1542744173-05336fcc7ad4?w=400&auto=format&fit=crop&q=60',
      'https://images.unsplash.com/photo-1529688499929-f2d65f5de5ef?w=400&auto=format&fit=crop&q=60',
    ];

    const rawItems = json.rss?.channel?.[0]?.item || [];
    const items = rawItems.slice(0, 10).map((item, i) => {
      const title = (item.title?.[0] || 'Sans titre').replace(/<!\[CDATA\[(.*?)\]\]>/s, '$1').trim();
      const link = (item.link?.[0] || 'https://www.naudrh.com').replace(/<!\[CDATA\[(.*?)\]\]>/s, '$1').trim();
      const pubDate = item.pubDate?.[0] || new Date().toISOString();
      const rawDesc = (item.description?.[0] || '').replace(/<!\[CDATA\[(.*?)\]\]>/s, '$1');
      const excerpt = rawDesc.replace(/<[^>]*>/g, '').trim().substring(0, 120);

      return {
        title,
        link,
        pubDate,
        image: PLACEHOLDER_IMAGES[i % PLACEHOLDER_IMAGES.length],
        category: 'RH FPT',
        categoryColor: 'bg-blue-600',
        excerpt,
      };
    });

    naudrhCache = { data: items, timestamp: now };
    console.log(`✅ ${items.length} articles naudrh.com`);
    res.status(200).json({ items, source: 'naudrh' });

  } catch (error) {
    console.error('💥 Erreur naudrh:', error);
    res.status(500).json({ error: 'Erreur naudrh', details: error.message });
  }
});

// ── Fallback: serve index.html for unknown routes ────────────────────
app.use((req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`🚀  CFDT App → http://localhost:${PORT}`);
});
