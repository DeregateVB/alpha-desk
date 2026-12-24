/** Waits as long as it is asked to, then answers. Browsers slow down the timers of a hidden page, but not those of a worker. */
addEventListener('message', ({ data }: MessageEvent<number>) => {
  setTimeout(() => postMessage(null), data)
})
