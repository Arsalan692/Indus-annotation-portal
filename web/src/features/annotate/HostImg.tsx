import { useState, type ImgHTMLAttributes } from 'react'
import { backupSource, imageSrc, withRetry, type ImageKind, type ManifestImage } from '../../lib/manifest'

interface Props extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'onError'> {
  image: ManifestImage
  kind: ImageKind
  /** Bumped by a manual retry: starts again from the first host, bypassing the browser cache. */
  retry?: number
  /** Called only when every host has failed. */
  onAllFailed?: () => void
}

/** An image loaded from the main image host, switching to the backup host (Drive) if it fails. */
export function HostImg({ image, kind, retry = 0, onAllFailed, alt = '', ...rest }: Props) {
  const id = `${image.key}/${kind}/${retry}`
  const [attempt, setAttempt] = useState<{ id: string; backup: string | null }>({ id, backup: null })
  const backup = attempt.id === id ? attempt.backup : null

  return (
    <img
      {...rest}
      alt={alt}
      src={withRetry(backup ?? imageSrc(image, kind), retry)}
      onError={() => {
        if (backup) return onAllFailed?.()
        void backupSource(image, kind).then((url) => (url ? setAttempt({ id, backup: url }) : onAllFailed?.()))
      }}
    />
  )
}
