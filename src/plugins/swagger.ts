import type { FastifyInstance } from 'fastify';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { jsonSchemaTransform } from 'fastify-type-provider-zod';

/**
 * Serve OpenAPI + Swagger UI at `/docs`, generated from the Zod request/
 * response schemas via the type-provider transform. One schema definition
 * drives validation, serialization, and documentation.
 */
export async function registerSwagger(app: FastifyInstance): Promise<void> {
  await app.register(swagger, {
    openapi: {
      info: {
        title: 'InfiniteChoice — Hotel Discovery API',
        description:
          'Search and explore hotels, and check Room availability and pricing for a Stay window.',
        version: '0.1.0',
      },
      tags: [
        { name: 'system', description: 'Health and operational endpoints' },
        { name: 'hotels', description: 'Search and explore the Property catalogue' },
      ],
    },
    transform: jsonSchemaTransform,
  });

  await app.register(swaggerUi, {
    routePrefix: '/docs',
  });
}
