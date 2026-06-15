# Migration Guide: Custom Auth → Azure AD / Veracity ID

This guide explains how to migrate the OAuth server from custom authentication to Azure AD or Veracity ID while keeping the Angular app and API server **completely unchanged**.

## Why This Works

The architecture uses the **Backend-for-Frontend (BFF) pattern**:

```
Angular App
    ↓ (httpOnly cookies)
API Server
    ↓ (token validation)
Auth Server ← THIS is the only layer that changes
    ↓
[Custom DB] OR [Azure AD] OR [Veracity ID]
```

Because tokens are delivered as **httpOnly cookies** with `withCredentials: true`, the frontend never handles tokens directly. Changing the identity provider only requires modifying the auth-server.

## What Stays the Same

✅ **Angular Frontend**
- No code changes
- Same PKCE flow
- Same cookie handling
- Same session management

✅ **API Server**
- No code changes
- Same token validation
- Same introspect logic
- Same cookie parsing

✅ **Database Schema**
- User table can store federated identities
- OAuth flows remain the same
- Token management unchanged

## What Changes (Auth Server Only)

### 1. Environment Configuration

Add to `apps/auth-server/.env`:

```bash
# Identity Provider Selection
IDENTITY_PROVIDER=azure-ad  # or 'veracity' or 'custom'

# Azure AD Configuration
AZURE_AD_TENANT_ID=your-tenant-id
AZURE_AD_CLIENT_ID=your-client-id
AZURE_AD_CLIENT_SECRET=your-client-secret
AZURE_AD_AUTHORITY=https://login.microsoftonline.com/
AZURE_AD_SCOPES=openid profile email

# OR Veracity Configuration
VERACITY_CLIENT_ID=your-veracity-client-id
VERACITY_CLIENT_SECRET=your-veracity-client-secret
VERACITY_AUTHORITY=https://id.veracity.com/
VERACITY_SCOPES=openid profile email
```

### 2. Code Changes in Auth Server

#### Install Additional Dependencies

```bash
cd apps/auth-server
npm install @azure/msal-node axios
```

#### Create Identity Provider Abstraction

**File: `src/lib/identity-provider.ts`**

```typescript
import { ConfidentialClientApplication } from '@azure/msal-node';
import type { AuthorizationUrlRequest, AuthorizationCodeRequest } from '@azure/msal-node';

export interface IIdentityProvider {
  getAuthorizationUrl(params: {
    redirectUri: string;
    state: string;
    codeChallenge: string;
  }): Promise<string>;
  
  exchangeCode(params: {
    code: string;
    redirectUri: string;
    codeVerifier: string;
  }): Promise<{
    accessToken: string;
    idToken: string;
    expiresIn: number;
    userInfo: {
      id: string;
      email: string;
      name: string;
    };
  }>;
  
  validateToken(token: string): Promise<boolean>;
}

// Custom provider (existing implementation)
export class CustomIdentityProvider implements IIdentityProvider {
  async getAuthorizationUrl() { /* existing logic */ }
  async exchangeCode() { /* existing logic */ }
  async validateToken() { /* existing logic */ }
}

// Azure AD provider
export class AzureADIdentityProvider implements IIdentityProvider {
  private msalClient: ConfidentialClientApplication;
  
  constructor() {
    this.msalClient = new ConfidentialClientApplication({
      auth: {
        clientId: process.env.AZURE_AD_CLIENT_ID!,
        authority: `${process.env.AZURE_AD_AUTHORITY}${process.env.AZURE_AD_TENANT_ID}`,
        clientSecret: process.env.AZURE_AD_CLIENT_SECRET!,
      },
    });
  }
  
  async getAuthorizationUrl(params: {
    redirectUri: string;
    state: string;
    codeChallenge: string;
  }): Promise<string> {
    const authCodeUrlParameters: AuthorizationUrlRequest = {
      scopes: process.env.AZURE_AD_SCOPES!.split(' '),
      redirectUri: params.redirectUri,
      state: params.state,
      codeChallenge: params.codeChallenge,
      codeChallengeMethod: 'S256',
    };
    
    return this.msalClient.getAuthCodeUrl(authCodeUrlParameters);
  }
  
  async exchangeCode(params: {
    code: string;
    redirectUri: string;
    codeVerifier: string;
  }) {
    const tokenRequest: AuthorizationCodeRequest = {
      code: params.code,
      scopes: process.env.AZURE_AD_SCOPES!.split(' '),
      redirectUri: params.redirectUri,
      codeVerifier: params.codeVerifier,
    };
    
    const response = await this.msalClient.acquireTokenByCode(tokenRequest);
    
    return {
      accessToken: response.accessToken,
      idToken: response.idToken,
      expiresIn: response.expiresOn.getTime() - Date.now(),
      userInfo: {
        id: response.account.homeAccountId,
        email: response.account.username,
        name: response.account.name || response.account.username,
      },
    };
  }
  
  async validateToken(token: string): Promise<boolean> {
    // Validate with Azure AD's token validation endpoint
    // or use jose to verify signature with JWKS
    return true;
  }
}

// Veracity provider
export class VeracityIdentityProvider implements IIdentityProvider {
  async getAuthorizationUrl(params) {
    // Similar to Azure AD but with Veracity endpoints
  }
  
  async exchangeCode(params) {
    // Exchange code with Veracity token endpoint
  }
  
  async validateToken(token: string): Promise<boolean> {
    // Validate with Veracity
  }
}

// Factory function
export function createIdentityProvider(): IIdentityProvider {
  const provider = process.env.IDENTITY_PROVIDER || 'custom';
  
  switch (provider) {
    case 'azure-ad':
      return new AzureADIdentityProvider();
    case 'veracity':
      return new VeracityIdentityProvider();
    case 'custom':
    default:
      return new CustomIdentityProvider();
  }
}
```

#### Modify `/authorize` Endpoint

**File: `src/routes/authorize.routes.ts`**

```typescript
import { createIdentityProvider } from '../lib/identity-provider.js';

const idp = createIdentityProvider();

router.get('/authorize', async (req, res) => {
  // ... validation logic ...
  
  if (process.env.IDENTITY_PROVIDER === 'custom') {
    // Render login form (existing logic)
    res.send(renderLoginForm());
  } else {
    // Redirect to external provider
    const authUrl = await idp.getAuthorizationUrl({
      redirectUri: validatedRedirectUri,
      state,
      codeChallenge,
    });
    
    res.redirect(authUrl);
  }
});
```

#### Modify `/token` Endpoint

**File: `src/routes/token.routes.ts`**

```typescript
router.post('/token', async (req, res) => {
  if (req.body.grant_type === 'authorization_code') {
    if (process.env.IDENTITY_PROVIDER === 'custom') {
      // Existing custom flow
    } else {
      // Exchange code with external provider
      const tokenResponse = await idp.exchangeCode({
        code: req.body.code,
        redirectUri: req.body.redirect_uri,
        codeVerifier: req.body.code_verifier,
      });
      
      // Get or create user in local database
      let user = await prisma.user.findUnique({
        where: { email: tokenResponse.userInfo.email }
      });
      
      if (!user) {
        user = await prisma.user.create({
          data: {
            username: tokenResponse.userInfo.email.split('@')[0],
            email: tokenResponse.userInfo.email,
            passwordHash: '', // No password for federated users
          },
        });
      }
      
      // Generate YOUR OWN access token (JWT)
      const accessToken = await generateJWT({
        sub: user.id,
        username: user.username,
        email: user.email,
        jti: generateJti(),
      });
      
      // Generate YOUR OWN refresh token
      const refreshToken = generateRefreshToken();
      await storeRefreshToken(refreshToken, user.id);
      
      // Set YOUR cookies (same as before)
      res.cookie('access_token', accessToken, { httpOnly: true, ... });
      res.cookie('refresh_token', refreshToken, { httpOnly: true, ... });
      
      res.json({ success: true, expiresIn: 900 });
    }
  }
  // ... refresh_token grant unchanged ...
});
```

### 3. User Table Modifications (Optional)

Add a field to track identity provider:

```prisma
model User {
  id            String   @id @default(cuid())
  username      String   @unique
  email         String   @unique
  passwordHash  String?  // Nullable for federated users
  provider      String   @default("custom") // 'custom' | 'azure-ad' | 'veracity'
  providerId    String?  // External user ID
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
  
  // ... relations unchanged ...
}
```

## Frontend Configuration Change

The **only** change in the frontend is the environment file:

**Before (Custom Auth):**
```typescript
// apps/fe/src/environments/environment.prod.ts
export const environment = {
  production: true,
  apiUrl: 'https://portal.api.dnv.com',
  authServerUrl: 'https://auth.dnv.com',  // Your custom auth server
};
```

**After (Azure AD via Auth Server):**
```typescript
// Same file, same structure!
export const environment = {
  production: true,
  apiUrl: 'https://portal.api.dnv.com',
  authServerUrl: 'https://auth.dnv.com',  // Still your auth server!
};
```

The auth server URL doesn't change because you're still using your own auth server - it's just proxying to Azure AD instead of checking a local database.

## Migration Checklist

### Pre-Migration
- [ ] Register application in Azure AD / Veracity portal
- [ ] Note down Client ID, Client Secret, Tenant ID
- [ ] Configure redirect URIs in provider portal
- [ ] Test provider credentials with a simple test app

### Auth Server Changes
- [ ] Install `@azure/msal-node` or similar SDK
- [ ] Create identity provider abstraction layer
- [ ] Update `/authorize` endpoint to redirect to provider
- [ ] Update `/token` endpoint to exchange codes with provider
- [ ] Update user creation logic for federated identities
- [ ] Update `.env` with provider credentials
- [ ] Test authentication flow end-to-end

### Optional Database Changes
- [ ] Add `provider` field to User table
- [ ] Add `providerId` field for external IDs
- [ ] Make `passwordHash` nullable
- [ ] Migrate existing users if needed

### Testing
- [ ] Test login flow with Azure AD / Veracity
- [ ] Test token refresh (unchanged)
- [ ] Test logout (unchanged)
- [ ] Test session timeout (unchanged)
- [ ] Test API calls with cookies (unchanged)
- [ ] Verify no frontend changes needed

### Deployment
- [ ] Deploy updated auth-server
- [ ] Verify DNS and SSL certificates
- [ ] Test in staging environment
- [ ] Monitor logs for errors
- [ ] Roll back plan ready

## Rollback Strategy

To roll back to custom authentication:

1. Change `.env`:
   ```bash
   IDENTITY_PROVIDER=custom
   ```

2. Restart auth-server

That's it! Your code supports both modes via configuration.

## Best Practices

### Multi-Provider Support

You can even support **both** custom and federated login:

```typescript
// Let user choose on login page
router.get('/authorize', async (req, res) => {
  const { provider } = req.query; // 'custom' | 'azure-ad' | 'veracity'
  
  if (provider === 'custom') {
    res.send(renderLoginForm());
  } else {
    const idp = createIdentityProvider(provider);
    const authUrl = await idp.getAuthorizationUrl({ ... });
    res.redirect(authUrl);
  }
});
```

### Token Lifetime Alignment

If Azure AD tokens expire faster than your access tokens, consider:
- Shortening your `ACCESS_TOKEN_TTL_SECONDS`
- Implementing a background refresh from Azure AD

### User Linking

Allow users to link multiple identity providers to one account:

```prisma
model UserIdentity {
  id         String @id @default(cuid())
  userId     String
  provider   String  // 'azure-ad' | 'veracity' | 'google'
  providerId String
  
  user User @relation(fields: [userId], references: [id])
  
  @@unique([provider, providerId])
}
```

## Troubleshooting

### Redirect URI Mismatch
**Error:** `AADSTS50011: The reply URL specified in the request does not match`

**Solution:** Ensure redirect URI in Azure AD portal exactly matches the one sent in the request (including trailing slashes).

### Invalid Client Secret
**Error:** `AADSTS7000215: Invalid client secret`

**Solution:** Verify `AZURE_AD_CLIENT_SECRET` in `.env` matches the one in Azure portal. Secrets expire - check validity.

### PKCE Not Supported
**Error:** `AADSTS7000218: PKCE code_challenge parameter required`

**Solution:** Some providers require PKCE. Ensure you're sending `code_challenge` and `code_challenge_method`.

## Production Considerations

- **Secret Rotation:** Azure AD client secrets expire. Set up monitoring and rotation.
- **Token Caching:** Cache provider's JWKS keys to reduce external calls.
- **Rate Limiting:** Identity provider calls count against your quota.
- **Monitoring:** Log provider-specific errors separately for easier debugging.
- **Fallback:** Have a plan if the provider is down (local admin account?).

## Summary

The beauty of this architecture is **zero frontend changes** when migrating identity providers. The auth server acts as a translation layer:

1. Frontend always talks to your auth server
2. Your auth server talks to whichever provider you configure
3. Your auth server always issues the same httpOnly cookies
4. API server never knows the difference

This is the power of the BFF pattern! 🎉
