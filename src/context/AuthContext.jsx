import { createContext, useEffect, useState } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import { doc, onSnapshot } from 'firebase/firestore'
import { auth, db } from '../services/firebase'
import { logout } from '../services/auth'
export const AuthContext = createContext(null)
export function AuthProvider({children}){
  const [state,setState] = useState({user:null,loading:true,error:''})
  useEffect(()=>{
    let stop = () => {}
    const off = onAuthStateChanged(auth, u => {
      stop()
      if (!u) return setState(s=>({user:null,loading:false,error:s.error}))
      setState({user:null,loading:true,error:''})
      const deny = error => { setState({user:null,loading:false,error}); logout() }
      stop = onSnapshot(doc(db,'users',u.uid),
        d => d.data()?.active ? setState({user:{uid:u.uid,...d.data()},loading:false,error:''}) : deny('This account has no access. Contact your manager.'),
        () => deny('Could not load your profile. Try again.'))
    })
    return () => { off(); stop() }
  },[])
  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>
}