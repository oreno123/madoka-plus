/**
 * 下载验证码识别模型 common_q8.onnx 到 public/
 * 来源：https://github.com/lyc8503/ddddocr_web
 * 运行：npm run download-model
 */

import https from 'node:https'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const URL =
  'https://raw.githubusercontent.com/lyc8503/ddddocr_web/master/common_q8.onnx'
const OUT = path.join(__dirname, '..', 'public', 'common_q8.onnx')
const DIR = path.dirname(OUT)

if (!fs.existsSync(DIR)) {
  fs.mkdirSync(DIR, { recursive: true })
}

console.log('Downloading common_q8.onnx (~13MB)...')
https
  .get(URL, (res) => {
    if (res.statusCode !== 200) {
      console.error('Download failed:', res.statusCode, res.statusMessage)
      process.exit(1)
    }
    const file = fs.createWriteStream(OUT)
    res.pipe(file)
    file.on('finish', () => {
      file.close()
      console.log('Done. Saved to public/common_q8.onnx')
    })
  })
  .on('error', (e) => {
    console.error('Error:', e.message)
    process.exit(1)
  })
