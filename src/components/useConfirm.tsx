import { useCallback, useState } from 'react'
import { Modal } from './Modal'
import { NODE, skillIconUrl } from '../data'

export interface ConfirmOptions {
  title: string
  message: string
  /** Skill ids shown under the message as icon + name (e.g. the skills that will be removed). */
  skills?: string[]
  confirmLabel?: string
  /** Styles the confirm button as destructive. */
  danger?: boolean
}

/** Promise-based replacement for window.confirm(): `if (!(await ask({...}))) return`. */
export function useConfirm() {
  const [req, setReq] = useState<{ opts: ConfirmOptions; resolve: (ok: boolean) => void } | null>(null)
  const ask = useCallback((opts: ConfirmOptions) => new Promise<boolean>((resolve) => setReq({ opts, resolve })), [])
  const done = (ok: boolean) => {
    req?.resolve(ok)
    setReq(null)
  }
  const element = req && (
    <Modal title={req.opts.title} onClose={() => done(false)}>
      <p>{req.opts.message}</p>
      {req.opts.skills && (
        <ul className="skill-chips">
          {req.opts.skills.map((id) => (
            <li key={id} className={NODE.get(id)!.type}>
              <img src={skillIconUrl(id)} alt="" />
              {NODE.get(id)!.name}
            </li>
          ))}
        </ul>
      )}
      <div className="dialog-actions">
        {/* Destructive confirmations start on Cancel, so Enter never removes anything by accident. */}
        <button type="button" data-autofocus={req.opts.danger || undefined} onClick={() => done(false)}>
          Cancel
        </button>
        <button type="button" className={req.opts.danger ? 'danger' : 'primary'} data-autofocus={!req.opts.danger || undefined} onClick={() => done(true)}>
          {req.opts.confirmLabel ?? 'Continue'}
        </button>
      </div>
    </Modal>
  )
  return [ask, element] as const
}
