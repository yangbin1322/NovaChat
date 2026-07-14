// Model capability registry.
//
// Routing must not depend on ad-hoc string matching scattered across the code.
// Instead every model resolves to a Capabilities record. We use an explicit
// config map for known models, and fall back to heuristics only for unknown
// model ids so new gateway models still route reasonably.

export interface Capabilities {
  // Can call POST /v1/images/generations (text -> image).
  imageGeneration: boolean;
  // Can call POST /v1/images/edits (image + prompt -> image).
  imageEdit: boolean;
  // Can accept image_url content in /v1/chat/completions (Vision).
  vision: boolean;
}

// Explicit, editable configuration. Keys are matched case-insensitively as a
// substring of the model id, so "gpt-image-2" matches "gpt-image-2-2025" etc.
const CAPABILITY_CONFIG: Record<string, Partial<Capabilities>> = {
  'gpt-image': { imageGeneration: true, imageEdit: true, vision: false },
  'dall-e-3': { imageGeneration: true, imageEdit: false, vision: false },
  'dall-e-2': { imageGeneration: true, imageEdit: true, vision: false },
  'dall-e': { imageGeneration: true, imageEdit: true, vision: false },

  // Vision-capable chat models (identify the image, no native image output).
  'gpt-5': { vision: true, imageGeneration: false, imageEdit: false },
  'gpt-4.1': { vision: true, imageGeneration: false, imageEdit: false },
  'gpt-4o': { vision: true, imageGeneration: false, imageEdit: false },
  'gpt-4-vision': { vision: true, imageGeneration: false, imageEdit: false },
  'gpt-4-turbo': { vision: true, imageGeneration: false, imageEdit: false },
  claude: { vision: true, imageGeneration: false, imageEdit: false },
  gemini: { vision: true, imageGeneration: false, imageEdit: false },
  'grok-vision': { vision: true, imageGeneration: false, imageEdit: false },
  qwen: { vision: true, imageGeneration: false, imageEdit: false },
  'llama-3.2': { vision: true, imageGeneration: false, imageEdit: false },
};

const DEFAULTS: Capabilities = {
  imageGeneration: false,
  imageEdit: false,
  vision: false,
};

// Heuristic fallback for models not present in the config map.
function heuristics(model: string): Partial<Capabilities> {
  const id = model.toLowerCase();
  const caps: Partial<Capabilities> = {};
  if (/image|dall|dalle|flux|midjourney|sd|stable-?diffusion/.test(id)) {
    caps.imageGeneration = true;
    caps.imageEdit = true;
  }
  // Most modern flagship chat models accept vision.
  if (/gpt-4|gpt-5|gpt-6|o1|o3|o4|claude|gemini|vision|vl|qwen|llava/.test(id)) {
    caps.vision = true;
  }
  return caps;
}

export function getCapabilities(model: string): Capabilities {
  if (!model) return { ...DEFAULTS };
  const id = model.toLowerCase();

  // Merge every config entry whose key is a substring of the id.
  let merged: Partial<Capabilities> = {};
  for (const [key, caps] of Object.entries(CAPABILITY_CONFIG)) {
    if (id.includes(key.toLowerCase())) {
      merged = { ...merged, ...caps };
    }
  }

  // If nothing matched, fall back to heuristics.
  if (Object.keys(merged).length === 0) {
    merged = heuristics(model);
  }

  return { ...DEFAULTS, ...merged };
}

export function isImageGenerationModel(model: string): boolean {
  return getCapabilities(model).imageGeneration;
}

export function isVisionModel(model: string): boolean {
  return getCapabilities(model).vision;
}

export function supportsImageEdit(model: string): boolean {
  return getCapabilities(model).imageEdit;
}

// Pick a usable image-generation model: prefer the configured default if it is
// actually a generation model, then any generation model in the list, else the
// literal fallback id.
export function resolveImageModel(
  preferred: string,
  available: string[],
  fallback = 'gpt-image-2',
): string {
  if (preferred && isImageGenerationModel(preferred)) return preferred;
  const found = available.find((m) => isImageGenerationModel(m));
  if (found) return found;
  return preferred || fallback;
}
