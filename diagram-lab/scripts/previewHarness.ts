import { execSync, spawn, type ChildProcess } from 'node:child_process'

export function stopPreviewServer(proc: ChildProcess | null): void {
  if (!proc || proc.exitCode !== null) return
  const pid = proc.pid
  if (!pid) return
  if (process.platform === 'win32') {
    try {
      execSync(`taskkill /PID ${pid} /T /F`, { stdio: 'ignore' })
    } catch {
      /* */
    }
    return
  }
  try {
    process.kill(-pid, 'SIGTERM')
  } catch {
    try {
      proc.kill('SIGTERM')
    } catch {
      /* */
    }
  }
}

export async function waitForPreviewUrl(proc: ChildProcess, port: number, host = '127.0.0.1'): Promise<void> {
  const url = `http://${host}:${port}/`
  for (let i = 0; i < 120; i += 1) {
    if (proc.exitCode !== null) throw new Error('preview exited')
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(1200) })
      if (res.ok) return
    } catch {
      /* */
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error(`preview timeout on port ${port}`)
}

export function spawnVitePreview(cwd: string, port: number, host = '127.0.0.1'): ChildProcess {
  return spawn('npx', ['vite', 'preview', '--host', host, '--port', String(port), '--strictPort'], {
    cwd,
    shell: true,
    stdio: 'ignore',
  })
}