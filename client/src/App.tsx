import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'

// Placeholder page: checks that the frontend can reach the Express server
// through the Vite proxy (see vite.config.ts). Replace with real pages later.
// Asks the server for its health and returns a short status text.
async function fetchStatus(): Promise<string> {
  try {
    const res = await fetch('/api/health')
    const data: { status: string } = await res.json()
    return data.status
  } catch {
    return 'unreachable (is the server running?)'
  }
}

function App() {
  const [status, setStatus] = useState('checking...')

  // Check once when the page loads.
  useEffect(() => {
    fetchStatus().then(setStatus)
  }, [])

  function checkAgain() {
    setStatus('checking...')
    fetchStatus().then(setStatus)
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-4">
      <h1 className="text-2xl font-semibold">Project Planner</h1>
      <p>
        Server status: <span className="font-mono">{status}</span>
      </p>
      <Button onClick={checkAgain}>Check again</Button>
    </main>
  )
}

export default App
