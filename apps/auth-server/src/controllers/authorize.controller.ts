import type { Request, Response } from 'express';
import { prisma } from '../utils/db.js';
import { authorizeSchema } from '../validators/oauth.validator.js';
import { HttpError } from '../middleware/errorHandler.js';

export async function authorizeHandler(req: Request, res: Response): Promise<void> {
  // Validate query parameters
  const params = authorizeSchema.parse(req.query);

  // Look up OAuth client
  const client = await prisma.oAuthClient.findUnique({
    where: { clientId: params.client_id },
  });

  if (!client) {
    throw new HttpError(400, 'Invalid client_id', 'invalid_client');
  }

  // Validate redirect URI
  if (!client.allowedRedirectUris.includes(params.redirect_uri)) {
    throw new HttpError(400, 'Invalid redirect_uri for this client', 'invalid_redirect_uri');
  }

  // Store OAuth params in session
  req.session.oauthParams = {
    clientId: params.client_id,
    redirectUri: params.redirect_uri,
    codeChallenge: params.code_challenge,
    state: params.state,
  };

  // Save session before rendering login page
  await new Promise<void>((resolve, reject) => {
    req.session.save((err) => {
      if (err) reject(err);
      else resolve();
    });
  });

  // Render login page
  const errorMessage = req.query.error ? decodeURIComponent(req.query.error as string) : '';
  
  res.send(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Sign In - OAuth Demo</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          min-height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
        }
        .login-container {
          background: white;
          border-radius: 12px;
          box-shadow: 0 10px 40px rgba(0,0,0,0.2);
          padding: 40px;
          width: 100%;
          max-width: 400px;
        }
        h1 {
          color: #333;
          font-size: 24px;
          margin-bottom: 8px;
          text-align: center;
        }
        .subtitle {
          color: #666;
          font-size: 14px;
          text-align: center;
          margin-bottom: 32px;
        }
        .error-message {
          background: #fee;
          color: #c33;
          padding: 12px;
          border-radius: 6px;
          margin-bottom: 20px;
          font-size: 14px;
          border: 1px solid #fcc;
        }
        .form-group {
          margin-bottom: 20px;
        }
        label {
          display: block;
          color: #333;
          font-size: 14px;
          font-weight: 500;
          margin-bottom: 8px;
        }
        input {
          width: 100%;
          padding: 12px 16px;
          font-size: 14px;
          border: 2px solid #e1e4e8;
          border-radius: 6px;
          transition: border-color 0.2s;
        }
        input:focus {
          outline: none;
          border-color: #667eea;
        }
        button {
          width: 100%;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          border: none;
          padding: 14px;
          font-size: 16px;
          font-weight: 600;
          border-radius: 6px;
          cursor: pointer;
          transition: transform 0.2s, box-shadow 0.2s;
        }
        button:hover {
          transform: translateY(-1px);
          box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
        }
        button:active {
          transform: translateY(0);
        }
        .help-text {
          margin-top: 20px;
          text-align: center;
          color: #666;
          font-size: 12px;
        }
      </style>
    </head>
    <body>
      <div class="login-container">
        <h1>Welcome Back</h1>
        <p class="subtitle">Sign in to continue to ${escapeHtml(client.clientName)}</p>
        
        ${errorMessage ? `<div class="error-message" role="alert">${escapeHtml(errorMessage)}</div>` : ''}
        
        <form method="POST" action="/login">
          <div class="form-group">
            <label for="username">Username</label>
            <input 
              type="text" 
              id="username" 
              name="username" 
              required 
              autocomplete="username"
              autofocus
            />
          </div>
          
          <div class="form-group">
            <label for="password">Password</label>
            <input 
              type="password" 
              id="password" 
              name="password" 
              required 
              autocomplete="current-password"
            />
          </div>
          
          <button type="submit">Sign In</button>
        </form>
        
        <p class="help-text">
          Test credentials: username: <strong>testuser</strong>, password: <strong>Password123!</strong>
        </p>
      </div>
    </body>
    </html>
  `);
}

function escapeHtml(unsafe: string): string {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
