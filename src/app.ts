import Fastify, { type FastifyInstance } from 'fastify';
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import { createInMemoryHotelRepository } from './repository/in-memory-hotel-repository';
import type { HotelRepository } from './repository/hotel-repository';
import { registerErrorHandler } from './plugins/error-handler';
import { registerSwagger } from './plugins/swagger';
import { healthRoutes } from './routes/health';
import { hotelRoutes } from './routes/hotels';

export interface BuildAppOptions {
  /** Inject an alternative repository (e.g. in tests). Defaults to the in-memory seed. */
  repository?: HotelRepository;
  /** Enable Fastify's logger. Off by default so tests stay quiet. */
  logger?: boolean;
}

/**
 * Compose the Fastify application: wire the Zod type-provider, central error
 * envelope, Swagger UI, the catalogue repository, and the routes. Returning an
 * un-listened instance lets tests drive it via `app.inject()` and lets the
 * server entrypoint own `listen`.
 */
export async function buildApp(options: BuildAppOptions = {}): Promise<FastifyInstance> {
  const app = Fastify({ logger: options.logger ?? false }).withTypeProvider<ZodTypeProvider>();

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  registerErrorHandler(app);
  await registerSwagger(app);

  const repository = options.repository ?? createInMemoryHotelRepository();
  app.decorate('repository', repository);

  await app.register(healthRoutes);
  await app.register(hotelRoutes);

  return app;
}
