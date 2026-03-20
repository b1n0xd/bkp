import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// ─── Security headers ───
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// ─── Serve static files from Vite build output ───
app.use(express.static(path.join(__dirname, 'dist'), {
  // Cache static assets for 1 year (they have hashed filenames)
  maxAge: '1y',
  immutable: true,
}));

// ─── Proxy for Google Places API (protects your API key) ───
app.get('/api/google-reviews', async (req, res) => {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY;
  const placeId = req.query.place_id;

  if (!apiKey) {
    return res.status(500).json({ error: 'API key not configured on server' });
  }

  if (!placeId || typeof placeId !== 'string') {
    return res.status(400).json({ error: 'place_id is required' });
  }

  // Validate placeId format (alphanumeric and underscores/hyphens only)
  if (!/^[a-zA-Z0-9_-]+$/.test(placeId)) {
    return res.status(400).json({ error: 'Invalid place_id format' });
  }

  try {
    const url = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${encodeURIComponent(placeId)}&fields=rating,user_ratings_total,reviews&language=fr&key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(url);
    const data = await response.json();
    res.json(data);
  } catch (error) {
    console.error('Google Places API error:', error);
    res.status(500).json({ error: 'Failed to fetch reviews' });
  }
});

// ─── SPA fallback: send index.html for all non-file routes ───
app.get('/{*splat}', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

// ─── Start server ───
app.listen(PORT, '0.0.0.0', () => {
  console.log(`✅ Server running on port ${PORT}`);
  console.log(`   http://localhost:${PORT}`);
});
