import { Router } from 'express';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import { requireAuth } from '../middleware/requireAuth.js';
import { ExtractionError, extractProfileDraft } from '../lib/extract.js';

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_PROJECTS_TEXT = 6000;

const router = Router();
router.use(requireAuth);

const extractLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  keyGenerator: (req) => req.user?.id || req.ip,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Rate limit reached: max 10 resume extractions per hour.' },
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype !== 'application/pdf') {
      cb(new ExtractionError(400, "We couldn't read that file. Try another PDF or paste your projects instead"));
      return;
    }
    cb(null, true);
  },
});

function handleUpload(req, res, next) {
  upload.single('resume')(req, res, (err) => {
    if (!err) return next();
    if (err instanceof ExtractionError) {
      return res.status(err.status).json({ error: err.message });
    }
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'Resume PDF must be 5 MB or smaller.' });
    }
    return res.status(400).json({ error: "We couldn't read that file. Try another PDF or paste your projects instead" });
  });
}

function isPdfBuffer(buffer) {
  return Buffer.isBuffer(buffer) && buffer.length >= 4 && buffer.subarray(0, 4).toString('latin1') === '%PDF';
}

router.post('/', extractLimiter, handleUpload, async (req, res) => {
  const startedAt = Date.now();
  const file = req.file || null;
  const rawProjects = typeof req.body?.projectsText === 'string' ? req.body.projectsText.trim() : '';

  if (file && !isPdfBuffer(file.buffer)) {
    return res.status(400).json({
      error: "We couldn't read that file. Try another PDF or paste your projects instead",
    });
  }

  if (rawProjects.length > MAX_PROJECTS_TEXT) {
    return res.status(400).json({
      error: `Project descriptions must be ${MAX_PROJECTS_TEXT} characters or fewer.`,
    });
  }

  if (!file && !rawProjects) {
    return res.status(400).json({
      error: 'Please upload a PDF resume or paste your project descriptions.',
    });
  }

  try {
    const result = await extractProfileDraft({
      pdfBuffer: file ? file.buffer : null,
      projectsText: rawProjects,
    });

    console.info('[extract]', {
      userId: req.user.id,
      fileBytes: file ? file.size : 0,
      projectsChars: rawProjects.length,
      mode: result.mode,
      durationMs: Date.now() - startedAt,
    });

    const payload = { draft: result.draft };
    if (result.warning) {
      payload.warning = result.warning;
    }
    return res.json(payload);
  } catch (err) {
    const status = err instanceof ExtractionError ? err.status : 500;
    const message =
      err instanceof ExtractionError
        ? err.message
        : 'AI extraction failed. Please try again.';

    console.info('[extract:error]', {
      userId: req.user.id,
      fileBytes: file ? file.size : 0,
      projectsChars: rawProjects.length,
      status,
      durationMs: Date.now() - startedAt,
    });

    return res.status(status).json({ error: message });
  }
});

export default router;
