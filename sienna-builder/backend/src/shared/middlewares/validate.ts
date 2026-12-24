import { Request, Response, NextFunction } from 'express';
import { ZodSchema } from 'zod';
import { AppError } from '../errors/AppError';

interface ValidateSchemas {
  body?: ZodSchema;
  params?: ZodSchema;
  query?: ZodSchema;
}

export function validate(schemas: ValidateSchemas) {
  return (req: Request, _res: Response, next: NextFunction) => {
    try {
      if (schemas.body) req.body = schemas.body.parse(req.body);
      if (schemas.params) req.params = schemas.params.parse(req.params) as Record<string, string>;
      if (schemas.query) req.query = schemas.query.parse(req.query) as Record<string, string>;
      next();
    } catch (err: unknown) {
      next(new AppError(formatZodError(err), 400, 'VALIDATION_ERROR'));
    }
  };
}

function formatZodError(err: unknown): string {
  if (err && typeof err === 'object' && 'errors' in err) {
    const zodErr = err as { errors: { path: (string | number)[]; message: string }[] };
    return zodErr.errors.map((e) => `${e.path.join('.')}: ${e.message}`).join('; ');
  }
  return 'Validation error';
}
