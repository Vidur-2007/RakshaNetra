export {
  chatChunks,
  dateOrder,
  looksLikeChat,
  parseChat,
  readable,
  turningPoint,
  type ChatFormat,
  type ChatMessage,
  type DateOrder,
  type ParsedChat,
} from './parse';
export { MAX_CHAT_BYTES, readChatExport } from './zip';

/** A made-up export for the "sample chat" button; labelled sample data on screen. */
export const loadChatSample = async (): Promise<string> =>
  (await import('../../fixtures/whatsapp-sample')).WHATSAPP_SAMPLE;
