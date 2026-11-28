import express from 'express';

export const jsonBodyParser = express.json({ limit: '1mb' });
export const urlencodedBodyParser = express.urlencoded({ extended: true, limit: '1mb' });
