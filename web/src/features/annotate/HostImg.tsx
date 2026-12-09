import { useState, type ImgHTMLAttributes } from 'react'
import { imageSources, withRetry, type ImageKind, type ManifestImage } from '../../lib/manifest'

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
  const sources = imageSources(image, kind)
  const id = `${image.key}/${kind}/${retry}`
  const [attempt, setAttempt] = useState({ id, index: 0 })
  const index = attempt.id === id ? attempt.index : 0

  return (
    <img
      {...rest}
      alt={alt}
      src={withRetry(sources[index], retry)}
      onError={() => {
        if (index + 1 < sources.length) setAttempt({ id, index: index + 1 })
        else onAllFailed?.()
      }}
    />
  )
}
