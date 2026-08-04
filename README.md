# Secure Cloud Access Control and Authentication System

A full-stack application demonstrating defense-in-depth authentication and access control for cloud environments.

**Features:**
- Strong password policy (12+ chars, breach detection via HIBP k-anonymity + local blocklist)
- Multi-Factor Authentication (TOTP via Google Authenticator / Authy compatible)
- Role-Based Access Control (RBAC): 3 roles, 5 permissions, data-driven permission matrix
- Encrypted, token-based session management (JWT access + opaque refresh tokens with rotation)
- Brute-force & credential-stuffing protection (account lockout + IP rate limiting)
- Hash-chained tamper-evident audit logging
- Password reset with single-use tokens
- Suspicious login alerting (new device/location detection)
- Cloud resources simulation with server-side RBAC enforcement
- Admin dashboard: user management, audit viewer, active sessions, force logout

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Node.js + Express.js |
| Database | MongoDB Atlas (Mongoose ODM) |
| Auth | bcrypt, speakeasy (TOTP), jsonwebtoken |
| Email | Brevo SMTP (Nodemailer) |
| Frontend | React (Vite) + Tailwind CSS |
| Testing | Jest + Supertest (19 tests, 7 suites) |

## Getting Started

### Prerequisites
- Node.js 18+
- MongoDB Atlas connection string

### Installation

1. Clone and enter the project:
```bash
cd secure_cloud_access_control_and_authentication_system
```

2. Set up the backend:
```bash
cd server
cp .env.example .env
# Edit .env with your values (MONGODB_URI, SMTP_USER, SMTP_PASS, etc.)
npm install
npm run seed    # Seeds roles, permissions, demo users, and resources
npm start       # Starts on port 5001
```

3. Set up the frontend:
```bash
cd ../client
npm install
npm run dev     # Starts on port 5173, proxies /api to port 5001
```

### .env Configuration

| Variable | Description |
|----------|------------|
| `MONGODB_URI` | MongoDB Atlas connection string |
| `JWT_ACCESS_SECRET` | Secret for signing access tokens |
| `JWT_REFRESH_SECRET` | Secret for verifying refresh tokens |
| `BREVO_API` | Brevo API key (v3 smtp/email endpoint) |
| `BREVO_EMAIL` | Verified sender email in Brevo dashboard |
| `FRONTEND_BASE` | Base URL used in password-reset / alert links |
| `HIBP_API_URL` | Have I Been Pwned k-anonymity API |

### Demo Accounts (seeded)

| Username | Password | Role |
|----------|---------|------|
| `standard` | `Str0ng#StandardPass!2026` | Standard User (own resources only) |
| `manager` | `Str0ng#ManagerPass!2026` | Manager (own + team resources) |
| `admin` | `Str0ng#AdminPass!2026` | Admin (all resources, user management) |

### Running Tests

```bash
cd server
npm test
```

19 tests across 7 suites covering registration, MFA, login, lockout, RBAC (403 enforcement), session management, password reset, and audit chain integrity.

## Project Structure

```
/project-root
  /client                  # React + Vite + Tailwind frontend
    /src
      /api                 # Axios instance with token refresh interceptor
      /context             # AuthContext (login, logout, token management)
      /pages               # Login, Register, MFAEnroll, Dashboard, AdminDashboard, ResetPassword
  /server                  # Express + Mongoose backend
    /config                # Database, environment config
    /models                # User, Role, Permission, RefreshToken, PasswordResetToken, AuditLog, CloudResource, RateLimit, LoginHistory
    /controllers           # Auth, MFA, Token, Password, Resource, Admin
    /routes                # Route definitions with rate limiting
    /middlewares            # authenticateJWT, requirePermission, rateLimiter, errorHandler
    /services              # passwordService, auditService, rbacService, mfaService, tokenService, emailService, rateLimitService, suspiciousLoginService
    /scripts               # seed.js, verifyAuditChain.js
    /tests                 # Jest + Supertest test suite
    /data                  # top-10000-passwords.txt blocklist
```

## Security Features

- Passwords hashed with bcrypt (cost factor 12)
- JWT access tokens (15 min expiry) + opaque refresh tokens (7 days, httpOnly cookies)
- Refresh token rotation on each use; server-side revocation via DB allow-list
- Account lockout: 5 failed attempts in 10 min → 15 min lock
- IP-based rate limiting on login and password-reset endpoints
- Hash-chained audit log (SHA-256) — any tampering is detectable via `verifyAuditChain()`
- HIBP k-anonymity password check with local blocklist fallback
- Generic error messages to prevent user enumeration
- Permission matrix is data-driven (RBAC roles mapped to granular permissions via DB)
- Express middleware enforces RBAC server-side — not just UI hiding
- CSRF protection via sameSite=strict cookies

## Key Endpoints

| Method | Path | Auth | Permission |
|--------|------|------|-----------|
| POST | `/api/auth/register` | No | — |
| POST | `/api/auth/login` | No | — |
| POST | `/api/auth/refresh` | Cookie | — |
| POST | `/api/auth/logout` | Bearer | — |
| POST | `/api/auth/mfa/enroll` | Bearer | — |
| POST | `/api/auth/mfa/enroll/confirm` | Bearer | — |
| POST | `/api/auth/password-reset/request` | No | — |
| POST | `/api/auth/password-reset/reset` | No | — |
| GET | `/api/resources` | Bearer | resource.read.own |
| GET | `/api/resources/:id` | Bearer | resource.read.own |
| GET | `/api/admin/users` | Bearer | users.manage |
| PATCH | `/api/admin/users/:id` | Bearer | users.manage |
| GET | `/api/admin/audit-logs` | Bearer | audit.view |
| GET | `/api/admin/sessions` | Bearer | users.manage |
| POST | `/api/admin/sessions/force-logout` | Bearer | users.manage |
| GET | `/api/admin/stats` | Bearer | users.manage |
| GET | `/api/admin/audit-chain/verify` | Bearer | audit.view |
| GET | `/health` | No | — |

## OWASP Compliance Checklist

- [x] SQL Injection: Mongoose ORM (parameterized)
- [x] XSS: React escapes output; helmet sets CSP headers
- [x] Broken Authentication: MFA + lockout + rate limiting + password policy
- [x] Sensitive Data Exposure: bcrypt hashing, JWT signed, tokens in httpOnly cookies
- [x] Security Misconfiguration: helmet, CORS configured, cookie flags set
- [x] Insufficient Logging: hash-chained audit log for all auth/access events
- [x] CSRF: sameSite=strict on cookies; token-based auth
- [x] Rate Limiting: IP-based on sensitive endpoints

## License

ISC