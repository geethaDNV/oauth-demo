# OAuth Server - Testing Guide

This guide covers testing all OAuth 2.0 endpoints using curl and Postman.

## Test Credentials

The seed script creates:
- **Username:** `testuser`
- **Password:** `Password123!`
- **Client ID:** `angular-ui`
- **Allowed Redirect URIs:** 
  - `http://localhost:4200/auth/callback`
  - `https://portal.dnv.com/auth/callback`

## Prerequisites

- OAuth Server running on `http://localhost:3001`
- `curl` or Postman installed
- `jq` (optional, for JSON formatting)

**Note for PowerShell Users:**
This guide includes both Bash/Linux (`curl`) and PowerShell (`Invoke-WebRequest`) examples. PowerShell uses a `$session` variable to maintain cookies across requests, which is equivalent to the `-b/-c cookies.txt` pattern in curl.

---

## 1. Health Check

**Request:**
```bash
curl http://localhost:3001/health
```

**Expected Response:**
```json
{
  "status": "ok",
  "timestamp": "2026-06-15T10:30:00.000Z"
}
```

---

## 2. Authorization Flow (Full PKCE Flow)

### Step 2.1: Generate PKCE Parameters

**Bash/Linux:**
```bash
# Generate code_verifier (base64url-encoded random 32 bytes)
CODE_VERIFIER=$(openssl rand -base64 32 | tr -d '=' | tr '+/' '-_')
echo "Code Verifier: $CODE_VERIFIER"

# Generate code_challenge (SHA-256 hash of code_verifier, base64url-encoded)
CODE_CHALLENGE=$(echo -n "$CODE_VERIFIER" | openssl dgst -sha256 -binary | openssl base64 | tr -d '=' | tr '+/' '-_')
echo "Code Challenge: $CODE_CHALLENGE"

# Generate state parameter
STATE=$(openssl rand -hex 16)
echo "State: $STATE"
```

**PowerShell (Windows):**
```powershell
# Generate code_verifier (base64url-encoded random 32 bytes)
$rng = [System.Security.Cryptography.RNGCryptoServiceProvider]::new()
$bytes = New-Object byte[] 32
$rng.GetBytes($bytes)
$CODE_VERIFIER = [Convert]::ToBase64String($bytes) -replace '\+','-' -replace '/','_' -replace '='
Write-Host "Code Verifier: $CODE_VERIFIER"

# Generate code_challenge (SHA-256 hash of code_verifier, base64url-encoded)
$sha256 = [System.Security.Cryptography.SHA256]::Create()
$hash = $sha256.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($CODE_VERIFIER))
$CODE_CHALLENGE = [Convert]::ToBase64String($hash) -replace '\+','-' -replace '/','_' -replace '='
Write-Host "Code Challenge: $CODE_CHALLENGE"

# Generate state parameter
$STATE = -join ((1..32 | ForEach-Object { '{0:x}' -f (Get-Random -Maximum 16) }))
Write-Host "State: $STATE"
```

**Example output:**
```
Code Verifier: 5Hf8jK3mN9pQ2rT6vX8zC1dE4gH7iJ0kL3mN5oP8qR9
Code Challenge: 7Kj8mN2pQ5rT8vX1zA4dE6gH9iJ2kL5mN8oP1qR4sU7
State: a3b5c7d9e1f3g5h7i9j1k3l5m7n9o1p3
```

### Step 2.2: Initiate Authorization

**Recommended: Open in browser**

The easiest way is to paste the full URL directly into your browser (replace variables with actual values from Step 2.1):

```
http://localhost:3001/authorize?client_id=angular-ui&redirect_uri=http://localhost:4200/auth/callback&response_type=code&code_challenge=<YOUR_CODE_CHALLENGE>&code_challenge_method=S256&state=<YOUR_STATE>
```

Then:
1. Fill in the login form (username: `testuser`, password: `Password123!`)
2. Submit the form
3. Copy the authorization code from the redirect URL in your browser's address bar

**Alternative: Using curl/PowerShell**

Bash/Linux:
```bash
curl -v "http://localhost:3001/authorize?client_id=angular-ui&redirect_uri=http://localhost:4200/auth/callback&response_type=code&code_challenge=$CODE_CHALLENGE&code_challenge_method=S256&state=$STATE"
```

PowerShell:
```powershell
Invoke-WebRequest "http://localhost:3001/authorize?client_id=angular-ui&redirect_uri=http://localhost:4200/auth/callback&response_type=code&code_challenge=$CODE_CHALLENGE&code_challenge_method=S256&state=$STATE" -UseBasicParsing
```

This returns an HTML login page, but requires manual session cookie extraction for the next step.

### Step 2.3: Extract Authorization Code

After successful login via browser, you'll be redirected to:
```
http://localhost:4200/auth/callback?code=<AUTH_CODE>&state=<STATE>
```

**Copy the code from the URL:**

PowerShell:
```powershell
# Manually paste the code value from the redirect URL
$AUTH_CODE = "<paste-code-here>"
```

Bash/Linux:
```bash
# Manually paste the code value from the redirect URL  
AUTH_CODE=<paste-code-here>
```

### Step 2.4: Exchange Authorization Code for Tokens

**Bash/Linux Request:**
```bash
curl -v -X POST http://localhost:3001/token \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -c cookies.txt \
  --data-urlencode "grant_type=authorization_code" \
  --data-urlencode "code=$AUTH_CODE" \
  --data-urlencode "code_verifier=$CODE_VERIFIER" \
  --data-urlencode "client_id=angular-ui" \
  --data-urlencode "redirect_uri=http://localhost:4200/auth/callback"
```

**PowerShell (Windows) Request:**
```powershell
$tokenResponse = Invoke-WebRequest -Uri "http://localhost:3001/token" `
  -Method POST `
  -ContentType "application/x-www-form-urlencoded" `
  -SessionVariable session `
  -Body @{
    grant_type = "authorization_code"
    code = $AUTH_CODE
    code_verifier = $CODE_VERIFIER
    client_id = "angular-ui"
    redirect_uri = "http://localhost:4200/auth/callback"
  }

# View response
$tokenResponse.Content | ConvertFrom-Json

# Save session for later use (contains cookies)
$global:authSession = $session
```

**Expected Response:**
```json
{
  "success": true,
  "expiresIn": 900
}
```

**Cookies Set:**
- `access_token` - JWT (httpOnly, 15 min expiry, path: `/`)
- `refresh_token` - Opaque token (httpOnly, 7 days expiry, path: `/token` only)

**Note:** The refresh token cookie is restricted to the `/token` path for security. You won't see it in general cookie listings, but it will be automatically sent when calling the `/token` endpoint.

**Examine cookies:**

Bash/Linux:
```bash
cat cookies.txt
```

PowerShell:
```powershell
# View all cookies in the session
$session.Cookies.GetCookies("http://localhost:3001") | Format-Table Name, Value, Expires, Path

# Extract access token (path: /)
$accessToken = ($session.Cookies.GetCookies("http://localhost:3001") | Where-Object {$_.Name -eq "access_token"}).Value
Write-Host "Access Token: $accessToken"

# Extract refresh token (path: /token) - note: may not be visible in GetCookies
# The refresh token is automatically included when you make requests to /token endpoint
$refreshToken = ($session.Cookies.GetCookies("http://localhost:3001/token") | Where-Object {$_.Name -eq "refresh_token"}).Value
if ($refreshToken) {
    Write-Host "Refresh Token: $refreshToken"
} else {
    Write-Host "Refresh Token: (path-restricted to /token, automatically sent on refresh)"
}
```

---

## 3. Token Introspection (API Server Endpoint)

**Bash/Linux Request:**
```bash
# Extract access_token from cookies.txt
ACCESS_TOKEN=$(grep access_token cookies.txt | awk '{print $7}')

curl -X POST http://localhost:3001/introspect \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer your-secure-secret-change-in-production-min-20-chars" \
  -d "{\"token\": \"$ACCESS_TOKEN\"}"
```

**PowerShell (Windows) Request:**
```powershell
# Extract access_token from session cookies
$accessToken = ($session.Cookies.GetCookies("http://localhost:3001") | Where-Object {$_.Name -eq "access_token"}).Value

$introspectResponse = Invoke-RestMethod -Uri "http://localhost:3001/introspect" `
  -Method POST `
  -ContentType "application/json" `
  -Headers @{
    "Authorization" = "Bearer abdcfecd04167a8a5de1dd48d047c941e8a004dd5ade4b55530477016eda3a56"
  } `
  -Body (@{token = $accessToken} | ConvertTo-Json)

# View response
$introspectResponse | ConvertTo-Json
```

**Expected Response (valid token):**
```json
{
  "active": true,
  "sub": "clxxx123456789",
  "username": "testuser",
  "email": "test@dnv.com",
  "exp": 1718451600,
  "jti": "550e8400-e29b-41d4-a716-446655440000"
}
```

**Expected Response (invalid/expired token):**
```json
{
  "active": false
}
```

---

## 4. Token Refresh

**Note:** The refresh token cookie is automatically included in requests to `/token` because it was set with `path: /token`. You don't need to manually extract or pass it.

**Bash/Linux Request:**
```bash
curl -v -X POST http://localhost:3001/token \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -b cookies.txt \
  -c cookies_new.txt \
  --data-urlencode "grant_type=refresh_token" \
  --data-urlencode "client_id=angular-ui"
```

**PowerShell (Windows) Request:**
```powershell
# Use the session from the previous token exchange
$refreshResponse = Invoke-WebRequest -Uri "http://localhost:3001/token" `
  -Method POST `
  -ContentType "application/x-www-form-urlencoded" `
  -WebSession $session `
  -Body @{
    grant_type = "refresh_token"
    client_id = "angular-ui"
  }

# View response
$refreshResponse.Content | ConvertFrom-Json

# Cookies are automatically updated in $session
```

**Expected Response:**
```json
{
  "success": true,
  "expiresIn": 900
}
```

**Result:**
- Old `refresh_token` is revoked in database
- New `refresh_token` issued and set as cookie (path: `/token`)
- New `access_token` issued and set as cookie (path: `/`)
- Both cookies automatically updated in `cookies_new.txt` (curl) or `$session` (PowerShell)

---

## 5. Logout / Token Revocation

**Bash/Linux Request:**
```bash
curl -v -X POST http://localhost:3001/revoke \
  -b cookies.txt \
  -c cookies_revoked.txt
```

**PowerShell (Windows) Request:**
```powershell
# Use the session with existing cookies
$revokeResponse = Invoke-WebRequest -Uri "http://localhost:3001/revoke" `
  -Method POST `
  -WebSession $session

# View response
$revokeResponse.Content | ConvertFrom-Json
```

**Expected Response:**
```json
{
  "success": true
}
```

**Result:**
- Access token JTI added to revoked list in memory
- Refresh token marked as revoked in database (automatically sent via cookie)
- Both cookies cleared (expired)

---

## 6. Error Scenarios

### 6.1: Invalid Client ID

```bash
curl "http://localhost:3001/authorize?client_id=invalid&redirect_uri=http://localhost:4200/auth/callback&response_type=code&code_challenge=$CODE_CHALLENGE&code_challenge_method=S256&state=$STATE"
```

**Expected Response:**
```json
{
  "error": "invalid_client",
  "message": "Invalid client_id",
  "statusCode": 400
}
```

### 6.2: Invalid Redirect URI

```bash
curl "http://localhost:3001/authorize?client_id=angular-ui&redirect_uri=https://evil.com/callback&response_type=code&code_challenge=$CODE_CHALLENGE&code_challenge_method=S256&state=$STATE"
```

**Expected Response:**
```json
{
  "error": "invalid_redirect_uri",
  "message": "Invalid redirect_uri for this client",
  "statusCode": 400
}
```

### 6.3: Wrong PKCE Code Verifier

```bash
curl -X POST http://localhost:3001/token \
  -H "Content-Type: application/x-www-form-urlencoded" \
  --data-urlencode "grant_type=authorization_code" \
  --data-urlencode "code=$AUTH_CODE" \
  --data-urlencode "code_verifier=wrong-verifier-12345" \
  --data-urlencode "client_id=angular-ui" \
  --data-urlencode "redirect_uri=http://localhost:4200/auth/callback"
```

**Expected Response:**
```json
{
  "error": "invalid_grant",
  "message": "Invalid code_verifier",
  "statusCode": 400
}
```

### 6.4: Reusing Authorization Code

```bash
# Try to use the same AUTH_CODE twice
curl -X POST http://localhost:3001/token \
  -H "Content-Type: application/x-www-form-urlencoded" \
  --data-urlencode "grant_type=authorization_code" \
  --data-urlencode "code=$AUTH_CODE" \
  --data-urlencode "code_verifier=$CODE_VERIFIER" \
  --data-urlencode "client_id=angular-ui" \
  --data-urlencode "redirect_uri=http://localhost:4200/auth/callback"
```

**Expected Response:**
```json
{
  "error": "invalid_grant",
  "message": "Authorization code already used",
  "statusCode": 400
}
```

### 6.5: Refresh Token Replay Attack

```bash
# Use old refresh token after it's been rotated
curl -X POST http://localhost:3001/token \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -b cookies.txt \
  --data-urlencode "grant_type=refresh_token" \
  --data-urlencode "client_id=angular-ui"
```

**Expected Response:**
```json
{
  "error": "invalid_grant",
  "message": "Refresh token replay detected - all tokens revoked",
  "statusCode": 401
}
```

### 6.6: Rate Limiting

```bash
# Try logging in 6 times in 15 minutes (limit is 5)
for i in {1..6}; do
  curl -X POST http://localhost:3001/login \
    -H "Content-Type: application/x-www-form-urlencoded" \
    --data-urlencode "username=testuser" \
    --data-urlencode "password=wrong"
done
```

**Expected Response (6th attempt):**
```json
{
  "error": "too_many_requests",
  "message": "Too many login attempts from this IP, please try again after 15 minutes"
}
```

---

## 7. JWT Token Inspection

To decode and inspect a JWT access token:

**Bash/Linux:**
```bash
# Extract JWT from cookies
ACCESS_TOKEN=$(grep access_token cookies.txt | awk '{print $7}')

# Decode JWT (requires jq)
echo $ACCESS_TOKEN | cut -d. -f2 | base64 -d 2>/dev/null | jq
```

**PowerShell (Windows):**
```powershell
# Extract JWT from session cookies
$accessToken = ($session.Cookies.GetCookies("http://localhost:3001") | Where-Object {$_.Name -eq "access_token"}).Value

# Decode JWT payload (middle part between the two dots)
$parts = $accessToken.Split('.')
$payload = $parts[1]

# Add padding if needed
while ($payload.Length % 4 -ne 0) {
    $payload += '='
}

# Decode from base64url to base64
$payload = $payload.Replace('-', '+').Replace('_', '/')

# Decode and display
$decoded = [System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String($payload))
$decoded | ConvertFrom-Json | ConvertTo-Json
```

**Expected Payload:**
```json
{
  "sub": "clxxx123456789",
  "username": "testuser",
  "email": "test@dnv.com",
  "jti": "550e8400-e29b-41d4-a716-446655440000",
  "iat": 1718450700,
  "exp": 1718451600
}
```

---

## 8. Postman Collection

Import this collection into Postman for easier testing:

### Collection Variables:
- `base_url`: `http://localhost:3001`
- `client_id`: `angular-ui`
- `redirect_uri`: `http://localhost:4200/auth/callback`
- `api_server_secret`: `your-secure-secret-change-in-production-min-20-chars`

### Requests:

1. **Health Check**
   - GET `{{base_url}}/health`

2. **Get Public Key**
   - GET `{{base_url}}/public-key`

3. **Authorize** (manual in browser)
   - GET `{{base_url}}/authorize?client_id={{client_id}}&redirect_uri={{redirect_uri}}&response_type=code&code_challenge={{code_challenge}}&code_challenge_method=S256&state={{state}}`

4. **Exchange Code**
   - POST `{{base_url}}/token`
   - Body (x-www-form-urlencoded):
     - `grant_type`: `authorization_code`
     - `code`: `{{auth_code}}`
     - `code_verifier`: `{{code_verifier}}`
     - `client_id`: `{{client_id}}`
     - `redirect_uri`: `{{redirect_uri}}`

5. **Introspect Token**
   - POST `{{base_url}}/introspect`
   - Headers: `Authorization: Bearer {{api_server_secret}}`
   - Body (JSON): `{"token": "{{access_token}}"}`

6. **Refresh Token**
   - POST `{{base_url}}/token`
   - Body (x-www-form-urlencoded):
     - `grant_type`: `refresh_token`
     - `client_id`: `{{client_id}}`

7. **Revoke / Logout**
   - POST `{{base_url}}/revoke`

---

## Next Steps

Proceed to [03_DATABASE.md](./03_DATABASE.md) to learn about database management and inspection.
