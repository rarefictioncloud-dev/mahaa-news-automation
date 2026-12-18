import { signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { auth } from './firebase'
export const login = (email,password) => signInWithEmailAndPassword(auth,email.trim(),password)
export const logout = () => signOut(auth)