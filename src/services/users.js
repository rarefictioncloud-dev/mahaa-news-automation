import { initializeApp } from 'firebase/app'
import { initializeAuth, inMemoryPersistence, createUserWithEmailAndPassword, deleteUser, signOut } from 'firebase/auth'
import { collection, doc, onSnapshot, query, where, setDoc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore'
import { config, db } from './firebase'
// A second app instance creates accounts without signing the current manager out.
const creator = initializeAuth(initializeApp(config,'creator'), { persistence: inMemoryPersistence })

export async function addMember({ password, ...profile }, createdBy){
  const { user } = await createUserWithEmailAndPassword(creator, profile.email, password)
  try { await setDoc(doc(db,'users',user.uid), { ...profile, active:true, createdBy, createdAt:serverTimestamp() }) }
  catch (err) { await deleteUser(user); throw err }
  await signOut(creator)
}

const EDITING = 'Editing'
const isDeskManager = me => me.role === 'manager' && me.department === 'News Desk'

// Team page list.
// Chairman: everyone. News Desk manager: News Desk members + Editing employees (merged).
// Other managers: their own department.
export function subscribeTeam(me, onData, onError){
  const users = collection(db,'users')

  if (me.role === 'chairman') {
    return onSnapshot(users, s => onData(s.docs.map(d => ({ id:d.id, ...d.data() }))), onError)
  }

  if (isDeskManager(me)) {
    // The rules only allow reading Editing users who are employees, so the query must say so.
    const parts = { desk: [], editing: [] }
    const push = () => onData([...parts.desk, ...parts.editing])
    const unsubDesk = onSnapshot(
      query(users, where('department','==',me.department)),
      s => { parts.desk = s.docs.map(d => ({ id:d.id, ...d.data() })); push() },
      onError
    )
    const unsubEditing = onSnapshot(
      query(users, where('department','==',EDITING), where('role','==','employee')),
      s => { parts.editing = s.docs.map(d => ({ id:d.id, ...d.data() })); push() },
      onError
    )
    return () => { unsubDesk(); unsubEditing() }
  }

  return onSnapshot(
    query(users, where('department','==',me.department)),
    s => onData(s.docs.map(d => ({ id:d.id, ...d.data() }))),
    onError
  )
}

// For assignment dropdowns: active employees of one department (e.g. 'News Desk' or 'Editing').
export function subscribeDepartmentEmployees(department, onData, onError){
  const q = query(collection(db,'users'), where('department','==',department), where('role','==','employee'))
  return onSnapshot(
    q,
    s => onData(s.docs.map(d => ({ id:d.id, ...d.data() })).filter(u => u.active === true)),
    onError
  )
}

export const setActive = (id,active) => updateDoc(doc(db,'users',id), { active })

// Edit a member's profile. Only these fields can change (enforced by firestore.rules).
// Every text value is trimmed: a trailing space breaks queries and rules.
export const updateMember = (id, { name, designation, department }) =>
  updateDoc(doc(db,'users',id), {
    name: name.trim(),
    designation: designation.trim(),
    department: department.trim(),
  })

// Chairman only (enforced by firestore.rules). Removes the profile; the Auth login must be
// deleted separately in Firebase Console -> Authentication (needs Cloud Functions to automate).
export const removeMember = id => deleteDoc(doc(db,'users',id))