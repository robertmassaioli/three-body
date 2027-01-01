import {forecast} from './physics.js'

// The main thread sends states from the same refined orbit to the chart
// and display workers. Only the display worker needs full trajectories.
self.onmessage = ({data:{system,state,settings,packed,index}}) => {
  try {
    const {errors,points,future} = forecast(state,settings,{...system,packed})
    self.postMessage({index,errors,points,future},points ? [points.buffer] : [])
  } catch (e) {
    self.postMessage({error:e.message})
  }
}
