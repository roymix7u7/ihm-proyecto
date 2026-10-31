// Sobretítulo dorado en mayúsculas que acompaña a los títulos de sección.
export default function Eyebrow({ className = 'text-xs', children }) {
  return <p className={`font-bold uppercase text-oro ${className}`}>{children}</p>
}
