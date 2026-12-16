import { Link } from "react-router-dom"
import { Armchair } from "lucide-react"

interface BrandLogoProps {
  to?: string
  variant?: "default" | "light"
  size?: "sm" | "md"
  onClick?: () => void
}

export default function BrandLogo({
  to = "/",
  variant = "default",
  size = "md",
  onClick,
}: BrandLogoProps) {
  const iconBox =
    size === "sm" ? "w-9 h-9 rounded-xl" : "w-10 h-10 rounded-xl"
  const iconSize = size === "sm" ? 18 : 20

  const badgeColors =
    variant === "light"
      ? "bg-white/20 text-white backdrop-blur-xs"
      : "bg-accent text-white shadow-xs"

  const textColors =
    variant === "light" ? "text-white" : "text-foreground"

  const content = (
    <span className="inline-flex items-center gap-2.5 shrink-0">
      <span
        className={`${iconBox} ${badgeColors} flex items-center justify-center`}
      >
        <Armchair size={iconSize} strokeWidth={2.2} aria-hidden="true" />
      </span>
      <span
        className={`font-serif font-bold tracking-wider ${
          size === "sm" ? "text-base" : "text-lg"
        } ${textColors}`}
      >
        CASA MOOD
      </span>
    </span>
  )

  if (!to) return content

  return (
    <Link to={to} onClick={onClick} className="inline-flex items-center">
      {content}
    </Link>
  )
}
