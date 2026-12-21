import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env.ts';
import { store } from '../repositories/store.ts';
import { AppError } from '../utils/errors.ts';

function signToken(userId: string, email: string): string {
  const options: SignOptions = { expiresIn: env.jwtExpiresIn as SignOptions['expiresIn'] };
  return jwt.sign({ sub: userId, email }, env.jwtSecret, options);
}

function publicUser(user: {
  id: string;
  name: string;
  email: string;
  githubUsername: string;
  createdAt: string;
}) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    githubUsername: user.githubUsername,
    createdAt: user.createdAt,
  };
}

export const authService = {
  async signup(input: { name: string; email: string; password: string }) {
    const existing = await store.findUserByEmail(input.email);
    if (existing) {
      throw new AppError(409, 'An account with this email already exists.');
    }

    const passwordHash = await bcrypt.hash(input.password, 10);
    const user = await store.createUser({
      name: input.name,
      email: input.email,
      passwordHash,
    });
    const token = signToken(user.id, user.email);
    return { token, user: publicUser(user) };
  },

  async login(input: { email: string; password: string }) {
    const user = await store.findUserByEmail(input.email);
    if (!user) {
      throw new AppError(401, 'Invalid email or password.');
    }
    const matches = await bcrypt.compare(input.password, user.passwordHash);
    if (!matches) {
      throw new AppError(401, 'Invalid email or password.');
    }
    const token = signToken(user.id, user.email);
    return { token, user: publicUser(user) };
  },

  async getProfile(userId: string) {
    const user = await store.findUserById(userId);
    if (!user) {
      throw new AppError(404, 'User not found.');
    }
    return publicUser(user);
  },

  async updateProfile(userId: string, patch: { name?: string; githubUsername?: string }) {
    const updated = await store.updateUser(userId, patch);
    if (!updated) {
      throw new AppError(404, 'User not found.');
    }
    return publicUser(updated);
  },
};
