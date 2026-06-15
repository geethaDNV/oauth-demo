# Testing the API Server with Postman

This guide shows you how to test all API endpoints using Postman, including how to obtain and use OAuth tokens.

## Prerequisites

Ensure you have:
- ✅ Auth server running on `http://localhost:3001`
- ✅ API server running on `http://localhost:3000`
- ✅ PostgreSQL database running with seeded data
- ✅ Postman installed
- ✅ Test user exists (username: `testuser`, password: `Password123!`)

## Postman Setup

1. Open Postman
2. Create a new Collection called "OAuth Demo API"
3. Go to Settings (⚙️) → General
4. **Enable** "Automatically follow redirects"
5. Ensure cookie jar is enabled for localhost

## Understanding the OAuth Flow

This app uses OAuth 2.0 with PKCE (Proof Key for Code Exchange). Tokens are stored in **HttpOnly cookies** for security, so you won't see them in response bodies - they're automatically sent with each request.

## Getting Your Access Token

Since the full OAuth flow requires browser interaction, you have two options:

### Option A: Extract Tokens from Browser (Recommended)

1. **Complete the OAuth flow in your browser:**
   - Open your Angular app (usually `http://localhost:4200`)
   - Click "Login" and complete the authentication
   - After successful login, you'll be redirected back to the app

2. **Extract cookies from browser:**
   - Open Developer Tools (F12)
   - Go to **Application** tab (Chrome) or **Storage** tab (Firefox)
   - Navigate to **Cookies** → `http://localhost:3000`
   - Find these cookies:
     - `access_token`
     - `refresh_token`
   - Copy their **Value** (the long string)

3. **Add cookies to Postman:**
   - In Postman, click **Cookies** (below the URL bar)
   - Select **Manage Cookies**
   - Add a new cookie for domain: `localhost:3000`
   - Add the following cookies:
     ```
     access_token=<paste-the-value-you-copied>
     refresh_token=<paste-the-value-you-copied>
     ```
   - Each cookie should have:
     - **Domain**: `localhost`
     - **Path**: `/` (for access_token) or `/auth/refresh` (for refresh_token)
     - **HttpOnly**: checked
     - **Secure**: unchecked (since we're on localhost)

### Option B: Manual Token Flow (Advanced)

If you want to test the OAuth flow directly in Postman, you'll need to:

1. Start the authorization flow (requires client app)
2. Complete login
3. Exchange authorization code for tokens

This is complex in Postman because it requires handling redirects and browser interaction. **Option A is much easier.**

## Testing Endpoints

### 1. Health Check (Public - No Auth Required)

This endpoint doesn't require authentication.

**Request:**
- **Method**: `GET`
- **URL**: `http://localhost:3000/api/health`
- **Headers**: None
- **Body**: None

**Expected Response (200 OK):**
```json
{
  "status": "ok",
  "timestamp": "2026-06-15T10:30:00.000Z",
  "service": "api-server"
}
```

---

### 2. Get Current User (Protected)

Get information about the authenticated user.

**Request:**
- **Method**: `GET`
- **URL**: `http://localhost:3000/auth/me`
- **Headers**: None (cookies automatically sent)
- **Body**: None
- **Cookies**: Ensure `access_token` is set (see setup above)

**Expected Response (200 OK):**
```json
{
  "user": {
    "id": "clxxx...",
    "username": "testuser",
    "email": "test@dnv.com"
  }
}
```

**Error Response (401 Unauthorized) - No token:**
```json
{
  "error": "No access token provided",
  "errorCode": "unauthorized"
}
```

**Error Response (401 Unauthorized) - Invalid/expired token:**
```json
{
  "error": "Invalid or expired access token",
  "errorCode": "unauthorized"
}
```

**Troubleshooting:**
- If you get 401, verify the `access_token` cookie is present in Postman's cookie manager
- Check that the cookie domain matches `localhost` (not `localhost:3000`)
- Ensure the token hasn't expired (tokens expire after 15 minutes by default)

---

### 3. Get All Resources (Protected)

Retrieve all resources for the authenticated user.

**Request:**
- **Method**: `GET`
- **URL**: `http://localhost:3000/api/resources`
- **Headers**: None
- **Body**: None
- **Cookies**: `access_token` required

**Expected Response (200 OK):**
```json
{
  "resources": [
    {
      "id": "1",
      "name": "Project Alpha",
      "description": "First sample project for testing OAuth flow",
      "createdBy": "testuser",
      "createdAt": "2026-01-01T00:00:00.000Z"
    },
    {
      "id": "2",
      "name": "Project Beta",
      "description": "Second sample project with advanced features",
      "createdBy": "testuser",
      "createdAt": "2026-02-15T00:00:00.000Z"
    },
    {
      "id": "3",
      "name": "Project Gamma",
      "description": "Third sample project for production testing",
      "createdBy": "testuser",
      "createdAt": "2026-03-20T00:00:00.000Z"
    }
  ],
  "total": 3,
  "user": "testuser"
}
```

---

### 4. Get Single Resource (Protected)

Retrieve a specific resource by ID.

**Request:**
- **Method**: `GET`
- **URL**: `http://localhost:3000/api/resources/1`
- **Headers**: None
- **Body**: None
- **Cookies**: `access_token` required

**Expected Response (200 OK):**
```json
{
  "resource": {
    "id": "1",
    "name": "Project Alpha",
    "description": "First sample project for testing OAuth flow",
    "createdBy": "testuser",
    "createdAt": "2026-01-01T00:00:00.000Z"
  }
}
```

**Error Response (404 Not Found):**
```json
{
  "error": "Resource not found",
  "errorCode": "not_found"
}
```

Try different IDs: `1`, `2`, `3` (valid) or `999` (not found)

---

### 5. Refresh Access Token (Protected)

When your access token expires, use the refresh token to get a new one.

**Request:**
- **Method**: `POST`
- **URL**: `http://localhost:3001/token`
- **Headers**: 
  - `Content-Type: application/json`
- **Body** (raw JSON):
```json
{
  "grant_type": "refresh_token",
  "client_id": "angular-client"
}
```
- **Cookies**: `refresh_token` required

**Expected Response (200 OK):**
```json
{
  "success": true,
  "expiresIn": 900
}
```

**Note:** New tokens are set in cookies automatically. You won't see them in the response body.

**Error Response (401 Unauthorized):**
```json
{
  "error": "Invalid or expired refresh token",
  "errorCode": "invalid_grant"
}
```

---

## Quick Testing Checklist

Use this checklist to verify everything works:

- [ ] Health check returns 200 OK
- [ ] `/auth/me` returns user info (not 401)
- [ ] `/api/resources` returns list of 3 projects
- [ ] `/api/resources/1` returns Project Alpha
- [ ] `/api/resources/2` returns Project Beta
- [ ] `/api/resources/3` returns Project Gamma
- [ ] `/api/resources/999` returns 404
- [ ] Token refresh works and updates cookies

---

## Common Issues & Solutions

### Issue: All protected endpoints return 401

**Solution:**
1. Check cookies are set in Postman (click Cookies below URL bar)
2. Verify `access_token` cookie exists for `localhost`
3. Try getting a fresh token from the browser
4. Make sure cookie domain is `localhost` (not `localhost:3000`)

### Issue: Cookies not being sent with requests

**Solution:**
1. In Postman Settings → General, ensure cookie jar is enabled
2. Manually add cookies via Cookies → Manage Cookies
3. Verify the cookie domain matches the request domain

### Issue: Token expired

**Solution:**
- Access tokens expire after 15 minutes
- Use the refresh token endpoint to get a new access token
- Or re-authenticate through the browser and extract new cookies

### Issue: "Cannot read property 'username' of undefined"

**Solution:**
- This means the token validation failed
- Token might be malformed or from a different environment
- Get fresh tokens from your running auth server

---

## Postman Collection Import (Optional)

You can create a Postman collection with all these requests:

1. In Postman, create a new Collection: "OAuth Demo API"
2. Add a Collection variable:
   - `baseUrl`: `http://localhost:3000`
   - `authUrl`: `http://localhost:3001`
3. Add all the requests above
4. Set cookies once at the collection level

This way you can quickly test all endpoints with one click!

---

## Next Steps

- Review [03_TOKEN_VALIDATION.md](./03_TOKEN_VALIDATION.md) to understand how tokens are validated
- Check [04_SECURITY.md](./04_SECURITY.md) for security best practices
- See [05_TROUBLESHOOTING.md](./05_TROUBLESHOOTING.md) if you encounter issues
```powershell
Invoke-RestMethod -Uri "http://localhost:3000/api/resources/1" -Method Delete -WebSession $session
```

**Success Response**e": "Resource with id 999 not found",
  "statusCode": 404
}
```

### 5. Create Resource (Protected)

```bash
# Create a new resource
curl -b cookies.txt \
**Postman:**
- Method: `POST`
- URL: `http://localhost:3000/auth/refresh`
- Headers: (none)
- Body: (none)
- Cookies: `refresh_token` must be present (set in cookie manager)

**PowerShell:**
```powershell
Invoke-RestMethod -Uri "http://localhost:3000/auth/refresh" -Method Post -WebSession $session
```

**Success Response**localhost:3000/api/resources

# Success (201):
{
  "resource": {
    "id": "4",
    "name": "Project Delta",
    "description": "A new project created via API",
    "createdBy": "testuser",
    "createdAt": "2026-06-15T10:30:00.000Z"
  },
  "message": "Resource created successfully"
}

# Error - Missing fields (400):
{
  "error": "AppError",
  "message": "Name and description are required",
  "statusCode": 400
}
```

### 6. Delete Resource (Protected)

```bash
# Delete a resource
curl -b cookies.txt \
  -X DELETE \
  http://localhost:3000/api/resources/1

# Success (200):
{
  "success": true,
  "message": "Resource deleted successfully"
}

# Error - Not found (404):
{
**Postman:**
- Method: `POST`
- URL: `http://localhost:3000/auth/logout`
- Headers: (none)
- Body: (none)
- Cookies: `access_token` and `refresh_token` should be present

**PowerShell:**
```powershell
Invoke-RestMethod -Uri "http://localhost:3000/auth/logout" -Method Post -WebSession $session
```

**Success Response**fresh Access Token

```bash
# Refresh the access token using refresh_token cookie
curl -c cookies.txt -b cookies.txt \
  -X POST \
  http://localhost:3000/auth/refresh

# Success (200):
{
  "success": true,
  "expiresIn": 900
}
# 
# New cookies set:
**Postman:**
- Method: `GET`
- URL: `http://localhost:3000/auth/me`
- Cookies: Valid `access_token`
- Check the API server console logs

**PowerShell:**
```powershell
Invoke-RestMethod -Uri "http://localhost:3000/auth/me" -Method Get -WebSession $session -Verbose
```

**Expected in API server logs:**
```
Token validated locallyken provided",
  "statusCode": 401
}

**Postman:**
1. First, logout to add token to revocation cache:
   - Method: `POST`
   - URL: `http://localhost:3000/auth/logout`
   - Send the request

2. Try to use the old token:
   - Method: `GET`
   - URL: `http://localhost:3000/auth/me`
   - Should get 401

**PowerShell:**
```powershell
# Logout
Invoke-RestMethod -Uri "http://localhost:3000/auth/logout" -Method Post -WebSession $session

# Try to access protected endpoint (should fail)
Invoke-RestMethod -Uri "http://localhost:3000/auth/me" -Method Get -WebSession $session
```

**Expected in API server logs:**
```
Token found in revocation cache

```bash
# Logout (revokes tokens and clears cookies)
curl -c cookies.txt -b cookies.txt \
  -X POST \
  http://localhost:3000/auth/logout

# Success (200):
{
  "success": true
}
**Postman:**
- Method: `OPTIONS` (for preflight test)
- URL: `http://localhost:3000/auth/me`
- Headers:
  - `Origin`: `http://localhost:4200`
  - `Access-Control-Request-Method`: `POST`

**PowerShell:**
```powershell
$headers = @{
    "Origin" = "http://localhost:4200"
    "Access-Control-Request-Method" = "POST"
}
Invoke-WebRequest -Uri "http://localhost:3000/auth/me" -Method Options -Headers $headers
```

**Expected Response Headers:**
- `Access-Control-Allow-Origin`: `http://localhost:4200`
- `Access-Control-Allow-Credentials`: `true`

### Blocked Origin

**Postman:**
- Method: `OPTIONS`
- URL: `http://localhost:3000/auth/me`
- Headers:
  - `Origin`: `http://evil.com`
  - `Access-Control-Request-Method`: `POST`

**PowerShell:**
```powershell
$headers = @{
    "Origin" = "http://evil.com"
    "Access-Control-Request-Method" = "POST"
}
Invoke-WebRequest -Uri "http://localhost:3000/auth/me" -Method Options -Headers $headers
```

**Expected in API server logs:**
```
Blocked by CORS
```bash
# Logout to add token to revocation cache
curl -b cookies.txt -X POST \
  http://localhost:3000/auth/logout

# Try to use the same token (if you saved it)
# Should be rejected immediately without introspect call
# Check logs - you should see:
# "Token found in revocation cache"
```
**Postman:**
- Method: `GET`
- URL: `http://localhost:3000/auth/me`
- Cookies: Remove or don't set `access_token`

**PowerShell:**
```powershell
# Create new session without cookies
$newSession = New-Object Microsoft.PowerShell.Commands.WebRequestSession
Invoke-RestMethod -Uri "http://localhost:3000/auth/me" -Method Get -WebSession $newSession
```

**Expected Response** (401):
```jsonspect fallback (when local verification fails), you can:

1. Wait for token to expire (15 minutes)
2. Use a modified/invalid token
3. Restart the API server (clears public key cache)

```bash
# Modify the access_token cookie to make it invalid
curl -b "access_token=invalid.jwt.token" \
  http://localhost:3000/auth/me

# Check logs - you should see:
**Postman:**
1. Logout first:
   - Method: `POST`
   - URL: `http://localhost:3000/auth/logout`

2. Try to access protected endpoint:
   - Method: `GET`
   - URL: `http://localhost:3000/auth/me`

**PowerShell:**
```powershell
# Logout
Invoke-RestMethod -Uri "http://localhost:3000/auth/logout" -Method Post -WebSession $session

# Try to access protected endpoint
Invoke-RestMethod -Uri "http://localhost:3000/auth/me" -Method Get -WebSession $session
```

**Expected Response** (401):
```json
curl -H "Origin: http://localhost:4200" \
  -H "Access-Control-Request-Method: POST" \
  -X OPTIONS \
  http://localhost:3000/auth/me

**Postman:**
- Method: `POST`
- URL: `http://localhost:3000/auth/refresh`
- Cookies: 
  - Go to Cookies → Manage Cookies
  - Set `refresh_token` to an invalid value like `invalid-token`

**PowerShell:**
```powershell
$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$cookie = New-Object System.Net.Cookie
$cookie.Name = "refresh_token"
$cookie.Value = "invalid-token"
$cookie.Domain = "localhost"
$session.Cookies.Add($cookie)

Invoke-RestMethod -Uri "http://localhost:3000/auth/refresh" -Method Post -WebSession $session
```

**Expected Response** (401):
```json
curl -H "Origin: http://evil.com" \
  -H "Access-Control-Request-Method: POST" \
  -X OPTIONS \
  http://localhost:3000/auth/me

# Should be blocked
# Check logs - you should see:
# "Blocked by CORS"
```

## Testing Error Scenarios

### 1. No Access Token

```bash
curl http://localhost:3000/auth/me

# Expected (401):
{
  "error": "AppError",
  "message": "No access token provided",
  "Postman Collection Setup

### Create a Complete Test Collection

1. **Create Collection:**
   - Click "New" → "Collection"
   - Name: "OAuth Demo - API Server"
   - Description: "Complete API test suite"

2. **Add Requests to Collection:**

Create these requests in order:

#### Folder: "Public Endpoints"
- Request: "Health Check"
  - GET `http://localhost:3000/api/health`

#### Folder: "Auth Management"
- Request: "Get Current User"
  - GET `http://localhost:3000/auth/me`
- Request: "Refresh Token"
  - POST `http://localhost:3000/auth/refresh`
- Request: "Logout"
  - POST `http://localhost:3000/auth/logout`

#### Folder: "Resources (CRUD)"
- Request: "List All Resources"
  - GET `http://localhost:3000/api/resources`
- Request: "Get Resource by ID"
  - GET `http://localhost:3000/api/resources/1`
- Request: "Create Resource"
  - POST `http://localhost:3000/api/resources`
  - Body (raw JSON):
    ```json
    {
      "name": "Test Resource",
      "description": "Created from Postman"
    }
    ```
- Request: "Delete Resource"
  - DELETE `http://localhost:3000/api/resources/1`

3. **Set Collection Variables:**
   - Click on the collection → Variables tab
   - Add variable:
     - `baseUrl`: `http://localhost:3000`
   - Update all URLs to use `{{baseUrl}}`

4. **Save Collection:**
   - Click "Save"
   - Optionally export: Collection → ... → Export

### Running Collection Tests

**Run entire collection:**
1. Click collection → "Run"
2. Select all requests
3. Click "Run OAuth Demo - API Server"
4. View results

**Collection Runner will show:**
- Total requests
- Pass/fail status
- Response times
- Response bodies

## PowerShell Automated Testing Script

For Windows users who prefer scripting:

```powershell
# test-api-server.ps1
# Complete test suite for API server

$BaseUrl = "http://localhost:3000"
$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession

Write-Host "🧪 API Server Test Suite" -ForegroundColor Cyan
Write-Host "========================" -ForegroundColor Cyan

# Test 1: Health check
Write-Host "`n✓ Test 1: Health check (public)" -ForegroundColor Green
$response = Invoke-RestMethod -Uri "$BaseUrl/api/health" -Method Get
$response | ConvertTo-Json

# Test 2: Protected endpoint without auth (should fail)
Write-Host "`n✓ Test 2: Protected endpoint without auth (should fail)" -ForegroundColor Green
try {
    Invoke-RestMethod -Uri "$BaseUrl/auth/me" -Method Get -WebSession $session
} catch {
    Write-Host "Expected failure: $_" -ForegroundColor Yellow
}

# Test 3: Get current user (assumes you have cookies set)
Write-Host "`n✓ Test 3: Get current user" -ForegroundColor Green
try {
    $response = Invoke-RestMethod -Uri "$BaseUrl/auth/me" -Method Get -WebSession $session
    $response | ConvertTo-Json
} catch {
    Write-Host "No valid session. Complete OAuth flow first." -ForegroundColor Yellow
}

# Test 4: Get resources
Write-Host "`n✓ Test 4: Get all resources" -ForegroundColor Green
$response = Invoke-RestMethod -Uri "$BaseUrl/api/resources" -Method Get -WebSession $session
$response | ConvertTo-Json

# Test 5: Create resource
Write-Host "`n✓ Test 5: Create resource" -ForegroundColor Green
$body = @{
    name = "Test Project"
    description = "Created by PowerShell script"
} | ConvertTo-Json

$response = Invoke-RestMethod -Uri "$BaseUrl/api/resources" `
    -Method Post `
    -ContentType "application/json" `
    -Body $body `
    -WebSession $session
$response | ConvertTo-Json

# Test 6: Refresh token
Write-Host "`n✓ Test 6: Refresh token" -ForegroundColor Green
try {
    $response = Invoke-RestMethod -Uri "$BaseUrl/auth/refresh" -Method Post -WebSession $session
    $response | ConvertTo-Json
} catch {
    Write-Host "Refresh failed: $_" -ForegroundColor Yellow
}

# Test 7: Logout
Write-Host "`n✓ Test 7: Logout" -ForegroundColor Green
$response = Invoke-RestMethod -Uri "$BaseUrl/auth/logout" -Method Post -WebSession $session
$response | ConvertTo-Json

Write-Host "`n========================" -ForegroundColor Cyan
Write-Host "✅ All tests completed" -ForegroundColor Green
```

**Run the script:**
```powershell
.\test-api-server.ps1t user
echo ""
echo "✓ Test 4: Get current user"
curl -s -b cookies.txt $BASE_URL/auth/me | jq

# Test 5: Get resources
echo ""
echo "✓ Test 5: Get all resources"
curl -s -b cookies.txt $BASE_URL/api/resources | jq

# Test 6: Get single resource
echo ""
echo "✓ Test 6: Get single resource"
curl -s -b cookies.txt $BASE_URL/api/resources/1 | jq

# Test 7: Create resource
echo ""
echo "✓ Test 7: Create resource"
curl -s -b cookies.txt \
  -X POST \
  -H "Content-Type: application/json" \
  -d '{"name":"Test Project","description":"Created by test script"}' \
  $BASE_URL/api/resources | jq

# Test 8: Refresh token
echo ""
echo "✓ Test 8: Refresh token"
curl -s -c $COOKIES -b cookies.txt \
  -X POST \
  $BASE_URL/auth/refresh | jq

# Test 9: Logout
echo ""
echo "✓ Test 9: Logout"
curl -s -c $COOKIES -b cookies.txt \
  -X POST \
  $BASE_URL/auth/logout | jq

# Test 10: Access after logout (should fail)
echo ""
echo "✓ Test 10: Access after logout (should fail)"
curl -s -b $COOKIES $BASE_URL/auth/me | jq || echo "Expected failure"

echo ""
echo "========================"
echo "✅ All tests completed"
```

Make it executable and run:

```bash
chmod +x test-api-server.sh
./test-api-server.sh
```

## Performance Testing

Test the performance difference between local verification and introspect:

```bash
# Install Apache Bench (if not already installed)
# On macOS: brew install httpd
# On Ubuntu: sudo apt-get install apache2-utils

# Test protected endpoint (should use local verification)
ab -n 1000 -c 10 -C "access_token=YOUR_TOKEN_HERE" \
  http://localhost:3000/auth/me

# Compare with auth server introspect endpoint
ab -n 1000 -c 10 \
  -H "Authorization: Bearer your-api-secret" \
  -p token.json \
  http://localhost:3001/introspect
```

## Next Steps

- [Token Validation Details](03_TOKEN_VALIDATION.md) - Deep dive into validation
- [Security Best Practices](04_SECURITY.md) - Security considerations
- [Troubleshooting](05_TROUBLESHOOTING.md) - Common issues
