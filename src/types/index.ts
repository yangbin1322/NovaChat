// ---- OpenAI-compatible message content ----

export interface TextContentPart {
  type: 'text';
  text: string;
}

export interface ImageContentPart {
  type: 'image_url';
  image_url: {
    url: string; // data:image/png;base64,xxxx  or https url
    detail?: 'auto' | 'low' | 'high';
  };
}

export type ContentPart = TextContentPart | ImageContentPart;

export type Role = 'system' | 'user' | 'assistant';

// Attachment metadata kept alongside a message (for display / re-editing).
export interface Attachment {
  id: string;
  kind: 'image' | 'file';
  name: string;
  mime: string;
  size: number;
  // For images: data URL. For files: parsed text is folded into the prompt,
  // but we keep a short preview here for the UI.
  dataUrl?: string;
  textPreview?: string;
}

export interface ChatMessage {
  id: string;
  role: Role;
  // Rendered/plain content shown in the UI.
  content: string;
  // Optional attachments for display.
  attachments?: Attachment[];
  // Raw multimodal parts actually sent to the API (images etc.).
  parts?: ContentPart[];
  // For generated images stored on an assistant message.
  images?: string[]; // data URLs or remote urls
  createdAt: number;
  model?: string;
  error?: boolean;
}

export interface Chat {
  id: string;
  title: string;
  messages: ChatMessage[];
  model: string;
  createdAt: number;
  updatedAt: number;
}

export interface ModelInfo {
  id: string;
  object?: string;
  owned_by?: string;
}

// ---- Settings ----

export type ThemeMode = 'light' | 'dark' | 'system';
export type FontSize = 'small' | 'medium' | 'large';

export interface Settings {
  apiKey: string;
  baseUrl: string;
  theme: ThemeMode;
  fontSize: FontSize;
  systemPrompt: string;
  // Default image-generation model used by the Vision -> Generation pipeline
  // when the active chat model cannot produce images itself.
  defaultImageModel: string;
}
