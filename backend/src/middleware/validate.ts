import { Request, Response, NextFunction } from 'express';
import { AnyZodObject, ZodError } from 'zod';

/* Validates req against a Zod schema describing { body, query, params }.
 * Replaces the request parts with the parsed (coerced) values. */
export const validate =
  (schema: AnyZodObject) =>
  (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const parsed = schema.parse({
        body: req.body,
        query: req.query,
        params: req.params,
      });
      if (parsed.body) req.body = parsed.body;
      // query/params are read-only getters on newer express; assign defensively
      if (parsed.query) Object.assign(req.query, parsed.query);
      if (parsed.params) Object.assign(req.params, parsed.params);
      next();
    } catch (err) {
      if (err instanceof ZodError) return next(err);
      next(err);
    }
  };
