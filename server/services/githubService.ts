import { env } from '../config/env.ts';
import { AppError } from '../utils/errors.ts';

const GITHUB_USERNAME_REGEX = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/;

export interface GitHubRepoSummary {
  id: number;
  name: string;
  fullName: string;
  description: string;
  htmlUrl: string;
  homepage: string;
  language: string | null;
  topics: string[];
  stargazersCount: number;
  updatedAt: string;
  fork: boolean;
}

export const githubService = {
  async listUserRepos(username: string): Promise<GitHubRepoSummary[]> {
    const clean = username.trim();
    if (!GITHUB_USERNAME_REGEX.test(clean)) {
      throw new AppError(400, 'Please enter a valid GitHub username.');
    }

    // Strict host allowlist: only api.github.com is ever queried.
    const url = `https://api.github.com/users/${encodeURIComponent(clean)}/repos?sort=updated&per_page=30&type=owner`;

    const headers: Record<string, string> = {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'ProjectSync-App',
    };
    if (env.githubToken) {
      headers.Authorization = `Bearer ${env.githubToken}`;
    }

    let response: Response;
    try {
      response = await fetch(url, { headers });
    } catch {
      throw new AppError(502, 'Could not reach GitHub API. Please try again.');
    }

    if (response.status === 404) {
      throw new AppError(404, `GitHub user "${clean}" was not found.`);
    }
    if (response.status === 403) {
      throw new AppError(429, 'GitHub API rate limit reached. Try again later.');
    }
    if (!response.ok) {
      throw new AppError(502, `GitHub API returned status ${response.status}.`);
    }

    const data = (await response.json()) as Array<{
      id: number;
      name: string;
      full_name: string;
      description: string | null;
      html_url: string;
      homepage: string | null;
      language: string | null;
      topics?: string[];
      stargazers_count: number;
      updated_at: string;
      fork: boolean;
    }>;

    return data.map((repo) => ({
      id: repo.id,
      name: repo.name,
      fullName: repo.full_name,
      description: repo.description || '',
      htmlUrl: repo.html_url,
      homepage: repo.homepage || '',
      language: repo.language,
      topics: Array.isArray(repo.topics) ? repo.topics : [],
      stargazersCount: repo.stargazers_count || 0,
      updatedAt: repo.updated_at,
      fork: Boolean(repo.fork),
    }));
  },
};
