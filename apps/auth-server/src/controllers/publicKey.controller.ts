import type { Request, Response } from 'express';
import { getPublicKeyPem } from '../utils/jwt.js';

export async function publicKeyHandler(req: Request, res: Response): Promise<void> {
  const publicKey = getPublicKeyPem();
  
  res.status(200).json({
    publicKey,
    algorithm: 'RS256',
  });
}
