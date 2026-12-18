import { getFunctions, httpsCallable } from 'firebase/functions'
import { app } from './firebase'

const CLOUD = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME
const PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET
const SIGNED = import.meta.env.VITE_CLOUDINARY_SIGNED === 'true'
const MB = 1024 * 1024

export const LIMITS = {
  video: { types: ['video/mp4', 'video/quicktime', 'video/webm'], max: 100 * MB, resource: 'video' },
  image: { types: ['image/jpeg', 'image/png', 'image/webp'], max: 10 * MB, resource: 'image' },
  document: { types: ['application/pdf'], max: 10 * MB, resource: 'raw' },
}

export function validateFile(file, kind = 'video') {
  const rule = LIMITS[kind]
  if (!rule.types.includes(file.type)) return `Unsupported file type. Allowed: ${rule.types.map(t => t.split('/')[1]).join(', ')}.`
  if (file.size > rule.max) return `File is too large. The limit is ${rule.max / MB} MB.`
  return ''
}

async function credentials(folder) {
  if (!SIGNED) return { upload_preset: PRESET, folder: `mahaa-news/${folder}` }
  const call = httpsCallable(getFunctions(app), 'getUploadSignature')
  const { data } = await call({ folder })
  return { api_key: data.apiKey, timestamp: data.timestamp, signature: data.signature, folder: data.folder }
}

// Uploads one file. Resolves with the metadata to store in Firestore.
export async function uploadFile(file, { kind = 'video', folder = 'news', onProgress } = {}) {
  if (!CLOUD || (!SIGNED && !PRESET)) throw new Error('Cloudinary is not configured. Check your .env file.')
  const problem = validateFile(file, kind)
  if (problem) throw new Error(problem)

  const form = new FormData()
  form.append('file', file)
  Object.entries(await credentials(folder)).forEach(([k, v]) => form.append(k, v))

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `https://api.cloudinary.com/v1_1/${CLOUD}/${LIMITS[kind].resource}/upload`)
    xhr.upload.onprogress = e => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100))
    xhr.onerror = () => reject(new Error('Upload failed. Check your connection.'))
    xhr.onload = () => {
      let res = {}
      try { res = JSON.parse(xhr.responseText) } catch { /* ignore */ }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve({
          url: res.secure_url, publicId: res.public_id, resourceType: res.resource_type,
          format: res.format ?? '', bytes: res.bytes ?? file.size, duration: res.duration ?? null,
        })
      } else reject(new Error(res.error?.message || 'Upload failed.'))
    }
    xhr.send(form)
  })
}

export const uploadFiles = (files, options) => Promise.all([...files].map(f => uploadFile(f, options)))