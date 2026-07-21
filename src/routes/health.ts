import { z } from 'zod';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';

const healthResponseSchema = z.object({
  status: z.literal('ok'),
  uptime: z.number().describe('Seconds the process has been running'),
});

/** `GET /health` — a small liveness probe for load balancers and orchestrators. */
export const healthRoutes: FastifyPluginAsyncZod = (app) => {
  app.get(
    '/health',
    {
      schema: {
        tags: ['system'],
        summary: 'Liveness probe',
        description: 'Returns 200 while the service is up.',
        response: { 200: healthResponseSchema },
      },
    },
    () => ({ status: 'ok' as const, uptime: process.uptime() }),
  );

  return Promise.resolve();
};
