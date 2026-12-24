/**
 * Calls `run` again and again, also while the page is hidden. There a normal timer may
 * come only once a minute, and the player would wait for all that is owed on every return.
 * `getInterval` is asked each time. Returns how to stop.
 */
export function startClock(run: () => void, getInterval: () => number): () => void {
  let stop = () => {}

  function useTimer() {
    let id: ReturnType<typeof setTimeout>
    const next = () => {
      id = setTimeout(next, getInterval())
      run()
    }
    id = setTimeout(next, getInterval())
    stop = () => clearTimeout(id)
  }

  function useWorker() {
    const worker = new Worker(new URL('./clock.worker.ts', import.meta.url), { type: 'module' })
    stop = () => worker.terminate()
    // Without the worker, the game must not stand still.
    worker.onerror = () => {
      worker.terminate()
      useTimer()
    }
    // Asked for one at a time, so that a busy page never gets a queue of them.
    worker.onmessage = () => {
      worker.postMessage(getInterval())
      run()
    }
    worker.postMessage(getInterval())
  }

  if (typeof Worker === 'undefined') useTimer()
  else useWorker()
  return () => stop()
}
