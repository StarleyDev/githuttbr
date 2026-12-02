import { File, FileCode, FileCog, FileImage, FileJson, FileText } from 'lucide-react'
import { getFileType, type FileKind } from '../lib/fileType'

const ICONS: Record<FileKind, typeof File> = {
  code: FileCode,
  markup: FileCode,
  style: FileCode,
  data: FileJson,
  config: FileCog,
  doc: FileText,
  image: FileImage,
  plain: File
}

/** A file's icon, shaped and coloured by its type — the same in every file tree. */
export function FileTypeIcon({ path, size = 13 }: { path: string; size?: number }): React.JSX.Element {
  const { kind, color } = getFileType(path)
  const Icon = ICONS[kind]
  // The type gives the hue; the user's icon setting (mono / soft / full) decides how much of it shows.
  return <Icon size={size} className="file-type-icon tone-icon" style={{ '--tone': color } as React.CSSProperties} aria-hidden="true" />
}
