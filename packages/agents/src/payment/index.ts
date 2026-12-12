/** Payment screenshots (docs/SPEC_A_AGENTS.md §7): fields, the eight checks and the outcome. */
export { checkReceipt, type ReceiptCheck, type ReceiptFile } from './checks';
export { fieldsRead, parseReceipt } from './receipt';
export { amountAreas, digitsAfterRupee, withAmount, type Grey } from './rupee';
export {
  compareSticker,
  readShopQr,
  SavedShopQrSchema,
  type SavedShopQr,
  type ShopQr,
  type StickerCheck,
} from './sticker';
