import { useEffect, useState } from 'react'
import { subscribeNews } from '../services/news'
export default function useNews(){
  const [news,setNews] = useState([])
  useEffect(()=>subscribeNews(setNews),[])
  return news
}