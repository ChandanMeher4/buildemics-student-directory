import prisma from '../lib/prisma.js';
import { AUTH_COOKIE_NAME, verifyAuthToken } from '../lib/auth.js';

export async function requireAuth(req, res, next) {
  const token = req.cookies?.[AUTH_COOKIE_NAME];
  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  let payload;
  try {
    payload = verifyAuthToken(token);
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session' });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        isAdmin: true,
        createdAt: true,
        profile: true,
      },
    });

    if (!user) {
      return res.status(401).json({ error: 'Account not found' });
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}
