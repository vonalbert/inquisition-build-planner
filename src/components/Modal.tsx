import { useEffect, useId, useRef, type ReactNode } from 'react'

interface ModalProps {
  title: string
  onClose: () => void
  children: ReactNode
  /** Bare layout: no visible heading (the title becomes the accessible name) and no inner padding. */
  bare?: boolean
}

/**
 * In-page modal built on the native <dialog>: showModal() gives the backdrop, focus trapping
 * and Escape handling. Clicking the backdrop closes it like Escape does.
 */
export function Modal({ title, onClose, children, bare = false }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const d = ref.current!
    if (!d.open) d.showModal()
    // React's autoFocus runs before showModal(), which then moves focus to the first control: pick it explicitly.
    d.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={`modal ${bare ? 'bare' : ''}`}
      aria-labelledby={bare ? undefined : titleId}
      aria-label={bare ? title : undefined}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      // The dialog box has no padding of its own, so a click on the dialog element itself is a click on the backdrop.
      onClick={(e) => e.target === ref.current && onClose()}
    >
      {bare ? (
        children
      ) : (
        <div className="dialog">
          <h2 id={titleId}>{title}</h2>
          {children}
        </div>
      )}
    </dialog>
  )
}
