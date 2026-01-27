/**
 * 验证码识别模块入口
 * 基于 ddddocr_web：ONNX Runtime Web + common_q8 模型，纯前端识别
 */

export { getWebOCR, WebOCR } from './webocr'
export { CHARSET_Q8 } from './charset-q8'
export {
  findCaptchaPairs,
  resolveSelectors,
  buildPairFromElements,
  uniqSelector,
} from './captcha-finder'
export type { CaptchaPair } from './captcha-finder'
export {
  showHint,
  runAutoFill,
  startPickUp,
  addRuleAndFill,
  identifyElement,
  identifyAndFill,
  getSettings,
  DEFAULT_SETTINGS,
  startAutoFillLoop,
  stopAutoFillLoop,
} from './captcha-fill'
export type { CaptchaRule, CaptchaSettings } from './captcha-fill'
