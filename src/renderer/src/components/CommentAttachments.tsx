import { createContext, useContext, type ReactNode } from 'react'
import type { UploadListener } from '../lib/prAttachments'

/** Where the comment boxes of a page send a pasted or dropped file. */
export interface CommentAttachScope {
  /**
   * Upload one file whose place in the text is held by `placeholder`. The page
   * swaps it when the upload ends, in whatever box it is by then; rejects with
   * the host's words, the placeholder already taken out.
   */
  attach: (file: File, placeholder: string) => Promise<void>
  /** Hear of each upload that ends, for a box to update the text it holds. */
  subscribe: (listener: UploadListener) => () => void
}

const AttachScopeContext = createContext<CommentAttachScope | null>(null)

/**
 * Comment boxes under this take files: a paste or a drop uploads them to the
 * host and puts their link in the text. Pages whose host has no upload API do
 * not provide it, and their boxes keep a paste as text.
 */
export function CommentAttachProvider({ scope, children }: { scope: CommentAttachScope | null; children: ReactNode }): React.JSX.Element {
  return <AttachScopeContext.Provider value={scope}>{children}</AttachScopeContext.Provider>
}

/** The page's attach scope, or null where a box cannot send files. */
export function useCommentAttachScope(): CommentAttachScope | null {
  return useContext(AttachScopeContext)
}
