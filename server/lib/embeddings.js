import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import prisma from './prisma.js';

const EMBEDDING_DIMENSIONS = 768;
const QUERY_CACHE_MAX = 200;
const QUERY_CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_EMBEDDING_TEXT_CHARS = 2000;

const queryCache = new Map();

function getCachedQueryEmbedding(key) {
  if (!queryCache.has(key)) return null;
  const entry = queryCache.get(key);
  if (Date.now() - entry.ts > QUERY_CACHE_TTL_MS) {
    queryCache.delete(key);
    return null;
  }
  queryCache.delete(key);
  queryCache.set(key, entry);
  return entry.vector;
}

function setCachedQueryEmbedding(key, vector) {
  if (queryCache.has(key)) {
    queryCache.delete(key);
  } else if (queryCache.size >= QUERY_CACHE_MAX) {
    const oldestKey = queryCache.keys().next().value;
    queryCache.delete(oldestKey);
  }
  queryCache.set(key, { vector, ts: Date.now() });
}

export function normalizeVector(vec) {
  if (!Array.isArray(vec) || vec.length === 0) return [];
  let sumSq = 0;
  for (let i = 0; i < vec.length; i++) {
    sumSq += vec[i] * vec[i];
  }
  const norm = Math.sqrt(sumSq);
  if (norm === 0) return [];
  return vec.map((v) => v / norm);
}

export function cosine(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length === 0 || a.length !== b.length) {
    return 0;
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

export function buildEmbeddingText(profile) {
  if (!profile) return '';

  const projects = Array.isArray(profile.projects) ? profile.projects : [];
  const projectParts = projects
    .map((p) => [p?.title, p?.description].filter(Boolean).join(': '))
    .filter(Boolean);

  const parts = [
    profile.name,
    profile.headline,
    profile.bio,
    profile.grade ? `Grade: ${profile.grade}` : '',
    !profile.hideSchool && profile.school ? `School: ${profile.school}` : '',
    Array.isArray(profile.skills) && profile.skills.length
      ? `Skills: ${profile.skills.join(', ')}`
      : '',
    Array.isArray(profile.subjects) && profile.subjects.length
      ? `Subjects: ${profile.subjects.join(', ')}`
      : '',
    projectParts.length ? `Projects: ${projectParts.join(' | ')}` : '',
  ]
    .map((s) => (typeof s === 'string' ? s.trim() : ''))
    .filter(Boolean);

  return parts.join('\n').slice(0, MAX_EMBEDDING_TEXT_CHARS);
}

export function hashEmbeddingText(text) {
  return crypto.createHash('sha1').update(text || '').digest('hex');
}

export async function embedText(text, taskType = 'RETRIEVAL_DOCUMENT') {
  const clean = String(text || '').trim();
  if (!clean) {
    throw new Error('Cannot embed empty text');
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured');
  }

  const model = process.env.GEMINI_EMBEDDING_MODEL || 'gemini-embedding-001';

  if (taskType === 'RETRIEVAL_QUERY') {
    const cacheKey = `${model}:${clean.toLowerCase()}`;
    const cached = getCachedQueryEmbedding(cacheKey);
    if (cached) return cached;

    const ai = new GoogleGenAI({ apiKey });
    const res = await ai.models.embedContent({
      model,
      contents: clean,
      config: { taskType, outputDimensionality: EMBEDDING_DIMENSIONS },
    });
    const normalized = normalizeVector(res?.embeddings?.[0]?.values);
    if (normalized.length === 0) {
      throw new Error('Empty embedding vector returned');
    }
    setCachedQueryEmbedding(cacheKey, normalized);
    return normalized;
  }

  const ai = new GoogleGenAI({ apiKey });
  const res = await ai.models.embedContent({
    model,
    contents: clean,
    config: { taskType, outputDimensionality: EMBEDDING_DIMENSIONS },
  });
  const normalized = normalizeVector(res?.embeddings?.[0]?.values);
  if (normalized.length === 0) {
    throw new Error('Empty embedding vector returned');
  }
  return normalized;
}

export async function refreshProfileEmbedding(profileId) {
  try {
    const profile = await prisma.profile.findUnique({
      where: { id: profileId },
      select: {
        id: true,
        name: true,
        headline: true,
        bio: true,
        skills: true,
        subjects: true,
        projects: true,
        grade: true,
        school: true,
        hideSchool: true,
        embedding: true,
        embeddingHash: true,
      },
    });

    if (!profile) return false;

    const text = buildEmbeddingText(profile);
    if (!text) return false;

    const hash = hashEmbeddingText(text);
    if (hash === profile.embeddingHash && Array.isArray(profile.embedding) && profile.embedding.length > 0) {
      return false;
    }

    const embedding = await embedText(text, 'RETRIEVAL_DOCUMENT');
    await prisma.profile.update({
      where: { id: profileId },
      data: {
        embedding,
        embeddingHash: hash,
      },
    });
    return true;
  } catch (err) {
    console.error('[embeddings] refresh failed', {
      profileId,
      status: err?.status || err?.code || 'error',
    });
    return false;
  }
}
