import { closeTicket, validate } from './use-case'

declare global {
  // How JSX declares its elements.
  // oxlint-disable-next-line typescript/no-namespace
  namespace JSX {
    interface IntrinsicElements {
      button: { onClick?: () => void }
    }
  }
}

export const reported = <button onClick={() => closeTicket('1')} />

export const handled = (
  <button
    onClick={() => {
      void closeTicket('1')
    }}
  />
)

export const label = validate('1') ? 'open' : 'closed'
