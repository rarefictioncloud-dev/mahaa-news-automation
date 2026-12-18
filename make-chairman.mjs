import { readFileSync } from 'node:fs'
import { initializeApp, cert } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'

const key = JSON.parse(readFileSync('../serviceAccountKey.json', 'utf8'))
initializeApp({ credential: cert(key) })

const email = 'vamshi@mahaanews.com'
const { uid } = await getAuth().getUserByEmail(email)

await getFirestore().collection('users').doc(uid).set({
  name: 'Vamshi',
  email,
  role: 'chairman',
  active: true,
})

console.log('Chairman profile created for', email, uid)