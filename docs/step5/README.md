# Step 5: Angular Frontend — Overview

This directory contains comprehensive documentation for the Angular 21 frontend implementation of the OAuth 2.0 PKCE authentication system.

## Documentation Structure

### [01_GETTING_STARTED.md](./01_GETTING_STARTED.md)
Complete guide to the Angular frontend implementation:
- Project structure and file organization
- Key components and services breakdown
- Auth Store (NgRx Signals) architecture
- PKCE flow implementation details
- Session management with dual timers
- Security features overview
- Environment configuration
- User flows and diagrams
- Migration path to enterprise identity providers

**Read this first** to understand the overall architecture.

### [02_TESTING.md](./02_TESTING.md)
Comprehensive testing guide covering:
- Manual testing scenarios for all features
- Login flow testing
- PKCE parameter verification
- Token refresh testing (proactive and reactive)
- Inactivity timeout testing
- Session warning dialog testing
- Browser DevTools inspection
- Timer testing strategies
- Common issues during testing

**Use this** for testing your implementation.

### [03_SECURITY.md](./03_SECURITY.md)
Security best practices and validation:
- PKCE security deep-dive
- State parameter CSRF protection
- httpOnly cookie security
- Session management security
- XSS and CSRF prevention
- Network security (HTTPS, CORS)
- Logging and monitoring best practices
- Production deployment checklist
- Incident response procedures
- Security testing guidance

**Review this** before deploying to production.

### [04_TROUBLESHOOTING.md](./04_TROUBLESHOOTING.md)
Solutions to common problems:
- Login issues and infinite redirects
- Token refresh problems
- Session management bugs
- PKCE verification failures
- Cookie issues
- Browser compatibility problems
- Performance issues
- Debugging checklist
- Log collection guidelines

**Consult this** when encountering issues.

## Quick Links

| Need to... | Go to... |
|------------|----------|
| Understand the architecture | [01_GETTING_STARTED.md](./01_GETTING_STARTED.md) |
| Test the implementation | [02_TESTING.md](./02_TESTING.md) |
| Prepare for production | [03_SECURITY.md](./03_SECURITY.md) |
| Fix a bug | [04_TROUBLESHOOTING.md](./04_TROUBLESHOOTING.md) |

## Implementation Highlights

### 🔐 OAuth 2.0 PKCE Flow
- Client-side PKCE generation using Web Crypto API
- State parameter for CSRF protection
- httpOnly cookies for token storage
- Automatic code exchange on callback

### 🎯 NgRx Signal Store
- Modern reactive state management
- Type-safe state updates
- Minimal boilerplate
- Excellent DevTools integration

### ⏱️ Dual-Timer Session Management
1. **Proactive Refresh Timer**: Refreshes tokens 2 minutes before expiry (only if user active)
2. **Inactivity Timer**: Warns at 28 minutes, auto-logout at 30 minutes

### 🔄 Smart Token Refresh
- **Proactive**: Refresh before expiry if user active
- **Reactive**: Automatic retry on 401 with refresh lock
- **Activity-based**: Skip proactive refresh if inactive

### 🛡️ Security Features
- PKCE prevents authorization code interception
- State parameter prevents CSRF
- httpOnly cookies prevent XSS token theft
- Inactivity timeout prevents session hijacking
- Refresh token rotation prevents replay attacks

## Technology Stack

- **Angular**: 21.x (Standalone Components, Signals)
- **State Management**: NgRx Signals
- **HTTP**: Angular HttpClient with functional interceptors
- **Routing**: Angular Router with functional guards
- **Styling**: SCSS with CSS custom properties
- **TypeScript**: 5.x (Strict Mode)
- **Testing**: Vitest (planned)

## File Organization

```
apps/fe/
├── src/
│   ├── app/
│   │   ├── core/              # Singleton services
│   │   │   ├── auth/          # Authentication logic
│   │   │   └── session/       # Session management
│   │   ├── features/          # Feature modules
│   │   │   ├── auth/          # Auth pages
│   │   │   └── dashboard/     # Protected pages
│   │   └── shared/            # Shared components
│   │       └── components/
│   ├── environments/          # Environment configs
│   └── styles.scss           # Global styles
└── docs/                      # This documentation
```

## Getting Started

1. **Read the architecture**: Start with [01_GETTING_STARTED.md](./01_GETTING_STARTED.md)
2. **Set up your environment**: Configure `environment.ts`
3. **Start the dev server**: `npm run dev`
4. **Test the flows**: Follow [02_TESTING.md](./02_TESTING.md)
5. **Review security**: Check [03_SECURITY.md](./03_SECURITY.md)
6. **Deploy**: Use the production checklist

## Prerequisites

Before using this frontend, ensure:
- Auth server is running (port 3001)
- API server is running (port 3000)
- PostgreSQL database is seeded
- OAuth client registered (`clientId: 'angular-ui'`)

## Development Workflow

```bash
# Install dependencies
npm install

# Start dev server (port 4200)
npm run dev

# Type checking
npm run typecheck

# Build for production
npm run build:prod

# Run tests (when implemented)
npm run test
```

## Migration to Enterprise Identity

This implementation is designed for **easy migration** to enterprise identity providers (Azure AD, Veracity ID, etc.):

**What changes**: Only auth service (`initiateLogin()` and `handleCallback()`)  
**What stays the same**: Everything else — components, store, guards, interceptor, session service, UI

See [01_GETTING_STARTED.md - Migration Section](./01_GETTING_STARTED.md#migration-to-enterprise-identity) for details.

## Support

- For architecture questions: See [01_GETTING_STARTED.md](./01_GETTING_STARTED.md)
- For testing help: See [02_TESTING.md](./02_TESTING.md)
- For security concerns: See [03_SECURITY.md](./03_SECURITY.md)
- For bugs/issues: See [04_TROUBLESHOOTING.md](./04_TROUBLESHOOTING.md)
- For backend integration: See `docs/step3/` and `docs/step4/`

## Related Documentation

- Step 3: Auth Server Implementation (`docs/step3/`)
- Step 4: API Server Implementation (`docs/step4/`)
- Migration Guide (`docs/MIGRATION.md`)
- Original Spec (`docs/oauth-pkce-codegen-prompt.md`)
