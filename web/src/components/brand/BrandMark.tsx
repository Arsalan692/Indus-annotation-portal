/** Simple portal mark: a stylised HEp-2 cell. Not an Indus or GU Tech logo. */
export function BrandMark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <rect width="32" height="32" rx="8" fill="#14213d" />
      <circle cx="16" cy="16" r="9" fill="none" stroke="#8fb0f0" strokeWidth="1.6" />
      <circle cx="16" cy="16" r="4.6" fill="#245dd8" />
      <circle cx="14.6" cy="14.8" r="1" fill="#dfe9fb" />
      <circle cx="17.6" cy="16.9" r=".9" fill="#dfe9fb" />
    </svg>
  )
}
