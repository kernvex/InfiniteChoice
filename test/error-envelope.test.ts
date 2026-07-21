import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import Fastify, { type FastifyInstance } from 'fastify';
import {
  serializerCompiler,
  validatorCompiler,
  type FastifyPluginAsyncZod,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import { z } from 'zod';
import { buildApp } from '../src/app';
import { AppError, registerErrorHandler } from '../src/plugins/error-handler';

/**
 * The error envelope is exercised two ways: the real app's not-found handler,
 * and a minimal app that registers the same error-handler plugin against a
 * validated route + throwing routes — proving the normalization behaviour at
 * the HTTP seam without adding speculative routes to the production app.
 */
describe('error envelope', () => {
  describe('the built application', () => {
    let app: FastifyInstance;

    beforeAll(async () => {
      app = await buildApp();
      await app.ready();
    });

    afterAll(async () => {
      await app.close();
    });

    it('renders unknown routes as { error: { code, message } } with 404', async () => {
      const response = await app.inject({ method: 'GET', url: '/nope' });

      expect(response.statusCode).toBe(404);
      expect(response.json()).toEqual({
        error: { code: 'NOT_FOUND', message: expect.any(String) as string },
      });
    });
  });

  describe('the error-handler plugin', () => {
    let app: FastifyInstance;

    beforeAll(async () => {
      const instance = Fastify().withTypeProvider<ZodTypeProvider>();
      instance.setValidatorCompiler(validatorCompiler);
      instance.setSerializerCompiler(serializerCompiler);
      registerErrorHandler(instance);

      const routes: FastifyPluginAsyncZod = (fastify) => {
        fastify.get(
          '/validated',
          { schema: { querystring: z.object({ count: z.coerce.number().int().min(1) }) } },
          () => ({ ok: true }),
        );
        fastify.get('/boom', () => {
          throw new AppError(404, 'NOT_FOUND', 'Property does-not-exist not found');
        });
        return Promise.resolve();
      };

      await instance.register(routes);
      await instance.ready();
      app = instance;
    });

    afterAll(async () => {
      await app.close();
    });

    it('normalizes Zod request-validation errors into the envelope with 400', async () => {
      const response = await app.inject({ method: 'GET', url: '/validated?count=0' });

      expect(response.statusCode).toBe(400);
      const body = response.json<{ error: { code: string; message: string } }>();
      expect(body.error.code).toBe('VALIDATION_ERROR');
      expect(body.error.message).toContain('count');
    });

    it('renders AppError with its status and stable code', async () => {
      const response = await app.inject({ method: 'GET', url: '/boom' });

      expect(response.statusCode).toBe(404);
      expect(response.json()).toEqual({
        error: { code: 'NOT_FOUND', message: 'Property does-not-exist not found' },
      });
    });
  });
});
