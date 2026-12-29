import { extract } from '../lib/gemini.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' });
  try {
    const data = await extract(req.body ?? {}, { key: process.env.GEMINI_API_KEY, model: process.env.GEMINI_MODEL || undefined });
    res.status(200).json(data);
  } catch (e) {
    res.status(e.status || 500).json({ error: e.status ? e.message : 'Something went wrong. Try again.' });
  }
}
