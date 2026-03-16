let easyVolume: typeof import('easy-volume') | null = null
let originalVolume: number | null = null
let fadeInterval: ReturnType<typeof setInterval> | null = null

async function getEasyVolume() {
  if (!easyVolume) {
    easyVolume = await import('easy-volume')
  }
  return easyVolume
}

function clearFade() {
  if (fadeInterval) {
    clearInterval(fadeInterval)
    fadeInterval = null
  }
}

export async function duckAudio(): Promise<void> {
  try {
    clearFade()
    const ev = await getEasyVolume()
    const current = await ev.getVolume()
    originalVolume = current

    // Smooth fade down over ~500ms
    const targetVolume = 2
    const steps = 15
    const stepDelay = 35
    const stepSize = (current - targetVolume) / steps
    let vol = current

    await new Promise<void>((resolve) => {
      let step = 0
      fadeInterval = setInterval(async () => {
        step++
        vol -= stepSize
        if (step >= steps) {
          clearFade()
          await ev.setVolume(targetVolume)
          resolve()
        } else {
          await ev.setVolume(Math.round(vol))
        }
      }, stepDelay)
    })

    console.log(`Audio ducked: ${current}% → ${targetVolume}%`)
  } catch (err) {
    console.warn('Audio ducking failed:', err)
  }
}

export async function restoreAudio(): Promise<void> {
  if (originalVolume === null) return

  try {
    clearFade()
    const ev = await getEasyVolume()
    const target = originalVolume
    originalVolume = null

    const current = await ev.getVolume()

    // Smooth fade up over ~500ms
    const steps = 15
    const stepDelay = 35
    const stepSize = (target - current) / steps
    let vol = current

    await new Promise<void>((resolve) => {
      let step = 0
      fadeInterval = setInterval(async () => {
        step++
        vol += stepSize
        if (step >= steps) {
          clearFade()
          await ev.setVolume(target)
          resolve()
        } else {
          await ev.setVolume(Math.round(vol))
        }
      }, stepDelay)
    })

    console.log(`Audio restored: ${current}% → ${target}%`)
  } catch (err) {
    console.warn('Audio restore failed:', err)
    originalVolume = null
  }
}
