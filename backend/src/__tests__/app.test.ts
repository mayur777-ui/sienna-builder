import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import express, { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { createApp } from '../app';
import { AppError } from '../shared/errors/AppError';
import { validate } from '../shared/middlewares/validate';
import { errorHandler } from '../shared/middlewares/errorHandler';

describe('App & Error/Validation Middlewares', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('GET /health returns 200 { status: "ok" }', async () => {
    const app = createApp();
    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('returns 404 for unknown routes', async () => {
    const app = createApp();
    const res = await request(app).get('/api/does-not-exist');

    expect(res.status).toBe(404);
  });

  it('AppError sets statusCode, code, message, and isOperational', () => {
    const err = new AppError('Not found', 404, 'RESOURCE_NOT_FOUND');

    expect(err).toBeInstanceOf(Error);
    expect(err).toBeInstanceOf(AppError);
    expect(err.message).toBe('Not found');
    expect(err.statusCode).toBe(404);
    expect(err.code).toBe('RESOURCE_NOT_FOUND');
    expect(err.isOperational).toBe(true);
  });

  it('validate middleware parses valid body/params/query and forwards Zod errors as 400 VALIDATION_ERROR', () => {
    const middleware = validate({
      body: z.object({ name: z.string().min(1) }),
      params: z.object({ id: z.string().min(1) }),
      query: z.object({ page: z.string().optional() }),
    });

    const req = {
      body: { name: 'Bot' },
      params: { id: '123' },
      query: { page: '1' },
    } as unknown as Request;
    const res = {} as Response;
    const next = vi.fn() as NextFunction;

    middleware(req, res, next);
    expect(next).toHaveBeenCalledWith();

    const badReq = {
      body: { name: '' },
      params: { id: '123' },
      query: {},
    } as unknown as Request;
    const badNext = vi.fn();

    middleware(badReq, res, badNext);
    expect(badNext).toHaveBeenCalledTimes(1);
    const forwardedErr = badNext.mock.calls[0][0] as AppError;
    expect(forwardedErr).toBeInstanceOf(AppError);
    expect(forwardedErr.statusCode).toBe(400);
    expect(forwardedErr.code).toBe('VALIDATION_ERROR');
  });

  it('errorHandler formats AppError, Mongoose CastError/ValidationError, and generic Error', async () => {
    const testApp = express();
    testApp.get('/app-error', (_req, _res, next) => {
      next(new AppError('Forbidden', 403, 'FORBIDDEN'));
    });
    testApp.get('/cast-error', (_req, _res, next) => {
      next(new mongoose.Error.CastError('ObjectId', 'bad-id', '_id'));
    });
    testApp.get('/unhandled-error', (_req, _res, next) => {
      next(new Error('Boom'));
    });
    testApp.use(errorHandler);

    const appErrRes = await request(testApp).get('/app-error');
    expect(appErrRes.status).toBe(403);
    expect(appErrRes.body).toEqual({
      error: { code: 'FORBIDDEN', message: 'Forbidden' },
    });

    const castErrRes = await request(testApp).get('/cast-error');
    expect(castErrRes.status).toBe(400);
    expect(castErrRes.body.error.code).toBe('VALIDATION_ERROR');

    const unhandledRes = await request(testApp).get('/unhandled-error');
    expect(unhandledRes.status).toBe(500);
    expect(unhandledRes.body).toEqual({
      error: { code: 'INTERNAL_ERROR', message: 'Internal server error' },
    });
  });
});
