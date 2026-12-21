import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.ts';
import { store } from '../repositories/store.ts';
import type { PlatformSlug, ProjectAutofillField } from '../models/types.ts';
import { AppError } from '../utils/errors.ts';

const ALLOWED_AUTOFILL_FIELDS: readonly ProjectAutofillField[] = [
  'title',
  'description',
  'shortDescription',
  'techStackText',
  'role',
  'githubUrl',
  'liveUrl',
  'startDate',
  'endDate',
  'isOngoing',
  'keyAchievements',
];

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export interface FormFieldStructure {
  identifier: string;
  tag: string;
  type: string;
  name?: string;
  id?: string;
  placeholder?: string;
  label?: string;
  ariaLabel?: string;
}

let geminiClient: GoogleGenAI | null = null;

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || env.geminiApiKey;
  if (!apiKey) {
    throw new AppError(
      503,
      'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to generate tailored descriptions.'
    );
  }
  if (!geminiClient) {
    geminiClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return geminiClient;
}

interface GeneratedCopyPayload {
  title: string;
  description: string;
  highlights: string[];
  techStackText: string;
}

export const aiService = {
  async generateForPlatform(userId: string, projectId: string, platformSlug: PlatformSlug) {
    const [project, platform] = await Promise.all([
      store.findProjectById(userId, projectId),
      store.findPlatformBySlug(platformSlug),
    ]);
    if (!project) throw new AppError(404, 'Project not found.');
    if (!platform) throw new AppError(404, 'Platform template not found.');

    const ai = getClient();

    const promptLines = [
      `Target platform: ${platform.name}`,
      `Required tone: ${platform.tone}`,
      `Hard character limits: title <= ${platform.titleLimit} chars, description <= ${platform.descriptionLimit} chars`,
      '',
      'Project source data:',
      `Title: ${project.title}`,
      `Role: ${project.role || 'Developer'}`,
      `Short summary: ${project.shortDescription || 'None provided'}`,
      `Detailed description: ${project.detailedDescription || 'None provided'}`,
      `Tech stack: ${project.techStack.join(', ') || 'Not specified'}`,
      `Achievements: ${project.keyAchievements.join(' | ') || 'None provided'}`,
      `Timeline: ${project.startDate || 'N/A'} to ${project.isOngoing ? 'Present' : project.endDate || 'N/A'}`,
      `GitHub: ${project.githubUrl || 'None'}`,
      `Live link: ${project.liveUrl || 'None'}`,
      '',
      'Rewrite the project specifically for this platform.',
      'Never invent fake metrics, user counts, or percentages not supported by the source data.',
      `Keep description strictly under ${platform.descriptionLimit} characters.`,
      `Keep title strictly under ${platform.titleLimit} characters.`,
      'Return valid JSON matching the requested schema.',
    ].join('\n');

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: promptLines,
        system_instruction:
          'You are an experienced technical career editor who rewrites developer project entries for job portals. Write crisp, grounded, truthful copy in the exact requested tone and strictly within character limits. Do not fabricate metrics.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: {
                type: 'string',
                description: `Concise platform-tailored project title within ${platform.titleLimit} characters.`,
              },
              description: {
                type: 'string',
                description: `Platform-tailored project description strictly within ${platform.descriptionLimit} characters.`,
              },
              highlights: {
                type: 'array',
                items: { type: 'string' },
                description: '2 to 4 crisp bullet points highlighting real engineering impact.',
              },
              techStackText: {
                type: 'string',
                description: 'Clean comma-separated tech stack string formatted for the platform.',
              },
            },
            required: ['title', 'description', 'highlights', 'techStackText'],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        throw new AppError(502, 'Gemini returned an empty response. Please try again.');
      }

      let parsed: GeneratedCopyPayload;
      try {
        parsed = JSON.parse(rawText) as GeneratedCopyPayload;
      } catch {
        throw new AppError(502, 'Failed to parse generated JSON from Gemini. Please try again.');
      }

      const generatedTitle = String(parsed.title || project.title).slice(0, platform.titleLimit).trim();
      const generatedDescription = String(parsed.description || '')
        .slice(0, platform.descriptionLimit)
        .trim();
      const generatedHighlights = Array.isArray(parsed.highlights)
        ? parsed.highlights.map((h) => String(h).trim()).filter(Boolean).slice(0, 5)
        : [];
      const techStackText = String(parsed.techStackText || project.techStack.join(', ')).trim();

      return {
        generatedTitle,
        generatedDescription,
        generatedHighlights,
        techStackText,
        modelUsed: 'gemini-helium',
        characterLimits: {
          title: platform.titleLimit,
          description: platform.descriptionLimit,
        },
      };
    } catch (err: unknown) {
      if (err instanceof AppError) throw err;
      const msg = err instanceof Error ? err.message : 'Gemini request failed.';
      if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
        throw new AppError(
          403,
          'Gemini API key was rejected. Check GEMINI_API_KEY in Settings > Secrets.'
        );
      }
      if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
        throw new AppError(429, 'Gemini API quota reached. Please wait briefly and try again.');
      }
      throw new AppError(502, `AI generation failed: ${msg}`);
    }
  },

  async getCachedFieldMapping(platformSlug: PlatformSlug) {
    const cached = await store.getFieldMappingCache(platformSlug);
    if (!cached) {
      return {
        platformSlug,
        mapping: null,
        modelUsed: null,
        updatedAt: null,
      };
    }
    return {
      platformSlug: cached.platformSlug,
      mapping: cached.mapping,
      modelUsed: cached.modelUsed,
      updatedAt: cached.updatedAt,
    };
  },

  async mapFormFields(input: {
    platformSlug: PlatformSlug;
    fields: FormFieldStructure[];
    forceRefresh?: boolean;
  }) {
    const { platformSlug, fields, forceRefresh } = input;

    if (!forceRefresh) {
      const existing = await store.getFieldMappingCache(platformSlug);
      if (existing && Object.keys(existing.mapping).length > 0) {
        return {
          platformSlug,
          mapping: existing.mapping,
          cached: true,
          modelUsed: existing.modelUsed,
          updatedAt: existing.updatedAt,
        };
      }
    }

    const platform = await store.findPlatformBySlug(platformSlug);
    const platformName = platform?.name || platformSlug;

    // Sanitize again to guarantee ONLY structural metadata reaches Gemini (no values or HTML).
    const sanitizedFields = fields.map((f) => ({
      identifier: f.identifier.trim().slice(0, 160),
      tag: f.tag.trim().toLowerCase().slice(0, 30),
      type: f.type.trim().toLowerCase().slice(0, 30),
      ...(f.name ? { name: f.name.trim().slice(0, 120) } : {}),
      ...(f.id ? { id: f.id.trim().slice(0, 120) } : {}),
      ...(f.placeholder ? { placeholder: f.placeholder.trim().slice(0, 160) } : {}),
      ...(f.label ? { label: f.label.trim().slice(0, 160) } : {}),
      ...(f.ariaLabel ? { ariaLabel: f.ariaLabel.trim().slice(0, 160) } : {}),
    }));

    const validIdentifiers = new Set(sanitizedFields.map((f) => f.identifier));
    const allowedFieldSet = new Set<string>(ALLOWED_AUTOFILL_FIELDS);

    const promptLines = [
      `Platform: ${platformName} (${platformSlug})`,
      'Task: Map each unambiguous developer-project form field from the extracted structure below to its matching canonical ProjectSync field name.',
      '',
      'Canonical projectFieldName options:',
      '- title: project title / project name',
      '- description: detailed project description / summary textarea',
      '- shortDescription: brief one-line summary input (if separate from description)',
      '- techStackText: technologies / skills / tools used',
      '- role: developer role / designation in the project',
      '- githubUrl: GitHub / repository / source code URL',
      '- liveUrl: live demo / deployed project URL / website',
      '- startDate: start date / start month / start year',
      '- endDate: end date / end month / end year',
      '- isOngoing: checkbox for currently working / ongoing / present',
      '- keyAchievements: highlights / achievements / impact bullets',
      '',
      'Rules:',
      '- Use ONLY exact `identifier` values provided in the list below.',
      '- Skip unrelated inputs (search bars, login/password, filters, newsletter, unrelated profile fields).',
      '- Do NOT map the same projectFieldName twice unless there is no ambiguity; prefer the clearest match.',
      '- Return an empty mappings array if no project form fields are present.',
      '',
      'Extracted form structure (metadata only, no values):',
      JSON.stringify(sanitizedFields, null, 2),
    ].join('\n');

    const ai = getClient();

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: promptLines,
        system_instruction:
          'You map job-portal HTML form field metadata (labels, placeholders, types, names, ids) to canonical developer project fields. Only return confident matches using the exact provided field identifiers and allowed canonical names.',
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              mappings: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    fieldIdentifier: {
                      type: 'string',
                      description: 'Exact identifier from the provided form structure list.',
                    },
                    projectFieldName: {
                      type: 'string',
                      enum: [...ALLOWED_AUTOFILL_FIELDS],
                      description: 'Canonical ProjectSync project field name.',
                    },
                  },
                  required: ['fieldIdentifier', 'projectFieldName'],
                },
              },
            },
            required: ['mappings'],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        throw new AppError(502, 'Gemini returned an empty field mapping response.');
      }

      let parsed: { mappings?: Array<{ fieldIdentifier?: string; projectFieldName?: string }> };
      try {
        parsed = JSON.parse(rawText);
      } catch {
        throw new AppError(502, 'Failed to parse Gemini field mapping JSON.');
      }

      const mapping: Record<string, ProjectAutofillField> = Object.create(null);
      for (const entry of Array.isArray(parsed.mappings) ? parsed.mappings : []) {
        const fid = String(entry?.fieldIdentifier || '').trim();
        const pname = String(entry?.projectFieldName || '').trim();
        if (
          !fid ||
          FORBIDDEN_KEYS.has(fid) ||
          !validIdentifiers.has(fid) ||
          !allowedFieldSet.has(pname)
        ) {
          continue;
        }
        mapping[fid] = pname as ProjectAutofillField;
      }

      const plainMapping: Record<string, ProjectAutofillField> = { ...mapping };
      if (Object.keys(plainMapping).length === 0) {
        return {
          platformSlug,
          mapping: plainMapping,
          cached: false,
          modelUsed: 'gemini-helium',
          updatedAt: new Date().toISOString(),
        };
      }

      const saved = await store.upsertFieldMappingCache({
        platformSlug,
        mapping: plainMapping,
        modelUsed: 'gemini-helium',
      });

      return {
        platformSlug,
        mapping: saved.mapping,
        cached: false,
        modelUsed: saved.modelUsed,
        updatedAt: saved.updatedAt,
      };
    } catch (err: unknown) {
      if (err instanceof AppError) throw err;
      const msg = err instanceof Error ? err.message : 'Gemini request failed.';
      if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
        throw new AppError(
          403,
          'Gemini API key was rejected. Check GEMINI_API_KEY in Settings > Secrets.'
        );
      }
      if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
        throw new AppError(429, 'Gemini API quota reached. Please wait briefly and try again.');
      }
      throw new AppError(502, `AI field mapping failed: ${msg}`);
    }
  },
};

