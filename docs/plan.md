# Full-Stack Development Requirements – Production-Ready Platform

Extend the existing Daily Thai E-Newspaper project into a complete, production-ready full-stack digital newspaper platform.

This is not just a frontend prototype. The system must include a functional backend, database integration, authentication, an editorial content management system (CMS), and an administrative dashboard.

The platform must support both public readers and internal editorial teams.

## 1. Application Architecture

Separate the application into two main systems:

### A. Public Newspaper Website

Accessible to general visitors.

Features:
- Homepage featuring today's newspaper edition.
- Interactive newspaper front-page viewer.
- Clickable news hotspots.
- Split-screen newspaper and article reader.
- Historical newspaper archive.
- Article detail pages.
- News categories and search.
- Bookmark and sharing functionality.
- Responsive reading experience.

### B. Admin Dashboard & Editorial CMS

A protected administrative application for managing newspaper content.

Features:
- Admin dashboard.
- News creation and editing.
- Newspaper edition management.
- Front-page layout editor.
- Media library.
- Editorial approval workflow.
- User and role management.
- Analytics and reporting.
- System configuration.

## 2. Technology Stack

### Frontend
- React 19
- TypeScript
- Vite
- Tailwind CSS 4
- Responsive CSS Layout

### Backend
- Rust
- Axum
- REST API
- Mongoose

### Database & Infrastructure
- MongoDB
- Redis
- BullMQ for background jobs
- Docker and Docker Compose
- Nginx
- HTTPS

### Authentication & Security
- JWT Authentication
- Refresh Token
- Role-Based Access Control (RBAC)
- Password hashing
- Request validation
- Rate limiting

Maintain a clear separation between frontend and backend.

Recommended project structure:

```text
daily-thai-newspaper/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── layouts/
│   │   ├── features/
│   │   │   ├── newspaper/
│   │   │   ├── articles/
│   │   │   ├── archive/
│   │   │   ├── editor/
│   │   │   └── admin/
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── types/
│   │   └── App.tsx
│   └── package.json
│
├── backend/
│   ├── src/
│   │   ├── auth/
│   │   ├── users/
│   │   ├── articles/
│   │   ├── categories/
│   │   ├── editions/
│   │   ├── newspaper-pages/
│   │   ├── hotspots/
│   │   ├── media/
│   │   ├── bookmarks/
│   │   ├── analytics/
│   │   ├── notifications/
│   │   ├── common/
│   │   ├── config/
│   │   ├── app.module.ts
│   │   └── main.ts
│   └── package.json
│
├── docker-compose.yml
├── .env.example
└── README.md
```

Adapt this structure to the existing repository when appropriate. Do not blindly recreate existing files or modules.

## 3. Admin Dashboard

Create a dedicated admin interface with a professional editorial CMS design.

### Dashboard Overview

Display:
- Total articles.
- Published articles.
- Draft articles.
- Articles awaiting approval.
- Total newspaper editions.
- Total readers and page views.
- Recently published articles.
- Most-read articles.

### News Management

Provide a complete CRUD interface.

Required operations:
- Create a new article.
- View all articles.
- Edit existing articles.
- Delete articles with appropriate confirmation.
- Save articles as drafts.
- Preview articles before publishing.
- Publish articles.
- Schedule publication.
- Unpublish articles.

Article fields:

```typescript
interface Article {
  id: string;
  title: string;
  slug: string;
  subtitle: string;
  summary: string;
  content: string;
  featuredImage: string;
  categoryId: string;
  authorId: string;
  status: 'draft' | 'pending' | 'published' | 'scheduled' | 'archived';
  publishedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}
```

Use a rich-text editor that supports:
- Headings.
- Paragraphs.
- Bold and italic text.
- Lists.
- Blockquotes.
- Images.
- Links.
- Embedded media.

The editor should provide an intuitive writing experience for editorial teams.

### Newspaper Edition Management

Build an Edition Management module.

Required features:
- Create a new newspaper edition.
- Set the publication date.
- Add a front-page newspaper image.
- Manage multiple newspaper pages.
- Add articles to an edition.
- Arrange article positions.
- Define interactive hotspots.
- Connect each hotspot to an article ID.
- Preview the complete newspaper edition.
- Publish or archive an edition.

Each edition must maintain its own newspaper pages and article relationships.

### Front-Page Hotspot Editor

Provide a visual editor for defining clickable news areas on newspaper images.

Requirements:
- Display the newspaper page as the editing canvas.
- Allow editors to create rectangular hotspots.
- Allow resizing and repositioning hotspots.
- Link each hotspot to an existing article.
- Store hotspot coordinates as percentages.
- Preview clickable regions before publishing.
- Ensure hotspot positions remain accurate across screen sizes.

Suggested data structure:

```typescript
interface NewsHotspot {
  id: string;
  articleId: string;
  pageId: string;
  x: number;
  y: number;
  width: number;
  height: number;
}
```

All coordinates should use normalized percentage values (0–100).

### Media Library

Implement a media management system.

Features:
- Upload images.
- Preview uploaded files.
- Search media.
- Delete unused media.
- Associate images with articles and newspaper editions.
- Validate file types and file sizes.
- Store media metadata.

Use appropriate file storage rather than storing large image binaries directly inside MongoDB documents.

## 4. Editorial Workflow

Implement a complete publishing workflow:

1. Author creates an article.
2. Article is saved as a draft.
3. Author submits the article for editorial review.
4. Editor reviews and approves or rejects the article.
5. Approved articles can be published immediately or scheduled.
6. Published articles become available on the public website.
7. Articles can be updated, unpublished, or archived according to user permissions.

Implement role-based access control.

Supported roles:

- SUPER_ADMIN
- ADMIN
- EDITOR
- AUTHOR
- READER

The backend must enforce permissions for every protected operation.

## 5. Backend API Requirements

Build REST APIs using NestJS.

Suggested endpoints:

### Authentication

```text
POST   /api/auth/register
POST   /api/auth/login
POST   /api/auth/refresh
POST   /api/auth/logout
GET    /api/auth/me
```

### Articles

```text
GET    /api/articles
GET    /api/articles/:id
GET    /api/articles/slug/:slug
POST   /api/articles
PATCH  /api/articles/:id
DELETE /api/articles/:id
POST   /api/articles/:id/submit
POST   /api/articles/:id/approve
POST   /api/articles/:id/publish
POST   /api/articles/:id/unpublish
```

### Categories

```text
GET    /api/categories
POST   /api/categories
PATCH  /api/categories/:id
DELETE /api/categories/:id
```

### Newspaper Editions

```text
GET    /api/editions
GET    /api/editions/current
GET    /api/editions/:id
POST   /api/editions
PATCH  /api/editions/:id
DELETE /api/editions/:id
POST   /api/editions/:id/publish
POST   /api/editions/:id/archive
```

### Newspaper Pages & Hotspots

```text
GET    /api/editions/:id/pages
POST   /api/editions/:id/pages
PATCH  /api/pages/:id
DELETE /api/pages/:id

GET    /api/pages/:id/hotspots
POST   /api/pages/:id/hotspots
PATCH  /api/hotspots/:id
DELETE /api/hotspots/:id
```

### Media

```text
POST   /api/media/upload
GET    /api/media
DELETE /api/media/:id
```

### Admin

```text
GET    /api/admin/dashboard
GET    /api/admin/users
PATCH  /api/admin/users/:id/role
GET    /api/admin/analytics
```

These endpoints are the intended API contract. Adjust implementation details when necessary while maintaining consistent resource relationships and access control.

## 6. Database Design

Use MongoDB with Mongoose.

Create appropriate schemas and relationships for:

- users
- articles
- categories
- editions
- newspaper_pages
- hotspots
- media
- bookmarks
- notifications
- audit_logs

Important requirements:
- Use ObjectId references where appropriate.
- Add indexes for frequently queried fields.
- Enforce unique article slugs.
- Support pagination and filtering.
- Store timestamps.
- Maintain publishing status.
- Prevent unauthorized data modifications.
- Keep edition, page, hotspot, and article relationships consistent.

Avoid duplicating article content inside newspaper edition documents.

## 7. Public Website Integration

Connect the existing newspaper frontend to the actual backend APIs.

Replace all hardcoded article data and mock newspaper editions with database-driven content.

The public website must:
- Load today's published edition from the API.
- Load historical editions dynamically.
- Render newspaper pages from stored edition data.
- Load hotspot positions from the backend.
- Resolve hotspots to the correct published articles.
- Display article details from the API.
- Hide unpublished or unauthorized content.
- Support loading, empty, and error states.

Preserve the existing 50/50 Split View behavior on desktop.

Opening and closing an article must not reset the selected newspaper edition or its scroll position.

## 8. Production Readiness

Prepare the application for real deployment.

Requirements:
- Separate development and production configurations.
- Environment variables for all secrets and connection strings.
- Secure password hashing.
- JWT expiration and refresh token handling.
- API validation and exception handling.
- Rate limiting.
- Secure CORS configuration.
- Logging and audit trails.
- Image upload validation.
- MongoDB indexes.
- Database backup strategy.
- Docker Compose deployment.
- Nginx reverse proxy configuration.
- HTTPS support.
- Production build verification.

Use Redis and BullMQ for background tasks where appropriate, such as scheduled publishing and media processing.

Never hardcode credentials or expose secrets in frontend code.

## 9. Implementation Strategy

Work incrementally and maintainable.

Before making changes:

1. Inspect the existing repository.
2. Understand the current frontend implementation.
3. Identify existing assets and reusable components.
4. Review existing project dependencies.
5. Design the database schemas and API contracts.
6. Identify missing infrastructure and configuration.

Then implement in the following phases:

**Phase 1 – Backend Foundation**
- NestJS setup.
- MongoDB connection.
- Mongoose schemas.
- Authentication.
- Authorization and roles.

**Phase 2 – News Management**
- Article CRUD.
- Categories.
- Rich-text editor integration.
- Media upload.
- Draft and publishing workflow.

**Phase 3 – Newspaper Edition Management**
- Edition CRUD.
- Newspaper page management.
- Hotspot editor.
- Article-to-hotspot relationships.
- Edition publishing.

**Phase 4 – Public Website Integration**
- Connect frontend to backend.
- Dynamic newspaper editions.
- Dynamic article content.
- Interactive hotspots.
- Newspaper archive.

**Phase 5 – Admin Dashboard**
- Dashboard analytics.
- Editorial management.
- User management.
- Media library.
- System settings.

**Phase 6 – Production Deployment**
- Docker Compose.
- Environment configuration.
- Nginx.
- HTTPS.
- Production build.
- Deployment documentation.

## 10. Development Rules

- Do not build a frontend-only prototype.
- Do not use mock data as the final implementation.
- Do not hardcode newspaper editions or articles.
- Do not recreate existing functionality unnecessarily.
- Do not introduce unnecessary dependencies.
- Maintain clear separation between frontend and backend.
- Use reusable components and maintainable architecture.
- Use TypeScript throughout the application.
- Implement real database operations.
- Validate all user input on the backend.
- Enforce authorization on the server.
- Ensure all administrative actions are functional.
- Do not commit changes to Git.
- Recommend Conventional Commit messages when appropriate.
- Document setup instructions and required environment variables.

If a feature requires additional infrastructure or credentials, identify the requirement instead of pretending it is functional.

## Expected Deliverable

Deliver a fully integrated, production-ready digital newspaper platform with:

1. A public newspaper reading website.
2. An interactive newspaper front-page viewer.
3. A 50/50 desktop newspaper and article Split View.
4. A historical newspaper archive.
5. A complete article creation and editing system.
6. A visual newspaper edition and hotspot editor.
7. An administrative dashboard.
8. User authentication and role-based permissions.
9. A functional NestJS backend.
10. MongoDB database integration.
11. Media management.
12. Editorial approval and publishing workflow.
13. Docker-based deployment configuration.
14. Production setup and deployment documentation.

The final result must be a real, database-driven application that editorial teams can use to create, manage, approve, and publish daily newspaper editions, while readers can access and interact with the published content through the public website.