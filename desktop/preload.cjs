/** All that the game can ask of the desktop app. Its type is in src/engine/saveStorage.ts. */
const { contextBridge, ipcRenderer } = require('electron')

function ask(channel, ...args) {
  const { value, error } = ipcRenderer.sendSync(channel, ...args)
  if (error) throw new Error(error)
  return value
}

contextBridge.exposeInMainWorld('alphaDeskApp', {
  saves: {
    read: (key) => ask('save:read', key),
    write: (key, text) => ask('save:write', key, text),
  },
})
