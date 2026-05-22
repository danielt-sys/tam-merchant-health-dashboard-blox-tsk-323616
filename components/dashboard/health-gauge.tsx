interface HealthGaugeProps {
  score: number
  size?: "sm" | "md" | "lg"
  label?: string
}

export function HealthGauge({ score, size = "md", label }: HealthGaugeProps) {
  const dimensions = { sm: 64, md: 96, lg: 128 }
  const dim = dimensions[size]
  const strokeWidth = size === "sm" ? 4 : size === "md" ? 6 : 8
  const radius = (dim - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const progress = (score / 100) * circumference
  const fontSize = size === "sm" ? "text-sm" : size === "md" ? "text-xl" : "text-3xl"

  const color = score >= 80 ? "#22c55e" : score >= 50 ? "#eab308" : "#ef4444"

  return (
    <div className="flex flex-col items-center gap-1">
      <svg width={dim} height={dim} className="-rotate-90">
        <circle
          cx={dim / 2}
          cy={dim / 2}
          r={radius}
          fill="none"
          stroke="#e5e7eb"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={dim / 2}
          cy={dim / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={circumference - progress}
          strokeLinecap="round"
        />
      </svg>
      <div className="absolute flex items-center justify-center" style={{ width: dim, height: dim }}>
        <span className={`font-bold ${fontSize}`}>{score}</span>
      </div>
      {label && <span className="text-xs text-muted-foreground">{label}</span>}
    </div>
  )
}
