// A video field can be a plain link or an object from Cloudinary
export const videoUrl = v => (!v ? '' : typeof v === 'string' ? v : v.secure_url || v.secureUrl || v.url || '')