import { forecast, DURATION, FPS, HISTORY, orbit } from './physics.js'

// Independently restart each ensemble on the reference orbit, including at t=12.
self.onmessage = ({data: {scenario, settings}}) => {
  const states = orbit(scenario)
  const chart = []
  for (let i = 0; i <= DURATION*10; i++) {
    chart.push(forecast(states[HISTORY*FPS + i*(FPS/10)], settings).errors)
  }
  self.postMessage(chart)
}
