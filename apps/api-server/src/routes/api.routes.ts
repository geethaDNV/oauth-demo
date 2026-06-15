import { Router, Response } from 'express';
import { validateToken, AuthenticatedRequest } from '../middleware/validateToken.js';
import { createError } from '../middleware/errorHandler.js';

const router = Router();

// Apply token validation to all routes in this router
router.use(validateToken);

/**
 * Mock data for demonstration
 */
interface Resource {
  id: string;
  name: string;
  description: string;
  createdBy: string;
  createdAt: string;
}

const mockResources: Resource[] = [
  {
    id: '1',
    name: 'Project Alpha',
    description: 'First sample project for testing OAuth flow',
    createdBy: 'testuser',
    createdAt: new Date('2026-01-01').toISOString(),
  },
  {
    id: '2',
    name: 'Project Beta',
    description: 'Second sample project with advanced features',
    createdBy: 'testuser',
    createdAt: new Date('2026-02-15').toISOString(),
  },
  {
    id: '3',
    name: 'Project Gamma',
    description: 'Third sample project for production testing',
    createdBy: 'testuser',
    createdAt: new Date('2026-03-20').toISOString(),
  },
];

/**
 * GET /api/resources
 * 
 * Get all resources for the authenticated user
 */
router.get('/resources', async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    throw createError.unauthorized('User not authenticated');
  }

  // In a real app, filter by user or apply permissions here
  res.json({
    resources: mockResources,
    count: mockResources.length,
    user: {
      id: req.user.sub,
      username: req.user.username,
    },
  });
});

/**
 * GET /api/resources/:id
 * 
 * Get a specific resource by ID
 */
router.get('/resources/:id', async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    throw createError.unauthorized('User not authenticated');
  }

  const { id } = req.params;
  const resource = mockResources.find((r) => r.id === id);

  if (!resource) {
    throw createError.notFound(`Resource with id ${id} not found`);
  }

  res.json({ resource });
});

/**
 * POST /api/resources
 * 
 * Create a new resource (mock implementation)
 */
router.post('/resources', async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    throw createError.unauthorized('User not authenticated');
  }

  const { name, description } = req.body;

  if (!name || !description) {
    throw createError.badRequest('Name and description are required');
  }

  const newResource: Resource = {
    id: String(mockResources.length + 1),
    name,
    description,
    createdBy: req.user.username,
    createdAt: new Date().toISOString(),
  };

  mockResources.push(newResource);

  res.status(201).json({ 
    resource: newResource,
    message: 'Resource created successfully',
  });
});

/**
 * DELETE /api/resources/:id
 * 
 * Delete a resource by ID (mock implementation)
 */
router.delete('/resources/:id', async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    throw createError.unauthorized('User not authenticated');
  }

  const { id } = req.params;
  const index = mockResources.findIndex((r) => r.id === id);

  if (index === -1) {
    throw createError.notFound(`Resource with id ${id} not found`);
  }

  mockResources.splice(index, 1);

  res.json({ 
    success: true,
    message: 'Resource deleted successfully',
  });
});

/**
 * GET /api/health
 * 
 * Health check endpoint (not protected)
 */
const healthRouter = Router();
healthRouter.get('/health', (_req, res: Response) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    service: 'api-server',
  });
});

export { router as apiRouter, healthRouter };
