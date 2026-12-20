import { createRoot } from 'react-dom/client'
import { Dashboard } from './dashboard'
import { call } from './bridge'
const root = createRoot(document.getElementById('root')!)
call({ type: 'state' }).then(
  ({ state }) =>
    root.render(
      <Dashboard
        initial={state}
        send={(a) => {
          if (a.type === 'drop' || a.type === 'reset') throw Error('Demo action unavailable.')
          return call(a)
        }}
      />,
    ),
  (e) => root.render(<p role="alert">{e.message}</p>),
)
