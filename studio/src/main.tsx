import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'
import { List } from './List'
import { Editor } from './Editor'
import { Guides } from './Guides'
import { System } from './System'
import { Toasts } from './ui'

// Сторінки: #/ — мої ролики, #/edit/<id> — редактор, #/system — перевірка системи, #/guides — гайди
function useRoute() {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const on = () => setHash(location.hash)
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return hash
}

function App() {
  const hash = useRoute()
  const edit = hash.match(/^#\/edit\/([a-f0-9]{6,32})/)
  const guide = hash.match(/^#\/guides(?:\/(\w+))?/)
  useEffect(() => { window.scrollTo(0, 0) }, [hash])
  return (
    <>
      {edit ? <Editor key={edit[1]} id={edit[1]} /> : hash.startsWith('#/system') ? <System /> : guide ? <Guides id={guide[1] || null} /> : <List />}
      <Toasts />
    </>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
